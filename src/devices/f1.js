import { BLEED, EDGE, createDeviceScreen, MONO } from './screen.js';
import { createMotion } from './motion.js';

/**
 * McLaren F1 steering wheel device module.
 * Clones screen_glass before fading (shared with led_glass in the GLB).
 * Central display uses a fresh CanvasTexture matching 94.4 x 56.1 mm (~1.68:1).
 */

const SCREEN_W = 384;
const SCREEN_H = 228;
const LCD_SCALE = 3;
const GEARS = ['N', '1', '2', '3', '4', '5', '6', '7', '8'];
const PIT_SPEED = 80;
const MESSAGE_MS = 1800;
const DIAL_STEP = (Math.PI * 2) / 15; // 14 positions and one gap for the label
const DIAL_START = { knob_1: 9, knob_2: 1, knob_3: 9 }; // where they point in the model
const ROLLER_STEP = (Math.PI * 2) / 9; // numbered 1 to 9
/** Paddles, from the top: free to assign, gears, clutch. All are pulled towards the driver and spring back. */
const PADDLE = { kind: 'hold', reach: 0.07 };
const CLUTCH = { kind: 'hold', reach: 0.2, modulate: true, max: 1.6 };
const TOGGLE = { kind: 'spring', reach: 0.42, travel: 14 };
/** The rotary switches: what they are called on the display. */
const DIALS = { knob_1: 'DIFF', knob_2: 'STRAT', knob_3: 'ENGINE' };
/** What the display says for each control; the wheel's own labels where it has some (OT, N, PLS, ACS). */
const LABELS = {
  btn_l1: 'BBAL -', btn_r1: 'BBAL +', btn_l3: 'CANCEL', btn_l4: 'NEUTRAL', btn_l5: 'RADIO', btn_r4: 'DRINK', btn_r5: 'ACS',
  paddle_l: 'SHIFT DOWN', paddle_r: 'SHIFT UP',
};

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function drawDash(ctx2d, state) {
  const font = MONO;
  const gearLabel = GEARS[state.gear];
  const full = state.gear === 0 ? 0 : Math.min(342, Math.round(state.gear * 38 + state.rpm * 34));
  const speed = state.limiter ? Math.min(PIT_SPEED, full) : full;

  // Top RPM shift bar (15 segments)
  const segs = 15;
  const barX = 16;
  const barY = 12;
  const gap = 4;
  const segW = (SCREEN_W - barX * 2 - gap * (segs - 1)) / segs;
  const lit = Math.round(state.rpm * segs);
  for (let i = 0; i < segs; i += 1) {
    let color = '#1f2630';
    if (i < lit) {
      color = i < 6 ? '#34d399' : i < 11 ? '#f59e0b' : '#38bdf8';
    }
    ctx2d.fillStyle = color;
    ctx2d.fillRect(barX + i * (segW + gap), barY, segW, 12);
  }

  // Left telemetry column
  ctx2d.textBaseline = 'middle';
  ctx2d.textAlign = 'left';
  ctx2d.fillStyle = '#7e8ba0';
  ctx2d.font = `600 12px ${font}`;
  ctx2d.fillText('BBAL', 20, 62);
  ctx2d.fillStyle = '#f8fafc';
  ctx2d.font = `700 22px ${font}`;
  ctx2d.fillText(`${state.bbal.toFixed(1)}`, 20, 86);

  ctx2d.fillStyle = '#7e8ba0';
  ctx2d.font = `600 12px ${font}`;
  ctx2d.fillText('ERS', 20, 128);
  ctx2d.fillStyle = state.overtake || state.drs ? '#34d399' : '#fbbf24';
  ctx2d.font = `700 20px ${font}`;
  ctx2d.fillText(state.overtake ? 'OVERTAKE' : state.drs ? 'DRS ON' : 'DEPLOY', 20, 152);

  // Center gear indicator
  ctx2d.fillStyle = '#141a24';
  ctx2d.fillRect(138, 42, 108, 124);
  ctx2d.strokeStyle = '#ff8000';
  ctx2d.lineWidth = 2.5;
  ctx2d.strokeRect(138, 42, 108, 124);
  ctx2d.fillStyle = '#ff8000';
  ctx2d.font = `700 11px ${font}`;
  ctx2d.textAlign = 'center';
  ctx2d.fillText('GEAR', 192, 58);
  ctx2d.fillStyle = '#ffffff';
  ctx2d.font = `700 76px ${font}`;
  ctx2d.fillText(gearLabel, 192, 114);

  // Right telemetry column
  ctx2d.textAlign = 'right';
  ctx2d.fillStyle = '#7e8ba0';
  ctx2d.font = `600 12px ${font}`;
  ctx2d.fillText('KM/H', SCREEN_W - 20, 62);
  ctx2d.fillStyle = '#f8fafc';
  ctx2d.font = `700 24px ${font}`;
  ctx2d.fillText(String(speed).padStart(3, '0'), SCREEN_W - 20, 86);

  ctx2d.fillStyle = '#7e8ba0';
  ctx2d.font = `600 12px ${font}`;
  ctx2d.fillText('DELTA', SCREEN_W - 20, 128);
  ctx2d.fillStyle = '#34d399';
  ctx2d.font = `700 20px ${font}`;
  ctx2d.fillText('-0.24', SCREEN_W - 20, 152);

  // Bottom mode bar
  ctx2d.fillStyle = '#1a2230';
  ctx2d.fillRect(-BLEED, SCREEN_H - 36, SCREEN_W + BLEED * 2, 36 - EDGE);
  ctx2d.fillStyle = '#ff8000';
  ctx2d.font = `700 13px ${font}`;
  ctx2d.textAlign = 'left';
  ctx2d.fillText(state.limiter ? 'PIT LIMITER' : `STRAT ${state.dials.knob_2}`, 18, SCREEN_H - 18);
  ctx2d.fillStyle = '#9aa6b8';
  ctx2d.font = `500 11px ${font}`;
  ctx2d.textAlign = 'right';
  ctx2d.fillText(state.message || (state.lang === 'zh' ? '拨片换挡 · 下滑进入' : 'PADDLES SHIFT · SCROLL'), SCREEN_W - 18, SCREEN_H - 18);
}

/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'f1',
  model: 'models/f1.glb',
  enterTarget: 'screen',
  cameraPhase: [0, 1],
  setup(root, ctx) {
    const { bus, requestRender } = ctx;
    const glass = root.getObjectByName('screen_glass');
    let glassMat = null;
    if (glass?.isMesh && glass.material) {
      // Clone shared glass material so led_glass stays unaffected
      glassMat = glass.material.clone();
      glass.material = glassMat;
    }
    const baseOpacity = glassMat?.opacity ?? 0.12;

    const state = {
      gear: 4,
      rpm: 0.72,
      bbal: 56.5,
      drs: false,
      overtake: false,
      limiter: false,
      dials: { ...DIAL_START },
      message: '',
      lang: detectDocLang(),
    };

    const screen = createDeviceScreen(root.getObjectByName('screen'), {
      w: SCREEN_W, h: SCREEN_H, bg: '#0c0f14', scale: LCD_SCALE, draw: (g) => drawDash(g, state),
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

    let messageTimer = 0;

    function say(text) {
      state.message = text;
      window.clearTimeout(messageTimer);
      messageTimer = window.setTimeout(() => {
        state.message = '';
        redraw();
      }, MESSAGE_MS);
    }

    function shift(by) {
      const next = Math.min(8, Math.max(0, state.gear + by));
      if (next === state.gear) return;
      state.gear = next;
      // Revs drop after shifting up and jump after shifting down.
      state.rpm = next === 0 ? 0.2 : by > 0 ? 0.6 : 0.93;
    }

    const offBtn = bus.on('button:down', (detail) => {
      if (detail?.device !== 'f1') return;
      const name = String(detail.name || '');
      say(LABELS[name] || '');
      switch (name) {
        case 'paddle_r':
          shift(1);
          break;
        case 'paddle_l':
          shift(-1);
          break;
        case 'btn_l4':
          shift(-state.gear);
          break;
        case 'btn_r1':
          state.bbal = Math.min(62, state.bbal + 0.5);
          break;
        case 'btn_l1':
          state.bbal = Math.max(50, state.bbal - 0.5);
          break;
        case 'btn_l2':
          state.overtake = !state.overtake;
          say(`OVERTAKE ${state.overtake ? 'ON' : 'OFF'}`);
          break;
        case 'btn_r2':
          state.limiter = !state.limiter;
          say(`PIT LIMITER ${state.limiter ? 'ON' : 'OFF'}`);
          break;
        case 'btn_r3':
          state.drs = !state.drs;
          say(`DRS ${state.drs ? 'ON' : 'OFF'}`);
          break;
        case 'btn_l3':
          state.overtake = false;
          state.drs = false;
          state.limiter = false;
          break;
        default:
          break;
      }
      redraw();
    });

    const dial = (name) => {
      const slot = (k) => (((k + DIAL_START[name] - 1) % 15) + 15) % 15;
      return {
        kind: 'turn',
        step: DIAL_STEP,
        skip: (k) => slot(k) === 14, // the label sits there
        onStep(k) {
          state.dials[name] = slot(k) + 1;
          say(`${DIALS[name]} ${state.dials[name]}`);
          redraw();
        },
      };
    };
    const parts = {
      paddle_l: PADDLE, paddle_r: PADDLE, paddle_top_l: PADDLE, paddle_top_r: PADDLE,
      clutch_l: CLUTCH, clutch_r: CLUTCH, toggle_l: TOGGLE, toggle_r: TOGGLE,
    };
    for (const name of Object.keys(DIALS)) parts[name] = dial(name);
    for (const side of ['l', 'r']) for (let i = 1; i <= 3; i += 1) parts[`roller_${side}${i}`] = { kind: 'turn', step: ROLLER_STEP };
    const motion = createMotion({ root, device: 'f1', bus, requestRender, parts });

    return {
      screen,
      motion,
      setEnter(p) {
        if (glassMat) {
          const fade = Math.max(0, Math.min(1, (p - 0.6) / 0.3));
          glassMat.opacity = baseOpacity * (1 - fade);
          glass.visible = glassMat.opacity > 0.005;
        }
        requestRender();
      },
      dispose() {
        offLang();
        offBtn();
        window.clearTimeout(messageTimer);
        motion.dispose();
        screen.dispose();
        glassMat?.dispose();
      },
    };
  },
};
