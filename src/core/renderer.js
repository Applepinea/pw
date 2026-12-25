import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { config } from '../config.js';
import { createPace } from './pace.js';

/**
 * Create an on-demand Three.js renderer, scene, and camera.
 * Renders a frame only when requestRender() is called or a ticker is active.
 * @param {{
 *   canvas: HTMLCanvasElement,
 *   quality: 'high' | 'low',
 *   bus: import('./bus.js').EventBus,
 * }} opts
 */
export function createRenderer({ canvas, quality, bus }) {
  const maxDpr = config.maxDpr?.[quality] ?? (quality === 'high' ? 3 : 2);
  const maxPixels = config.maxPixels?.[quality] ?? (quality === 'high' ? 8e6 : 2e6);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: config.antialias,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Reading the log makes the browser wait for the compiler. Only useful while developing.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const scene = new THREE.Scene();
  const isDark = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const initialBg = isDark ? config.bg.dark : config.bg.light;
  scene.background = new THREE.Color(initialBg);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRoom = new RoomEnvironment();
  const envRT = pmrem.fromScene(envRoom, 0.04);
  scene.environment = envRT.texture;
  envRoom.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(35, 1, 0.005, 10);
  camera.position.set(0, 0, 0.4);

  /** @type {Set<(dt: number, now: number) => any>} */
  const tickers = new Set();
  let rafId = 0;
  let dirty = true;
  let lastTime = 0;
  let disposed = false;
  let motionScale = 1;
  let lastSize = '';

  /** @type {(() => void) | null} */
  let renderOverride = null;
  /** @type {(() => void) | null} */
  let afterRender = null;
  /** @type {() => boolean} */
  let isCovered = () => false;
  const pace = createPace((scale) => {
    motionScale = scale;
    applySize();
  });

  /** For ui/fps.js. ms: time our own code took for the last frame. */
  const stats = { frames: 0, ms: 0, scale: 1, calls: 0, triangles: 0, resizes: 0 };

  function renderFrame() {
    dirty = false;
    const start = performance.now();
    if (renderOverride) renderOverride();
    else if (!isCovered()) renderer.render(scene, camera);
    afterRender?.();
    stats.frames += 1;
    stats.ms = performance.now() - start;
    stats.scale = motionScale;
    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
  }

  function loop(now) {
    rafId = 0;
    if (disposed) return;

    if (lastTime) pace.frame(now - lastTime);
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.1) : 1 / 60;
    lastTime = now;

    if (tickers.size > 0) {
      for (const fn of Array.from(tickers)) {
        try {
          if (fn(dt, now) === false) tickers.delete(fn);
        } catch (err) {
          console.error('[renderer] ticker error:', err);
          tickers.delete(fn);
        }
      }
      dirty = true;
    }

    const draw = dirty;
    if (draw) renderFrame();

    // One more round after a drawn frame, to see how long it really took (pace).
    if (tickers.size > 0 || dirty || draw) {
      // A ticker that asked for a frame has scheduled this already. A second one would draw everything twice, the
      // next time three times, and so on.
      if (!rafId) rafId = requestAnimationFrame(loop);
    } else {
      lastTime = 0;
    }
  }

  function requestRender() {
    if (disposed) return;
    dirty = true;
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  /**
   * Register a per-frame ticker. Returning false removes it automatically.
   * @param {(dt: number, now: number) => any} fn
   * @returns {() => void}
   */
  function addTicker(fn) {
    tickers.add(fn);
    if (!rafId && !disposed) rafId = requestAnimationFrame(loop);
    return () => {
      tickers.delete(fn);
    };
  }

  function setBackground(color) {
    scene.background = new THREE.Color(color);
    requestRender();
  }

  function applySize() {
    // The CSS size, not innerHeight: on phones that one changes while the address bar slides away.
    const w = Math.max(canvas.clientWidth || window.innerWidth || 1, 1);
    const h = Math.max(canvas.clientHeight || window.innerHeight || 1, 1);
    const full = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(maxPixels / (w * h)));
    const ratio = Math.max(full * motionScale, Math.min(full, 1));
    // Setting a canvas size, even the same one, makes the browser rebuild it. Phones report a resize whenever the
    // address bar moves, which leaves this canvas as it is.
    const size = `${w} ${h} ${ratio}`;
    if (size === lastSize) return;
    lastSize = size;
    stats.resizes += 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    requestRender();
  }

  function resize() {
    if (!disposed) applySize();
  }

  const offRender = bus.on('render:request', requestRender);
  const offTheme = bus.on('theme:change', ({ mode } = {}) => {
    setBackground(mode === 'dark' ? config.bg.dark : config.bg.light);
  });
  window.addEventListener('resize', resize);
  resize();

  function dispose() {
    if (disposed) return;
    disposed = true;
    pace.dispose();
    if (rafId) cancelAnimationFrame(rafId);
    offRender();
    offTheme();
    window.removeEventListener('resize', resize);
    tickers.clear();
    envRT.dispose();
    renderer.dispose();
  }

  return {
    canvas, renderer, scene, camera, stats, requestRender, addTicker, setBackground, resize, dispose,
    /** Draw something else than the plain scene (core/carousel.js); null goes back to normal. */
    /** Draw at once instead of in the next animation frame. */
    drawNow: renderFrame,
    /** @param {() => boolean} fn True while something hides the 3D picture; it is not drawn then */
    setCovered(fn) { isCovered = fn; },
    setRenderOverride(fn) { renderOverride = fn; },
    /** Runs right after every frame, for layers that must match it exactly. */
    setAfterRender(fn) { afterRender = fn; },
  };
}
