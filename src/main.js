import { config } from './config.js';
import { createBus } from './core/bus.js';
import { detectQuality, isReducedMotion, watchReducedMotion } from './core/quality.js';
import { createRenderer } from './core/renderer.js';
import { createApp } from './core/app.js';
import { createInput } from './core/input.js';
import { createScroll } from './core/scroll.js';
import { homePose, arcPose, viewAt, screenPose, lerpPose, remap, easeInOutCubic } from './core/camera.js';
import { createPress } from './core/press.js';
import { createPicker } from './core/picker.js';
import * as registry from './devices/registry.js';
import { createI18n } from './i18n/index.js';
import { initTheme } from './ui/theme.js';
import { createLoading } from './ui/loading.js';
import { createCredits } from './ui/credits.js';
import { createNav } from './ui/nav.js';
import { createClickAudio } from './audio/click.js';
import ipodTransition from './ui/transitions/ipod.js';
import ndslTransition from './ui/transitions/ndsl.js';
import f1Transition from './ui/transitions/f1.js';
import hasselbladTransition from './ui/transitions/hasselblad.js';
import * as contentIpod from './content/ipod.js';
import * as contentNdsl from './content/ndsl.js';
import * as contentF1 from './content/f1.js';
import * as contentHasselblad from './content/hasselblad.js';

const TRANSITIONS = {
  ipod: ipodTransition,
  ndsl: ndslTransition,
  f1: f1Transition,
  hasselblad: hasselbladTransition,
};

const deviceStates = {
  ipod: {},
  ndsl: {},
  f1: {},
  hasselblad: {},
};

const CONTENT = {
  ipod: contentIpod,
  ndsl: contentNdsl,
  f1: contentF1,
  hasselblad: contentHasselblad,
};

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('scene'));
const navEl = document.getElementById('nav');
const loadingEl = document.getElementById('loading');
const transitionEl = document.getElementById('transition');
const spacerEl = document.getElementById('spacer');
const contentEl = document.getElementById('content');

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

/** First and last pose of a `steady` view: framed once per device and window size. */
let arc = null;
const smoothstep = (t) => t * t * (3 - 2 * t);

function frameDevice(entry) {
  const view = config.devices[entry.def.id]?.view;
  arc = null;
  if (view?.steady) {
    app.setEnter(1);
    const to = homePose(entry.root, camera, getViewport(), view.to);
    app.setEnter(0);
    arc = { from: homePose(entry.root, camera, getViewport(), view), to };
  }
  cachedHomePose = devicePose(entry, 0);
}

/** Camera pose around the device at progress p, before the push-in into the screen. */
function devicePose(entry, p) {
  const view = config.devices[entry.def.id]?.view;
  if (arc) return arcPose(arc.from, arc.to, smoothstep(remap(p, [0, view.until])));
  return homePose(entry.root, camera, getViewport(), viewAt(view, p));
}

let cachedHomePose = null;
let mountedTransition = null;
/** @type {import('./core/scroll.js').ScrollController | null} */
let scroll = null;

function canSwitch() {
  if (canvas?.dataset?.wheelActive === '1') return false;
  return (scroll?.p ?? 0) <= config.switchLockProgress;
}

function renderContent(id) {
  if (!contentEl) return;
  const mod = CONTENT[id] || CONTENT[config.defaultDevice];
  contentEl.innerHTML = mod?.render ? mod.render(i18n.t) : '';
}

function updateDocumentTitle() {
  document.title = i18n.t('site.title');
}

function syncTransition(id, t) {
  if (!transitionEl) return;
  const mod = TRANSITIONS[id] || null;
  const active = t > 0.001;
  if (!active) {
    if (mountedTransition) {
      mountedTransition.unmount();
      mountedTransition = null;
    }
    transitionEl.hidden = true;
    transitionEl.classList.remove('is-active');
    transitionEl.style.opacity = '0';
    return;
  }
  if (mod && mountedTransition !== mod) {
    mountedTransition?.unmount();
    mod.mount(transitionEl, { lang: i18n.getLang(), t, ...(deviceStates[id] || {}) });
    mountedTransition = mod;
  } else if (!mod && mountedTransition) {
    mountedTransition.unmount();
    mountedTransition = null;
  }
  transitionEl.hidden = false;
  transitionEl.classList.add('is-active');
  // Plain background first, then the layer's content: the 3D screen is cropped differently from the layer,
  // so a straight crossfade shows both texts at once.
  transitionEl.style.opacity = String(Math.min(1, t * 2));
  transitionEl.style.setProperty('--tr-content', String(Math.max(0, t * 2 - 1)));
  mountedTransition?.setProgress(t);
}

function applyEnter(p) {
  const entry = app.getCurrent();
  if (!entry) return;

  app.setEnter(p);

  if (reducedMotion) {
    if (cachedHomePose) {
      camera.position.copy(cachedHomePose.position);
      camera.quaternion.copy(cachedHomePose.quaternion);
      camera.updateMatrixWorld(true);
    }
    const fade = remap(p, [config.transitionStart, 1]);
    canvas.style.opacity = String(1 - fade * 0.9);
    syncTransition(entry.def.id, fade);
    requestRender();
    return;
  }

  canvas.style.opacity = '1';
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

  const tOverlay = remap(p, [config.transitionStart, 1]);
  syncTransition(entry.def.id, tOverlay);
  requestRender();
}

const app = createApp({
  rendererCtx,
  bus,
  config,
  quality,
  registry,
  canSwitch,
  onReady(entry) {
    frameDevice(entry);
    renderContent(entry.def.id);
    scroll?.setDeviceId(entry.def.id);
    scroll?.reset();
    applyEnter(0);
  },
});

scroll = createScroll({
  bus,
  config,
  getDeviceId: () => app.getCurrentId(),
  spacerEl,
});

createInput({
  target: canvas,
  bus,
  config,
  onPrev: () => app.prev(),
  onNext: () => app.next(),
  canSwitch,
});

createPicker({
  canvas,
  camera,
  bus,
  getRoot: () => app.getRoot(),
  getDeviceId: () => app.getCurrentId(),
  press,
  onPointerFallback: (e) => {
    app.getCurrent()?.instance?.onPointer?.(e);
  },
});

createNav({
  el: navEl,
  bus,
  config,
  i18n,
  credits,
  onSelect: (id) => {
    if (!canSwitch() && scroll) {
      scroll.reset();
    }
    app.switchTo(id);
  },
});

['ipod', 'ndsl', 'f1', 'hasselblad'].forEach((id) => {
  bus.on(`${id}:state`, (detail) => {
    deviceStates[id] = { ...(deviceStates[id] || {}), ...(detail || {}) };
    if (mountedTransition === TRANSITIONS[id]) {
      mountedTransition?.setState?.(deviceStates[id]);
    }
  });
});

bus.on('enter:progress', ({ p }) => applyEnter(p));

bus.on('lang:change', ({ lang } = {}) => {
  updateDocumentTitle();
  const id = app.getCurrentId() || config.defaultDevice;
  renderContent(id);
  mountedTransition?.setLang?.(lang || i18n.getLang());
});

window.addEventListener('resize', () => {
  const entry = app.getCurrent();
  if (!entry) return;
  app.setEnter(0);
  frameDevice(entry);
  applyEnter(scroll?.p ?? 0);
});

watchReducedMotion((reduced) => {
  reducedMotion = reduced;
  applyEnter(scroll?.p ?? 0);
});

updateDocumentTitle();
app.switchTo(config.defaultDevice);
