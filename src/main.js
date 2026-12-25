import { config } from './config.js';
import { createBus } from './core/bus.js';
import { detectQuality, isReducedMotion, watchReducedMotion } from './core/quality.js';
import { createRenderer } from './core/renderer.js';
import { createCarousel } from './core/carousel.js';
import { createApp } from './core/app.js';
import { createInput } from './core/input.js';
import { createScroll } from './core/scroll.js';
import { homePose, arcPose, viewAt, screenPose, lerpPose, remap, easeInOutCubic } from './core/camera.js';
import { createPress } from './core/press.js';
import { createPicker } from './core/picker.js';
import { createPan } from './core/pan.js';
import * as registry from './devices/registry.js';
import { createI18n } from './i18n/index.js';
import { initTheme } from './ui/theme.js';
import { createLoading } from './ui/loading.js';
import { createCredits } from './ui/credits.js';
import { createNav } from './ui/nav.js';
import { createClickAudio } from './audio/click.js';
import { createScreenLayer } from './ui/screenlayer.js';
import * as contentIpod from './content/ipod.js';
import * as contentNdsl from './content/ndsl.js';
import * as contentF1 from './content/f1.js';
import * as contentHasselblad from './content/hasselblad.js';

const CONTENT = {
  ipod: contentIpod,
  ndsl: contentNdsl,
  f1: contentF1,
  hasselblad: contentHasselblad,
};

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene'));
const navEl = document.getElementById('nav');
const loadingEl = document.getElementById('loading');
const spacerEl = document.getElementById('spacer');
const contentEl = document.getElementById('content');

// Measuring on a phone: ?fps shows the frame rate panel, ?dpr=2 and ?aa=0 try cheaper settings (ui/fps.js).
const params = new URLSearchParams(window.location.search);
if (Number(params.get('dpr')) >= 1) config.maxDpr = { high: Number(params.get('dpr')), low: Number(params.get('dpr')) };
if (params.get('aa') === '0') config.antialias = false;
// iPhones and iPads (the only ones with this property) get core/pan.js; ?pan=0 and ?pan=1 choose by hand.
const ownPan = params.has('pan') ? params.get('pan') !== '0' : Boolean(window.CSS?.supports?.('-webkit-touch-callout', 'none'));

const bus = createBus();
const quality = detectQuality();
let reducedMotion = isReducedMotion();

const i18n = createI18n({ bus });
initTheme({ bus });
const rendererCtx = createRenderer({ canvas, quality, bus });
const { camera, requestRender, addTicker } = rendererCtx;

const credits = createCredits({ config, i18n, bus });
createLoading({ el: loadingEl, bus, i18n });
createClickAudio({ bus });
const press = createPress({
  addTicker,
  requestRender,
  durationMs: config.pressDurationMs,
});

const safeProbe = document.createElement('div');
safeProbe.className = 'safe-probe';
document.body.append(safeProbe);

function getViewport() {
  const width = Math.max(canvas.clientWidth || window.innerWidth || 1, 1);
  const height = Math.max(canvas.clientHeight || window.innerHeight || 1, 1);
  // The canvas also reaches behind the phone's browser bars; safeHeight is the part that always shows.
  return { width, height, safeHeight: Math.min(safeProbe.offsetHeight || height, height) };
}

const smoothstep = (t) => t * t * (3 - 2 * t);

/** @typedef {{ home: any, arc: { from: any, to: any } | null }} Frame arc: first and last pose of a `steady` view */
/** @type {WeakMap<object, Frame>} Framing per device, for the current window size */
let frames = new WeakMap();

function homeZoom() {
  const { width, height } = getViewport();
  return width < height ? config.portraitZoom : 1;
}

/** @returns {Frame} */
function frameOf(entry) {
  let frame = frames.get(entry);
  if (!frame) {
    const view = config.devices[entry.def.id]?.view;
    let arc = null;
    if (view?.steady) {
      entry.instance?.setEnter?.(1);
      const to = homePose(entry.root, camera, getViewport(), view.to);
      entry.instance?.setEnter?.(0);
      arc = { from: homePose(entry.root, camera, getViewport(), viewAt({ ...view, to: undefined }, 0, homeZoom())), to };
    } else {
      entry.instance?.setEnter?.(0);
    }
    frame = { home: null, arc };
    frames.set(entry, frame);
    frame.home = devicePose(entry, 0);
  }
  return frame;
}

/** Camera pose around the device at progress p, before the push-in into the screen. */
function devicePose(entry, p) {
  const view = config.devices[entry.def.id]?.view;
  const { arc } = frameOf(entry);
  if (arc) return arcPose(arc.from, arc.to, smoothstep(remap(p, [0, view.until])));
  return homePose(entry.root, camera, getViewport(), viewAt(view, p, homeZoom()));
}

/** @type {import('./core/scroll.js').ScrollController | null} */
let scroll = null;

function canSwitch() {
  if (canvas?.dataset?.wheelActive === '1') return false;
  return !scroll || Math.max(scroll.p, scroll.target) <= config.switchLockProgress;
}

function renderContent(id) {
  if (!contentEl) return;
  const mod = CONTENT[id] || CONTENT[config.defaultDevice];
  contentEl.dataset.device = id; // colours and type continue the device's screen (styles/content.css)
  contentEl.innerHTML = mod?.render ? mod.render(i18n.t) : '';
}

function updateDocumentTitle() {
  document.title = i18n.t('site.title');
}

/** Progress the scene is posed for right now. */
let shownP = 0;
let lastMove = 0;

function applyEnter(p) {
  shownP = p;
  lastMove = performance.now();
  const entry = app.getCurrent();
  if (!entry) return;

  if (p > config.switchLockProgress && carousel.active) carousel.finish();
  const { home } = frameOf(entry);
  app.setEnter(p);

  if (reducedMotion) {
    camera.position.copy(home.position);
    camera.quaternion.copy(home.quaternion);
    camera.updateMatrixWorld(true);
    screenLayer.pose(entry.instance?.screen, p, true);
    requestRender();
    return;
  }

  const base = devicePose(entry, p);
  const targetObj = app.getEnterTarget();
  const phase = entry.def?.cameraPhase || [0, 1];
  const tCam = easeInOutCubic(remap(p, phase));

  if (targetObj && tCam > 0) {
    const dest = screenPose(targetObj, camera, getViewport(), config.coverScale);
    lerpPose(base, dest, tCam, camera);
  } else {
    camera.position.copy(base.position);
    camera.quaternion.copy(base.quaternion);
    camera.updateMatrixWorld(true);
  }

  screenLayer.pose(entry.instance?.screen, p, false);
  requestRender();
}

const app = createApp({
  rendererCtx,
  bus,
  config,
  quality,
  registry,
  canSwitch,
  onWarm: (entry) => screenLayer.rehearse(entry.instance?.screen),
  isBusy: () => carousel.active || canvas.dataset.wheelActive === '1' || performance.now() - lastMove < 300,
  onReady(entry, from, dir) {
    scroll?.setDeviceId(entry.def.id);
    pan?.stop();
    scroll?.reset();
    applyEnter(0);
    carousel.switched(from, dir);
  },
});

const carousel = createCarousel({
  rendererCtx,
  app,
  homeOf: (entry) => frameOf(entry).home,
  canSwitch,
  isStill: () => reducedMotion,
  // Not at the start of the slide: laying out new text takes longer than a frame.
  onSettled: () => {
    const id = app.getCurrentId();
    if (id && contentEl?.dataset.device !== id) renderContent(id);
  },
});

const screenLayer = createScreenLayer({ parent: spacerEl, camera, getViewport });
rendererCtx.setCovered(() => screenLayer.covers(shownP, reducedMotion));
rendererCtx.setAfterRender(() => {
  screenLayer.update(carousel.active ? undefined : app.getCurrent()?.instance?.screen, shownP, reducedMotion);
});

scroll = createScroll({
  bus,
  config,
  getDeviceId: () => app.getCurrentId(),
  spacerEl,
  addTicker: rendererCtx.addTicker,
});

createInput({
  target: canvas,
  bus,
  config,
  onPrev: () => app.prev(),
  onNext: () => app.next(),
  onDrag: carousel.drag,
  onRelease: carousel.release,
  canSwitch,
});

const picker = createPicker({
  nativeScroll: !ownPan,
  canvas,
  camera,
  bus,
  getRoot: () => app.getRoot(),
  getDeviceId: () => app.getCurrentId(),
  getInstance: () => app.getCurrent()?.instance,
  press,
  onPointerFallback: (e) => {
    app.getCurrent()?.instance?.onPointer?.(e);
  },
});

const pan = ownPan ? createPan({ canvas, addTicker: rendererCtx.addTicker, canSwitch, onStart: picker.cancel }) : null;

createNav({
  el: navEl,
  bus,
  config,
  i18n,
  credits,
  onSelect: (id) => {
    if (!canSwitch() && scroll) {
      pan?.stop();
      scroll.reset();
    }
    app.switchTo(id);
  },
});

// A button that a device kept pressed (Hasselblad T catch)
bus.on('button:release', ({ name }) => press.up(app.getRoot()?.getObjectByName(name)));

bus.on('enter:progress', ({ p }) => applyEnter(p));

bus.on('lang:change', () => {
  updateDocumentTitle();
  const id = app.getCurrentId() || config.defaultDevice;
  renderContent(id);
});

let viewport = Object.values(getViewport()).join();
window.addEventListener('resize', () => {
  const entry = app.getCurrent();
  if (!entry) return;
  // On phones the address bar moving is a resize too, but the space for the device stays the same: leave a running slide alone.
  const now = Object.values(getViewport()).join();
  if (now === viewport) return;
  viewport = now;
  carousel.finish();
  frames = new WeakMap();
  applyEnter(scroll?.p ?? 0);
});

watchReducedMotion((reduced) => {
  reducedMotion = reduced;
  applyEnter(scroll?.p ?? 0);
});

updateDocumentTitle();
app.switchTo(config.defaultDevice);
(window.requestIdleCallback || setTimeout)(() => screenLayer.prepare());
if (params.has('fps')) {
  import('./ui/fps.js').then(({ createFps }) => createFps({
    rendererCtx, app, params, getP: () => shownP, isSliding: () => carousel.active,
  }));
}
if (params.has('bench')) import('./ui/bench.js').then(({ runBench }) => runBench({ rendererCtx, app, bus }));
