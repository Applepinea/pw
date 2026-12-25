import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three';

/**
 * Hasselblad 500C/M device module.
 * Keeps staged 4-flap waist-level hood opening (openStart..openEnd) and cameraPhase [0.42, 1].
 * Square focusing screen uses a fresh CanvasTexture matching 54 x 54 mm (1:1).
 */

const SCREEN_SIZE = 384;
const LCD_SCALE = 2;
const FOCUS_STEPS = ['1.2m', '2.0m', '5.0m', '∞'];
const EXPOSURES = ['1/250  f/5.6', '1/125  f/8', '1/500  f/4', '1/60  f/11'];

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function drawGroundGlass(ctx2d, state) {
  const s = SCREEN_SIZE;
  const font = 'ui-monospace, SFMono-Regular, Menlo, "PingFang SC", "Microsoft YaHei", monospace';

  // Soft Acute-Matte ground glass background
  ctx2d.fillStyle = state.blink ? '#181816' : '#d8d7d1';
  ctx2d.fillRect(0, 0, s, s);
  if (state.blink) return;

  // Subtle vignette toward the square corners
  const grad = ctx2d.createRadialGradient(s / 2, s / 2, s * 0.16, s / 2, s / 2, s * 0.72);
  grad.addColorStop(0, 'rgba(255, 255, 250, 0.28)');
  grad.addColorStop(1, 'rgba(38, 38, 34, 0.18)');
  ctx2d.fillStyle = grad;
  ctx2d.fillRect(0, 0, s, s);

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
  ctx2d.textAlign = 'right';
  ctx2d.fillText(FOCUS_STEPS[state.focusIdx], s - inset - 10, inset + 16);

  ctx2d.textAlign = 'center';
  ctx2d.font = `600 14px ${font}`;
  ctx2d.fillText(EXPOSURES[state.focusIdx], s / 2, s - inset - 16);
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

    const screenNode = root.getObjectByName('screen');
    const canvas = document.createElement('canvas');
    canvas.width = SCREEN_SIZE * LCD_SCALE;
    canvas.height = SCREEN_SIZE * LCD_SCALE;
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
      focusIdx: 0,
      blink: false,
      lang: detectDocLang(),
    };
    let blinkTimer = 0;

    function emitState() {
      bus.emit('hasselblad:state', {
        focus: FOCUS_STEPS[state.focusIdx],
        exposure: EXPOSURES[state.focusIdx],
      });
    }

    function redraw() {
      if (ctx2d) {
        drawGroundGlass(ctx2d, state);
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
      } else if (detail.name === 'knob_focus' || detail.name === 'crank') {
        state.focusIdx = (state.focusIdx + 1) % FOCUS_STEPS.length;
        redraw();
      }
    });

    return {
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
        tex.dispose();
        screenMat?.dispose();
      },
    };
  },
};
