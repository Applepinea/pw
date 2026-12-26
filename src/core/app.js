import * as THREE from 'three';
import { restingBox } from './camera.js';
import { loadModel, disposeObject, findNode } from './loader.js';
import { buildPlaceholder } from '../devices/placeholder.js';

/**
 * Create a soft radial-gradient contact shadow plane under devices.
 * @returns {THREE.Mesh}
 */
function createContactShadow() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(0,0,0,0.22)');
    grad.addColorStop(0.55, 'rgba(0,0,0,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.24),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.name = 'contact_shadow';
  return mesh;
}

/**
 * Device lifecycle manager: lazy load, switch, prefetch neighbors, dispose distant models.
 * @param {{
 *   rendererCtx: any,
 *   bus: import('./bus.js').EventBus,
 *   config: typeof import('../config.js').config,
 *   quality: 'high' | 'low',
 *   settings: ReturnType<typeof import('./settings.js').createSettings>,
 *   registry: typeof import('../devices/registry.js'),
 *   canSwitch?: () => boolean,
 *   onWarm?: (entry: any) => void, prepare what lies outside the 3D scene
 *   isBusy?: () => boolean, something is moving: background work waits
 *   onReady?: (entry: any) => void,
 * }} opts
 */
export function createApp({ rendererCtx, bus, config, quality, settings, registry, canSwitch, isBusy, onWarm, onReady }) {
  const { renderer, scene, camera, requestRender } = rendererCtx;
  const order = registry.devices.map((d) => d.id);

  /** @type {Map<string, { root: THREE.Group, instance: any, def: any }>} */
  const cache = new Map();
  /** @type {Map<string, Promise<THREE.Group>>} */
  const inflight = new Map();

  const shadow = createContactShadow();
  shadow.visible = false;
  scene.add(shadow);

  /** The loading screen is up and all devices get ready behind it. */
  let starting = true;
  let currentId = null;
  let currentIndex = -1;
  let loadToken = 0;
  let pendingId = null;
  const failed = new Set();

  function usePlaceholderFor(id) {
    const devCfg = config.devices?.[id];
    if (typeof devCfg?.usePlaceholder === 'boolean') return devCfg.usePlaceholder;
    return Boolean(config.usePlaceholder);
  }

  function loadRawRoot(def, onProgress) {
    if (usePlaceholderFor(def.id)) {
      onProgress?.(1);
      return Promise.resolve(buildPlaceholder(def));
    }
    const existing = inflight.get(def.id);
    if (existing) return existing;
    const url = config.devices?.[def.id]?.model || def.model;
    const promise = loadModel(url, onProgress, renderer)
      .catch((err) => {
        console.warn(`[app] failed to load ${url}, falling back to placeholder:`, err);
        return buildPlaceholder(def);
      });
    inflight.set(def.id, promise);
    return promise;
  }

  function positionShadow(root) {
    const box = restingBox(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const span = Math.max(size.x, size.z, 0.08) * 1.9;
    shadow.scale.set(span / 0.24, span / 0.24, 1);
    shadow.position.set(0, box.min.y - 0.008, 0);
    shadow.visible = true;
  }

  function applyHomePose(root, id) {
    const pose = config.devices?.[id]?.pose || { rx: 0, ry: 0, rz: 0 };
    root.rotation.set(pose.rx || 0, pose.ry || 0, pose.rz || 0);
    root.updateMatrixWorld(true);
  }

  /** Steps between two devices; the last one is next to the first. */
  function ringDistance(a, b) {
    const d = Math.abs(a - b);
    return Math.min(d, order.length - d);
  }

  function evictDistant(activeIdx) {
    if (keepAll) return;
    for (const [id, entry] of Array.from(cache.entries())) {
      const idx = order.indexOf(id);
      if (ringDistance(idx, activeIdx) > 1) {
        try {
          entry.instance?.dispose?.();
        } catch (err) {
          console.warn(`[app] dispose error for ${id}:`, err);
        }
        scene.remove(entry.root);
        disposeObject(entry.root);
        cache.delete(id);
      }
    }
  }

  const keepAll = config.keepAll && quality === 'high' && !(/** @type {any} */ (navigator).connection?.saveData);
  /** @type {Promise<void> | null} */
  let preparing = null;

  /** Resolves when the browser has time and nothing is moving. Behind the loading screen nobody has to wait. */
  function quiet() {
    if (starting) return new Promise((r) => { setTimeout(r); });
    const idle = window.requestIdleCallback
      ? () => new Promise((r) => { window.requestIdleCallback(r, { timeout: 1000 }); })
      : () => new Promise((r) => { setTimeout(r, 60); });
    const wait = () => idle().then(() => (isBusy?.() ? new Promise((r) => { setTimeout(r, 150); }).then(wait) : undefined));
    return wait();
  }

  /** Have shaders, textures and geometry on the graphics chip before the device is first shown. */
  async function warmUp(entry) {
    if (entry.warm) return;
    entry.warm = true;
    const textures = new Set();
    entry.root.traverse((o) => {
      for (const v of Object.values(o.material || {})) if (v?.isTexture) textures.add(v);
    });
    await quiet();
    await renderer.compileAsync(entry.root, camera, scene);
    for (const tex of textures) {
      await quiet();
      if (cache.get(entry.def.id) !== entry) return;
      renderer.initTexture(tex);
    }
    await quiet();
    onWarm?.(entry);
    await quiet();
    if (cache.get(entry.def.id) !== entry || entry.def.id === currentId) return;
    // One real draw, in a corner and painted over in the same moment.
    const shown = Array.from(cache.values(), (e) => [e.root, e.root.visible]);
    const culled = [];
    for (const [root] of shown) root.visible = root === entry.root;
    entry.root.traverse((o) => { if (o.isMesh && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setViewport(0, 0, 8, 8);
    renderer.render(scene, camera);
    renderer.setViewport(0, 0, size.x, size.y);
    for (const o of culled) o.frustumCulled = true;
    for (const [root, visible] of shown) root.visible = visible;
    rendererCtx.drawNow();
    entry.drawn = true;
  }

  /** Neighbours first, then the rest: load, set up and warm up, one after the other. */
  function prefetchNeighbors() {
    if (!config.prefetchNeighbors || preparing) return;
    const next = () => {
      const distance = (id) => ringDistance(order.indexOf(id), currentIndex);
      return order.filter((id) => !usePlaceholderFor(id) && !cache.get(id)?.warm && !failed.has(id) && (keepAll || distance(id) <= 1))
        .sort((a, b) => distance(a) - distance(b))[0];
    };
    const run = async () => {
      await quiet();
      for (let id = next(); id; id = next()) {
        try {
          await warmUp(await ensureLoaded(registry.getDevice(id)));
        } catch (err) {
          failed.add(id);
          console.warn(`[app] could not prepare ${id}:`, err);
        }
        await quiet();
      }
    };
    preparing = run().finally(() => { preparing = null; });
  }

  async function ensureLoaded(def, onProgress) {
    const cached = cache.get(def.id);
    if (cached) {
      onProgress?.(1);
      return cached;
    }
    const root = await loadRawRoot(def, onProgress);
    inflight.delete(def.id);
    // Shown and prepared in the background at the same time: whoever comes second takes the first one's.
    if (cache.has(def.id)) return cache.get(def.id);
    applyHomePose(root, def.id);
    root.visible = false;
    scene.add(root);
    const ctx = { scene, camera, bus, quality, config, settings, requestRender };
    const instance = def.setup(root, ctx);
    const entry = { root, instance, def };
    cache.set(def.id, entry);
    return entry;
  }

  /** @param {number} [dir] 1 = comes in from the right; by default from the order of the devices */
  async function switchTo(targetId, dir) {
    const def = registry.getDevice(targetId);
    if (!def) {
      console.warn(`[app] unknown device "${targetId}"`);
      return false;
    }
    if (starting && pendingId) return false; // the first device is on its way, and the site opens with that one
    const nextIdx = order.indexOf(targetId);
    if (targetId === currentId) {
      if (pendingId) {
        // Changed back while another device was still loading: cancel that switch.
        loadToken += 1;
        bus.emit('device:change', { from: pendingId, to: targetId, index: nextIdx });
        bus.emit('device:loading', { id: targetId, ratio: 1 });
        bus.emit('device:ready', { id: targetId });
        pendingId = null;
      }
      return true;
    }
    if (currentId !== null && canSwitch && !canSwitch()) return false;

    const from = currentId;
    const fromEntry = from ? cache.get(from) : null;
    const side = dir || (nextIdx > currentIndex ? 1 : -1);
    const token = ++loadToken;
    pendingId = targetId;

    bus.emit('device:change', { from, to: targetId, index: nextIdx });
    bus.emit('device:loading', { id: targetId, ratio: 0 });

    const entry = await ensureLoaded(def, (ratio) => {
      if (token === loadToken) bus.emit('device:loading', { id: targetId, ratio });
    });

    if (token !== loadToken) return false;

    for (const [id, item] of cache.entries()) {
      item.root.visible = id === targetId;
    }
    currentId = targetId;
    pendingId = null;
    currentIndex = nextIdx;
    entry.instance?.setEnter?.(0);
    entry.root.updateMatrixWorld(true);
    positionShadow(entry.root);
    scene.environmentIntensity = config.devices?.[targetId]?.envIntensity ?? 1;

    bus.emit('device:loading', { id: targetId, ratio: 1 });
    bus.emit('device:ready', { id: targetId });
    onReady?.(entry, fromEntry, side); // ends in tidy(), once the old device has left the view
    requestRender();
    return true;
  }

  /**
   * The first device and, unless the device is weak or saves data, all others too: loaded and warmed up behind the
   * loading screen, so that the very first slide runs as smoothly as any later one. On a slow connection the
   * site opens with the first device alone after a while, and the rest follows in the background as it does on weak devices.
   * Sends app:progress { ratio } and, at the end, app:ready.
   */
  async function start(id) {
    const all = [id, ...(keepAll ? order.filter((x) => x !== id) : [])].filter((x) => !usePlaceholderFor(x));
    const loaded = new Map(all.map((x) => [x, 0]));
    const report = () => {
      const files = [...loaded.values()].reduce((a, b) => a + b, 0) / (all.length || 1);
      const warm = all.filter((x) => cache.get(x)?.warm).length / (all.length || 1);
      if (starting) bus.emit('app:progress', { ratio: files * 0.8 + warm * 0.2 });
    };
    const open = () => {
      if (!starting || !currentId) return;
      starting = false;
      bus.emit('app:ready');
    };
    for (const x of all) {
      loadRawRoot(registry.getDevice(x), (ratio) => {
        loaded.set(x, ratio);
        report();
      });
    }
    await switchTo(id);
    const patience = window.setTimeout(open, Math.max(500, config.startLimitMs - performance.now()));
    if (keepAll) {
      const progress = window.setInterval(report, 120);
      await preparing;
      window.clearInterval(progress);
    }
    window.clearTimeout(patience);
    open();
  }

  function step(delta) {
    if (order.length === 0) return Promise.resolve(false);
    const base = currentIndex < 0 ? 0 : currentIndex;
    const nextIdx = (base + delta + order.length) % order.length;
    return switchTo(order[nextIdx], delta);
  }

  /** The device next to the current one, if it is loaded. */
  function getNeighbor(delta) {
    return cache.get(order[(currentIndex + delta + order.length) % order.length]) || null;
  }

  /** Show only this device, with its own shadow and light. */
  function stage(entry, shadowStrength) {
    for (const item of cache.values()) item.root.visible = item === entry;
    positionShadow(entry.root);
    shadow.material.opacity = shadowStrength;
    scene.environmentIntensity = config.devices?.[entry.def.id]?.envIntensity ?? 1;
  }

  /** After a switch: free distant devices, get the new neighbours ready. */
  function tidy() {
    if (currentIndex < 0) return;
    evictDistant(currentIndex);
    prefetchNeighbors();
  }

  function getCurrent() {
    return currentId ? cache.get(currentId) || null : null;
  }

  function getEnterTarget(entry) {
    const targetName = entry?.def?.enterTarget || 'screen';
    return findNode(entry?.root, targetName, true) || entry?.root || null;
  }

  function setEnter(p) {
    const entry = getCurrent();
    if (!entry) return;
    entry.instance?.setEnter?.(p);
    entry.root.updateMatrixWorld(true);
    const fade = Math.max(0, Math.min(1, 1 - p / 0.35));
    shadow.material.opacity = fade;
    shadow.visible = fade > 0;
    requestRender();
  }

  function dispose() {
    for (const entry of cache.values()) {
      entry.instance?.dispose?.();
      scene.remove(entry.root);
      disposeObject(entry.root);
    }
    cache.clear();
    scene.remove(shadow);
    disposeObject(shadow);
  }

  return {
    start,
    isStarting: () => starting,
    switchTo,
    next: () => step(1),
    prev: () => step(-1),
    getCurrentId: () => currentId,
    getCurrentIndex: () => currentIndex,
    getCurrent,
    getRoot: () => getCurrent()?.root || null,
    getEnterTarget: () => getEnterTarget(getCurrent()),
    getNeighbor,
    /** Whether the background work is done. */
    isPrepared: () => order.every((id) => cache.get(id)?.warm) && !preparing,
    stage,
    tidy,
    setEnter,
    dispose,
  };
}
