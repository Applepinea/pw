import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three';

/**
 * McLaren F1 steering wheel device module.
 * Clones screen_glass before fading (shared with led_glass in the GLB).
 * Central display uses a fresh CanvasTexture matching 94.4 x 56.1 mm (~1.68:1).
 */

const SCREEN_W = 384;
const SCREEN_H = 228;
const LCD_SCALE = 3;
const GEARS = ['N', '1', '2', '3', '4', '5', '6', '7', '8'];
const MODES = ['STRAT 1', 'STRAT 2', 'QUALY', 'PIT'];

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function drawDash(ctx2d, state) {
  const font = 'ui-monospace, SFMono-Regular, Menlo, monospace';
  const gearLabel = GEARS[state.gear];
  const speed = state.gear === 0 ? 0 : Math.min(342, Math.round(state.gear * 38 + state.rpm * 34));

  ctx2d.fillStyle = '#0c0f14';
  ctx2d.fillRect(0, 0, SCREEN_W, SCREEN_H);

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
  ctx2d.fillStyle = state.drs ? '#34d399' : '#fbbf24';
  ctx2d.font = `700 20px ${font}`;
  ctx2d.fillText(state.drs ? 'DRS ON' : 'DEPLOY', 20, 152);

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
  ctx2d.fillRect(0, SCREEN_H - 36, SCREEN_W, 36);
  ctx2d.fillStyle = '#ff8000';
  ctx2d.font = `700 13px ${font}`;
  ctx2d.textAlign = 'left';
  ctx2d.fillText(MODES[state.mode], 18, SCREEN_H - 18);
  ctx2d.fillStyle = '#9aa6b8';
  ctx2d.font = `500 11px ${font}`;
  ctx2d.textAlign = 'right';
  ctx2d.fillText(state.lastBtn || (state.lang === 'zh' ? '拨片换挡 · 下滑进入' : 'PADDLES SHIFT · SCROLL'), SCREEN_W - 18, SCREEN_H - 18);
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

    const screenNode = root.getObjectByName('screen');
    const canvas = document.createElement('canvas');
    canvas.width = SCREEN_W * LCD_SCALE;
    canvas.height = SCREEN_H * LCD_SCALE;
    const ctx2d = canvas.getContext('2d');
    ctx2d?.scale(LCD_SCALE, LCD_SCALE);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    let screenMat = null;
    if (screenNode?.isMesh) {
      const { uv, position } = screenNode.geometry.attributes;
      let top = 0;
      for (let i = 1; i < position.count; i += 1) {
        if (position.getY(i) > position.getY(top)) top = i;
      }
      tex.flipY = uv.getY(top) > 0.5;
      screenMat = new MeshBasicMaterial({ map: tex, toneMapped: false });
      screenNode.material = screenMat;
    }

    const state = {
      gear: 4,
      rpm: 0.72,
      bbal: 56.5,
      drs: false,
      mode: 0,
      lastBtn: '',
      lang: detectDocLang(),
    };

    function emitState() {
      bus.emit('f1:state', { gear: GEARS[state.gear], mode: MODES[state.mode], drs: state.drs });
    }

    function redraw() {
      if (ctx2d) {
        drawDash(ctx2d, state);
        tex.needsUpdate = true;
      }
      emitState();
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
      if (detail?.device !== 'f1') return;
      const name = String(detail.name || '');
      state.lastBtn = name.toUpperCase();
      switch (name) {
        case 'paddle_r':
          state.gear = Math.min(8, state.gear + 1);
          state.rpm = Math.min(0.98, 0.55 + state.gear * 0.05);
          break;
        case 'paddle_l':
          state.gear = Math.max(0, state.gear - 1);
          state.rpm = state.gear === 0 ? 0.2 : Math.max(0.35, 0.55 + state.gear * 0.05);
          break;
        case 'btn_r1':
          state.bbal = Math.min(62, state.bbal + 0.5);
          break;
        case 'btn_l1':
          state.bbal = Math.max(50, state.bbal - 0.5);
          break;
        case 'btn_l2':
        case 'btn_r2':
          state.drs = !state.drs;
          break;
        case 'knob_1':
        case 'knob_2':
        case 'knob_3':
        case 'toggle_l':
        case 'toggle_r':
          state.mode = (state.mode + 1) % MODES.length;
          break;
        default:
          break;
      }
      redraw();
    });

    return {
      setEnter(p) {
        if (glassMat) {
          const fade = Math.max(0, Math.min(1, (p - 0.8) / 0.18));
          glassMat.opacity = baseOpacity * (1 - fade);
          glass.visible = glassMat.opacity > 0.005;
        }
        requestRender();
      },
      dispose() {
        offLang();
        offBtn();
        tex.dispose();
        screenMat?.dispose();
        glassMat?.dispose();
      },
    };
  },
};
