import { BLEED, EDGE, createDeviceScreen, MONO } from './screen.js';

/**
 * Nintendo DS Lite device module.
 * Keeps Claude-tuned lid_pivot opening and cameraPhase untouched.
 */

const TOP_W = 320;
const TOP_H = 232; // 61.9 x 44.9 mm (~1.38:1)
const BOT_W = 320;
const BOT_H = 244; // 60.3 x 46.0 mm (~1.31:1)
const LCD_SCALE = 4;
const DPAD_TILT = 0.05; // radians, towards the pressed arm

const SLOTS = {
  zh: ['掌机记录', '开源汉化', '像素工具', '试玩笔记'],
  en: ['Handhelds', 'Localization', 'Pixel Tools', 'Play Notes'],
};

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function drawTopScreen(ctx2d, state) {
  const font = MONO;
  const items = SLOTS[state.lang] || SLOTS.en;
  // Subtle top bar
  ctx2d.fillStyle = '#1b314e';
  ctx2d.fillRect(-BLEED, EDGE, TOP_W + BLEED * 2, 34 - EDGE);
  ctx2d.fillStyle = '#e8f1fa';
  ctx2d.font = `700 14px ${font}`;
  ctx2d.textBaseline = 'middle';
  ctx2d.textAlign = 'left';
  ctx2d.fillText('NINTENDO DS LITE', 16, 17);
  ctx2d.fillStyle = '#5ea9ff';
  ctx2d.textAlign = 'right';
  ctx2d.fillText(state.badge, TOP_W - 16, 17);

  // Selected card centerpiece
  const cardX = 24;
  const cardY = 58;
  const cardW = TOP_W - 48;
  const cardH = 112;
  ctx2d.fillStyle = '#182b44';
  ctx2d.fillRect(cardX, cardY, cardW, cardH);
  ctx2d.strokeStyle = '#5ea9ff';
  ctx2d.lineWidth = 2;
  ctx2d.strokeRect(cardX, cardY, cardW, cardH);

  ctx2d.fillStyle = '#8ec5ff';
  ctx2d.font = `600 12px ${font}`;
  ctx2d.textAlign = 'left';
  ctx2d.fillText(`SLOT 0${state.selected + 1}`, cardX + 18, cardY + 28);

  ctx2d.fillStyle = '#ffffff';
  ctx2d.font = `700 26px ${font}`;
  ctx2d.fillText(items[state.selected], cardX + 18, cardY + 64);

  ctx2d.fillStyle = '#9bb6d1';
  ctx2d.font = `500 12px ${font}`;
  ctx2d.fillText(state.lastBtn ? `KEY: ${state.lastBtn}` : 'PRESS A / D-PAD', cardX + 18, cardY + 94);

  // Bottom hint strip
  ctx2d.fillStyle = '#7ea1c4';
  ctx2d.font = `500 11px ${font}`;
  ctx2d.textAlign = 'center';
  ctx2d.fillText(state.lang === 'zh' ? '下滑进入 · 按钮可切换卡片' : 'Scroll to enter · Buttons switch slot', TOP_W / 2, TOP_H - 22);
}

function drawBottomScreen(ctx2d, state) {
  const font = MONO;
  const items = SLOTS[state.lang] || SLOTS.en;
  // Light DS Lite touch launcher grid
  const pad = 18;
  const gap = 12;
  const cellW = (BOT_W - pad * 2 - gap) / 2;
  const cellH = 82;
  const topY = 26;

  items.forEach((label, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = pad + col * (cellW + gap);
    const y = topY + row * (cellH + gap);
    const active = idx === state.selected;

    ctx2d.fillStyle = active ? '#1b314e' : '#ffffff';
    ctx2d.fillRect(x, y, cellW, cellH);
    ctx2d.strokeStyle = active ? '#5ea9ff' : '#b8c7d8';
    ctx2d.lineWidth = active ? 3 : 1.5;
    ctx2d.strokeRect(x, y, cellW, cellH);

    ctx2d.fillStyle = active ? '#8ec5ff' : '#5f7690';
    ctx2d.font = `700 11px ${font}`;
    ctx2d.textAlign = 'left';
    ctx2d.textBaseline = 'middle';
    ctx2d.fillText(`0${idx + 1}`, x + 12, y + 22);

    ctx2d.fillStyle = active ? '#ffffff' : '#182b44';
    ctx2d.font = `700 15px ${font}`;
    ctx2d.fillText(label, x + 12, y + 52);
  });

  // Footer status bar
  ctx2d.fillStyle = '#d3dee9';
  ctx2d.fillRect(0, BOT_H - 34, BOT_W, 34);
  ctx2d.fillStyle = '#2d4663';
  ctx2d.font = `600 11px ${font}`;
  ctx2d.textAlign = 'center';
  ctx2d.fillText(state.lang === 'zh' ? '触摸屏菜单 · A 确认 / D-Pad 选择' : 'Touch Menu · A Select / D-Pad Move', BOT_W / 2, BOT_H - 17);
}

/**
 * The plastic's clear coat is a full mirror at grazing angles and drew a dark line around the lid: fade it there.
 * @param {import('three').MeshPhysicalMaterial} mat
 */
function softenCoat(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat *= smoothstep(0.0, 0.35, dot(normal, normalize(vViewPosition)));`);
  };
  mat.customProgramCacheKey = () => 'ndsl-coat';
}

/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'ndsl',
  model: 'models/ndsl.glb',
  enterTarget: 'screen_top',
  cameraPhase: [0.35, 1],
  setup(root, ctx) {
    const { bus, requestRender } = ctx;
    const pivot = root.getObjectByName('lid_pivot');
    root.traverse((o) => { if (o.material?.clearcoat) softenCoat(o.material); });
    const openAngle = pivot?.userData?.openAngle ?? -2.4435;

    const state = {
      selected: 0,
      lang: detectDocLang(),
      badge: 'READY',
      lastBtn: '',
    };

    const topScr = createDeviceScreen(root.getObjectByName('screen_top'), {
      w: TOP_W, h: TOP_H, bg: '#0f1c2e', scale: LCD_SCALE, draw: (g) => drawTopScreen(g, state),
    });
    const botScr = createDeviceScreen(root.getObjectByName('screen_bottom'), {
      w: BOT_W, h: BOT_H, bg: '#e7edf4', scale: LCD_SCALE, draw: (g) => drawBottomScreen(g, state),
    });

    function redraw() {
      topScr.redraw();
      botScr.redraw();
      bus.emit('ndsl:state', { selected: state.selected, badge: state.badge });
      requestRender();
    }

    const dpad = root.getObjectByName('btn_dpad');
    /** Which arm was pressed. point: where it was hit, from the pad's centre (x right, z towards the player). */
    function pressDpad(point) {
      if (!point) return;
      const [col, row] = [state.selected % 2, state.selected >> 1];
      const sideways = Math.abs(point.x) > Math.abs(point.z);
      const dir = Math.sign(sideways ? point.x : point.z) || 1;
      const next = sideways ? [Math.min(1, Math.max(0, col + dir)), row] : [col, Math.min(1, Math.max(0, row + dir))];
      state.selected = next[1] * 2 + next[0];
      state.lastBtn = sideways ? (dir > 0 ? '▶' : '◀') : (dir > 0 ? '▼' : '▲');
      if (dpad) dpad.rotation.set(sideways ? 0 : dir * DPAD_TILT, 0, sideways ? -dir * DPAD_TILT : 0);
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
      if (detail?.device !== 'ndsl') return;
      const name = String(detail.name || '');
      state.lastBtn = name.replace('btn_', '').toUpperCase();
      switch (name) {
        case 'btn_dpad':
          pressDpad(detail.point);
          break;
        case 'btn_r':
        case 'btn_select':
          state.selected = (state.selected + 1) % 4;
          break;
        case 'btn_l':
        case 'btn_b':
          state.selected = (state.selected + 3) % 4;
          break;
        case 'btn_a':
        case 'btn_start':
          state.badge = 'OPEN';
          break;
        case 'btn_x':
        case 'btn_y':
          state.badge = 'READY';
          break;
        default:
          break;
      }
      redraw();
    });

    const offUp = bus.on('button:up', (detail) => {
      if (detail?.device !== 'ndsl' || detail.name !== 'btn_dpad' || !dpad) return;
      dpad.rotation.set(0, 0, 0);
      requestRender();
    });

    return {
      screen: topScr,
      setEnter(p) {
        if (pivot) {
          // Same easing as the camera move (config view), so lid and camera start and stop together.
          const t = Math.max(0, Math.min(1, p / 0.5));
          pivot.rotation.x = openAngle * t * t * (3 - 2 * t);
        }
        requestRender();
      },
      dispose() {
        offLang();
        offBtn();
        offUp();
        topScr.dispose();
        botScr.dispose();
      },
    };
  },
};
