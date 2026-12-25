import * as THREE from 'three';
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
 *   registry: typeof import('../devices/registry.js'),
 *   canSwitch?: () => boolean,
 *   onReady?: (entry: any) => void,
 * }} opts
 */
export function createApp({ rendererCtx, bus, config, quality, registry, canSwitch, onReady }) {
  const { renderer, scene, camera, requestRender } = rendererCtx;
  const order = registry.devices.map((d) => d.id);

  /** @type {Map<string, { root: THREE.Group, instance: any, def: any }>} */
  const cache = new Map();
  /** @type {Map<string, Promise<THREE.Group>>} */
  const inflight = new Map();

  const shadow = createContactShadow();
  shadow.visible = false;
  scene.add(shadow);

  let currentId = null;
  let currentIndex = -1;
  let loadToken = 0;
  let pendingId = null;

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
      })
      .finally(() => inflight.delete(def.id));
    inflight.set(def.id, promise);
    return promise;
  }

  function positionShadow(root) {
    const box = new THREE.Box3().setFromObject(root);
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

  function evictDistant(activeIdx) {
    for (const [id, entry] of Array.from(cache.entries())) {
      const idx = order.indexOf(id);
      if (Math.abs(idx - activeIdx) > 1) {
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

  function prefetchNeighbors(activeIdx) {
    if (!config.prefetchNeighbors) return;
    const schedule = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    schedule(() => {
      for (const offset of [-1, 1]) {
        const idx = activeIdx + offset;
        if (idx < 0 || idx >= order.length) continue;
        const id = order[idx];
        if (cache.has(id) || inflight.has(id)) continue;
        const def = registry.getDevice(id);
        if (!def || usePlaceholderFor(id)) continue;
        loadRawRoot(def).then((root) => {
          if (Math.abs(order.indexOf(id) - currentIndex) > 1 || cache.has(id)) {
            disposeObject(root);
            return;
          }
          root.visible = false;
          applyHomePose(root, id);
          scene.add(root);
          const ctx = { scene, camera, bus, quality, config, requestRender };
          const instance = def.setup(root, ctx);
          cache.set(id, { root, instance, def });
        }).catch(() => {});
      }
    });
  }

  async function ensureLoaded(def, onProgress) {
    const cached = cache.get(def.id);
    if (cached) {
      onProgress?.(1);
      return cached;
    }
    const root = await loadRawRoot(def, onProgress);
    applyHomePose(root, def.id);
    root.visible = false;
    scene.add(root);
    const ctx = { scene, camera, bus, quality, config, requestRender };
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
    prefetchNeighbors(currentIndex);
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
    switchTo,
    next: () => step(1),
    prev: () => step(-1),
    getCurrentId: () => currentId,
    getCurrentIndex: () => currentIndex,
    getCurrent,
    getRoot: () => getCurrent()?.root || null,
    getEnterTarget: () => getEnterTarget(getCurrent()),
    getNeighbor,
    stage,
    tidy,
    setEnter,
    dispose,
  };
}
