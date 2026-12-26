import { BLEED, createDeviceScreen, MONO } from './screen.js';
import { createHood } from './hasselblad-hood.js';
import { drawFresnel, drawGlassPhoto, edgeText, figure, FRAME_INSET, inkOf } from './hasselblad-glass.js';
import { createMotion } from './motion.js';

/**
 * Hasselblad 500C/M device module.
 * The waist-level finder unfolds as one linkage (hasselblad-hood.js); cameraPhase [0.42, 1].
 * Square focusing screen uses a fresh CanvasTexture matching 54 x 54 mm (1:1).
 */

const SCREEN_SIZE = 384;
const LCD_SCALE = 3;
const FRAMES = 12; // on a roll of 120 film
const DEG = Math.PI / 180;
const TURN = Math.PI * 2;

// The scales are printed on the rings at uneven distances, so every click stop has its own angle, in degrees from the
// setting in the model (1/250, f/4), left to right as seen from behind the camera's index line.
const SPEEDS = [['B', 51.1], ['1', 45.7], ['1/2', 41.2], ['1/4', 36.2], ['1/8', 31.5], ['1/15', 26.2], ['1/30', 20.4],
  ['1/60', 14.4], ['1/125', 7.7], ['1/250', 0], ['1/500', -8.2]];
const APERTURES = [['22', 46.1], ['16', 37.7], ['11', 29.9], ['8', 23.4], ['5.6', 16.3], ['4', 9.1], ['2.8', 1.5]]
  .map(([f, a]) => [f, a - 9.1]);
/** Distance scale: metres and the angle that brings them to the index line. The model starts at about 1.2 m. */
const DISTANCES = [[Infinity, -163], [20, -154], [10, -139], [7, -125], [5, -110.5], [4, -95], [3, -81], [2.5, -66], [2, -52],
  [1.7, -36.5], [1.5, -22], [1.3, -5], [1, 10], [0.9, 26]];
const FILM_TURNS = 10; // from an empty spool to the first frame

function distanceText(angle) {
  const a = angle / DEG;
  const i = Math.max(1, DISTANCES.findIndex(([, at]) => at >= a - 1e-6));
  const [[far, from], [near, to]] = [DISTANCES[i - 1], DISTANCES[i]];
  const t = Math.min(1, Math.max(0, (a - from) / (to - from)));
  const m = 1 / ((1 - t) / far + t / near);
  if (m > 40) return '∞';
  return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)}m`;
}

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function drawGroundGlass(ctx2d, state) {
  const s = SCREEN_SIZE;
  const font = MONO;

  if (state.blink) return;
  if (state.photo) drawGlassPhoto(ctx2d, state, s);
  drawFresnel(ctx2d, s);
  const ink = inkOf(state);

  // Outer framing inset
  const inset = FRAME_INSET;
  ctx2d.strokeStyle = ink('28, 28, 26', 0.55);
  ctx2d.lineWidth = 1.5;
  ctx2d.strokeRect(inset, inset, s - inset * 2, s - inset * 2);

  // Classic Hasselblad 3x3 crosshairs (thin engraved lines)
  ctx2d.strokeStyle = ink('28, 28, 26', 0.42);
  ctx2d.lineWidth = 1.25;
  const third1 = s / 3;
  const third2 = (s * 2) / 3;
  ctx2d.beginPath();
  ctx2d.moveTo(third1, inset);
  ctx2d.lineTo(third1, s - inset);
  ctx2d.moveTo(third2, inset);
  ctx2d.lineTo(third2, s - inset);
  ctx2d.moveTo(inset, third1);
  ctx2d.lineTo(s - inset, third1);
  ctx2d.moveTo(inset, third2);
  ctx2d.lineTo(s - inset, third2);
  ctx2d.stroke();

  // Center split-image & microprism focusing circle
  ctx2d.strokeStyle = ink('24, 24, 22', 0.75);
  ctx2d.lineWidth = 2;
  ctx2d.beginPath();
  ctx2d.arc(s / 2, s / 2, 42, 0, Math.PI * 2);
  ctx2d.stroke();
  ctx2d.lineWidth = 1.25;
  ctx2d.beginPath();
  ctx2d.arc(s / 2, s / 2, 20, 0, Math.PI * 2);
  ctx2d.stroke();
  ctx2d.beginPath();
  ctx2d.moveTo(s / 2 - 20, s / 2);
  ctx2d.lineTo(s / 2 + 20, s / 2);
  ctx2d.stroke();

  // Top & bottom subtle engraved readout
  ctx2d.fillStyle = ink('24, 24, 22', 0.78, 0);
  edgeText(ctx2d, state, 0);
  ctx2d.font = `600 13px ${font}`;
  ctx2d.textBaseline = 'middle';
  ctx2d.textAlign = 'left';
  figure(ctx2d, state, '6×6  80mm', inset + 10, inset + 16);
  ctx2d.textAlign = 'right';
  figure(ctx2d, state, state.distance, s - inset - 10, inset + 16);
  ctx2d.fillStyle = ink('24, 24, 22', 0.78, 2);
  edgeText(ctx2d, state, 2);
  ctx2d.textAlign = 'left';
  figure(ctx2d, state, `${state.frame}/${FRAMES}`, inset + 10, s - inset - 16);

  ctx2d.textAlign = 'center';
  ctx2d.font = `600 14px ${font}`;
  figure(ctx2d, state, `${SPEEDS[state.speed][0]}  f/${APERTURES[state.aperture][0]}`, s / 2, s - inset - 16);
  edgeText(ctx2d, state, -1);
}

/** Vignette towards the corners; it fades out as the screen turns into the page, which has a plain background. */
function drawGlassBg(ctx2d, state, open) {
  const s = SCREEN_SIZE;
  state.open = open;
  if (open >= 1 && !state.blink) return;
  if (state.blink) {
    ctx2d.fillStyle = '#181816';
  } else {
    const grad = ctx2d.createRadialGradient(s / 2, s / 2, s * 0.16, s / 2, s / 2, s * 0.5); // even along the edges
    grad.addColorStop(0, `rgba(255, 255, 250, ${0.28 * (1 - open)})`);
    grad.addColorStop(1, `rgba(38, 38, 34, ${0.13 * (1 - open)})`);
    ctx2d.fillStyle = grad;
  }
  ctx2d.fillRect(-BLEED, -BLEED, s + BLEED * 2, s + BLEED * 2);
}

/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'hasselblad',
  model: 'models/hasselblad.glb',
  enterTarget: 'screen',
  cameraPhase: [0.42, 1],
  setup(root, ctx) {
    const { bus, requestRender } = ctx;
    const hood = createHood(root);
    const lid = root.getObjectByName('hood_lid_pivot'); // all there is on the placeholder

    const state = {
      distance: '1.2m',
      speed: 9,
      aperture: 5,
      linked: false, // speed and aperture rings coupled
      wound: false, // the crank is locked until the next release
      windBase: 0,
      filmBase: 0,
      timeLock: false, // T: the release stays in once pressed
      held: false, // release pressed
      frame: 1,
      shots: 0, // frames wound on so far, over all films
      photo: null, // a square canvas, put here by the page (content/hasselblad/)
      light: [], // whether the photo needs light lines: at the top, all in all, at the bottom
      open: 0,
      blink: false,
      lang: detectDocLang(),
    };
    let blinkTimer = 0;

    const screen = createDeviceScreen(root.getObjectByName('screen'), {
      w: SCREEN_SIZE,
      h: SCREEN_SIZE,
      bg: '#d8d7d1',
      scale: LCD_SCALE,
      draw: (g) => drawGroundGlass(g, state),
      drawBg: (g, open) => drawGlassBg(g, state, open),
    });

    let hidden = true; // the finder is shut, nobody sees the glass
    let stale = 0;
    function redraw() {
      clearTimeout(stale);
      stale = 0;
      screen.redraw();
      requestRender();
    }
    /** The picture is large, and handing it to the graphics chip would hold up the crank or ring that has just changed it. */
    function refresh() {
      if (!hidden) {
        redraw();
        return;
      }
      clearTimeout(stale);
      stale = window.setTimeout(() => (motion.moving ? refresh() : redraw()), 80);
    }

    redraw();

    const offLang = bus.on('lang:change', (detail) => {
      const next = detail?.lang === 'zh' ? 'zh' : 'en';
      if (next !== state.lang) {
        state.lang = next;
        redraw();
      }
    });

    const angles = (list) => list.map(([, a]) => a * DEG);
    /** How far a ring can go: when coupled, both have to stay on their scale. */
    const ringLimits = (own, other, ownList, otherList) => () => {
      const last = ownList.length - 1;
      let [from, to] = [0, last];
      if (state.linked) {
        from = Math.max(0, state[own] - state[other]);
        to = Math.min(last, state[own] + otherList.length - 1 - state[other]);
      }
      return [ownList[to][1] * DEG, ownList[from][1] * DEG];
    };
    const ringStep = (own, other, otherRing) => (k) => {
      const by = k - state[own];
      state[own] = k;
      if (state.linked) {
        state[other] += by;
        motion.set(otherRing, state[other]);
      }
      refresh();
    };

    const motion = createMotion({
      root, device: 'hasselblad', bus, requestRender,
      parts: {
        // One full turn clockwise winds the film and cocks the shutter; then it is locked until the next release.
        crank: {
          kind: 'turn',
          max: 9,
          limits: () => [state.windBase, state.windBase + (state.wound || state.held ? 0 : TURN)],
          onTurn(angle) {
            if (state.wound || state.held || angle < state.windBase + TURN - 0.02) return;
            state.wound = true;
            state.windBase += TURN;
            state.frame = (state.frame % FRAMES) + 1;
            state.shots += 1;
            bus.emit('control:step', { device: 'hasselblad', name: 'crank', dir: 1 });
            refresh();
          },
        },
        // Film magazine: clockwise until it stops at the first frame, then back until the handle is home.
        crank_film: {
          kind: 'turn',
          max: 9,
          tap: TURN,
          limits: () => [Math.floor((filmAngle + 0.01) / TURN) * TURN, state.filmBase + FILM_TURNS * TURN],
          onTurn(angle, done) {
            const back = angle < filmAngle;
            filmAngle = angle;
            if (back && done && Math.abs(angle / TURN - Math.round(angle / TURN)) < 0.01) state.filmBase = angle;
          },
        },
        ring_shutter: {
          kind: 'turn', stops: angles(SPEEDS), limits: ringLimits('speed', 'aperture', SPEEDS, APERTURES), onStep: ringStep('speed', 'aperture', 'ring_aperture'),
        },
        ring_aperture: {
          kind: 'turn', stops: angles(APERTURES), limits: ringLimits('aperture', 'speed', APERTURES, SPEEDS), onStep: ringStep('aperture', 'speed', 'ring_shutter'),
        },
        // Smooth, no click stops; ends at infinity and at 0.9 m.
        knob_focus: {
          kind: 'turn',
          tap: -30 * DEG,
          limits: () => [DISTANCES[0][1] * DEG, DISTANCES[DISTANCES.length - 1][1] * DEG],
          onTurn(angle) {
            const text = distanceText(angle);
            if (text === state.distance) return;
            state.distance = text;
            refresh();
          },
        },
        // The catch around the release button: O = normal, T = the release stays in until it is pushed back.
        lever_time: {
          kind: 'turn',
          stops: [0, 46 * DEG],
          travel: 26,
          reach: 46 * DEG,
          limits: () => [0, 46 * DEG],
          onStep(k) {
            state.timeLock = k === 1;
            if (state.timeLock || !state.held || fingerOn) return;
            state.held = false;
            bus.emit('button:release', { device: 'hasselblad', name: 'btn_shutter' });
          },
        },
      },
    });
    let filmAngle = 0;
    let fingerOn = false;

    const offBtn = bus.on('button:down', (detail) => {
      if (detail?.device !== 'hasselblad') return;
      if (detail.name === 'btn_shutter') {
        fingerOn = true;
        if (state.held) return;
        state.held = true;
        state.wound = false;
        if (blinkTimer) window.clearTimeout(blinkTimer);
        if (hidden) return;
        state.blink = true;
        redraw();
        blinkTimer = window.setTimeout(() => {
          state.blink = false;
          blinkTimer = 0;
          redraw();
        }, 120);
      } else if (detail.name === 'btn_link') {
        state.linked = !state.linked;
      }
    });
    const offUp = bus.on('button:up', (detail) => {
      if (detail?.device !== 'hasselblad' || detail.name !== 'btn_shutter') return;
      fingerOn = false;
      if (!state.timeLock) state.held = false;
    });

    return {
      screen,
      motion,
      get shots() { return state.shots; },
      /** What is seen on the ground glass; null = the empty glass. `light`: see state. */
      setPhoto(photo, light) {
        if (photo === state.photo) return;
        state.photo = photo;
        state.light = photo ? light : [];
        refresh();
      },
      /** The engraved lines and figures alone, as they are over a photo. */
      engrave: (g, light) => drawGroundGlass(g, { ...state, photo: null, blink: false, light }),
      /** Buttons that stay in after the finger has gone. */
      latched: (name) => (name === 'btn_link' && state.linked) || (name === 'btn_shutter' && state.timeLock),
      setEnter(p) {
        hidden = p <= 0;
        if (stale && !hidden) redraw();
        const h = Math.max(0, Math.min(1, p / 0.5));
        const t = h * h * (3 - 2 * h);
        if (hood) hood(t);
        else if (lid) lid.rotation.x = (lid.userData.openAngle ?? -1.65) * t;
        requestRender();
      },
      dispose() {
        if (blinkTimer) window.clearTimeout(blinkTimer);
        clearTimeout(stale);
        offLang();
        offBtn();
        offUp();
        motion.dispose();
        screen.dispose();
      },
    };
  },
};
