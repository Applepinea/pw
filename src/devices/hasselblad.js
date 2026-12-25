import { BLEED, createDeviceScreen, MONO } from './screen.js';
import { createTurner } from './turn.js';

/**
 * Hasselblad 500C/M device module.
 * Keeps staged 4-flap waist-level hood opening (openStart..openEnd) and cameraPhase [0.42, 1].
 * Square focusing screen uses a fresh CanvasTexture matching 54 x 54 mm (1:1).
 */

const SCREEN_SIZE = 384;
const LCD_SCALE = 3;
const FOCUS_STEPS = ['1.2m', '2.0m', '5.0m', '∞'];
const FRAMES = 12; // on a roll of 120 film
const EXPOSURES = ['1/250  f/5.6', '1/125  f/8', '1/500  f/4', '1/60  f/11'];

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function drawGroundGlass(ctx2d, state) {
  const s = SCREEN_SIZE;
  const font = MONO;

  if (state.blink) return;

  // Outer framing inset
  const inset = 22;
  ctx2d.strokeStyle = 'rgba(28, 28, 26, 0.55)';
  ctx2d.lineWidth = 1.5;
  ctx2d.strokeRect(inset, inset, s - inset * 2, s - inset * 2);

  // Classic Hasselblad 3x3 crosshairs (thin engraved lines)
  ctx2d.strokeStyle = 'rgba(28, 28, 26, 0.42)';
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
  ctx2d.strokeStyle = 'rgba(24, 24, 22, 0.75)';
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
  ctx2d.fillStyle = 'rgba(24, 24, 22, 0.78)';
  ctx2d.font = `600 13px ${font}`;
  ctx2d.textBaseline = 'middle';
  ctx2d.textAlign = 'left';
  ctx2d.fillText('6×6  80mm', inset + 10, inset + 16);
  ctx2d.fillText(`${state.frame}/${FRAMES}`, inset + 10, s - inset - 16);
  ctx2d.textAlign = 'right';
  ctx2d.fillText(FOCUS_STEPS[state.focusIdx], s - inset - 10, inset + 16);

  ctx2d.textAlign = 'center';
  ctx2d.font = `600 14px ${font}`;
  ctx2d.fillText(EXPOSURES[(state.frame - 1) % EXPOSURES.length], s / 2, s - inset - 16);
}

/** Vignette towards the corners; it fades out as the screen turns into the page, which has a plain background. */
function drawGlassBg(ctx2d, state, open) {
  const s = SCREEN_SIZE;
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
    // Lid and back open first, then the sides: each pivot turns within its own openStart..openEnd.
    const pivots = ['hood_lid_pivot', 'hood_back_pivot', 'hood_side_l_pivot', 'hood_side_r_pivot']
      .map((name) => root.getObjectByName(name))
      .filter(Boolean);

    const state = {
      focusIdx: 0,
      frame: 1,
      blink: false,
      lang: detectDocLang(),
    };
    let blinkTimer = 0;
    const turner = createTurner(requestRender);

    const screen = createDeviceScreen(root.getObjectByName('screen'), {
      w: SCREEN_SIZE,
      h: SCREEN_SIZE,
      bg: '#d8d7d1',
      scale: LCD_SCALE,
      draw: (g) => drawGroundGlass(g, state),
      drawBg: (g, open) => drawGlassBg(g, state, open),
    });

    function redraw() {
      screen.redraw();
      requestRender();
    }

    redraw();

    const offLang = bus.on('lang:change', (detail) => {
      const next = detail?.lang === 'zh' ? 'zh' : 'en';
      if (next !== state.lang) {
        state.lang = next;
        redraw();
      }
    });

    const offBtn = bus.on('button:down', (detail) => {
      if (detail?.device !== 'hasselblad') return;
      if (detail.name === 'btn_shutter') {
        if (blinkTimer) window.clearTimeout(blinkTimer);
        state.blink = true;
        redraw();
        blinkTimer = window.setTimeout(() => {
          state.blink = false;
          blinkTimer = 0;
          redraw();
        }, 120);
      } else if (detail.name === 'knob_focus') {
        state.focusIdx = (state.focusIdx + 1) % FOCUS_STEPS.length;
        turner.turn(root.getObjectByName('knob_focus'), [0, 0, 1], Math.PI / 5);
        redraw();
      } else if (detail.name === 'crank') {
        // One full turn winds the film on to the next frame.
        state.frame = (state.frame % FRAMES) + 1;
        turner.turn(root.getObjectByName('crank'), [1, 0, 0], Math.PI * 2);
        redraw();
      }
    });

    return {
      screen,
      turns: [['knob_focus', [0, 0, 1]], ['crank', [1, 0, 0]]], // for tools/pipeline/cull-hidden.mjs
      setEnter(p) {
        const h = Math.max(0, Math.min(1, p / 0.5));
        for (const pivot of pivots) {
          const { openAngle = -1.65, openStart = 0, openEnd = 1 } = pivot.userData;
          const t = Math.max(0, Math.min(1, (h - openStart) / (openEnd - openStart)));
          pivot.rotation.x = openAngle * t * t * (3 - 2 * t);
        }
        requestRender();
      },
      dispose() {
        if (blinkTimer) window.clearTimeout(blinkTimer);
        offLang();
        offBtn();
        turner.dispose();
        screen.dispose();
      },
    };
  },
};
