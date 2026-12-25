import {
  CanvasTexture, DoubleSide, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Plane, Quaternion, Raycaster, SRGBColorSpace, Vector2, Vector3,
} from 'three';

/**
 * iPod Classic (1st gen) device module.
 * Fixed click wheel emits wheel:step on angular drag inside [radiusInner, radiusOuter].
 * LCD screen uses a fresh CanvasTexture matching 40.9 x 33.2 mm (~1.23:1).
 */

const MENU_LABELS = {
  zh: ['音乐', '项目', '笔记', '关于', '设置'],
  en: ['Music', 'Projects', 'Notes', 'About', 'Settings'],
};
const MENU_HINTS = {
  zh: '下滑或按 MENU 返回',
  en: 'Scroll down or press MENU',
};
const SCREEN_W = 320;
const SCREEN_H = 260;
const LCD_SCALE = 4; // the screen ends up filling the whole view

function detectDocLang() {
  const htmlLang = typeof document !== 'undefined' ? (document.documentElement?.lang || '') : '';
  return htmlLang.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

/**
 * Normalize angle difference into (-PI, PI].
 * @param {number} a
 * @returns {number}
 */
function wrapAngle(a) {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Draw 1st-gen monochrome LCD interface onto a canvas.
 * Text stays inset so the real GLB rounded bezel never clips corners.
 * @param {CanvasRenderingContext2D} ctx2d
 * @param {{ selected: number, playing: boolean, subTitle: string | null, lang: 'zh' | 'en' }} state
 */
function drawLcd(ctx2d, state) {
  const bg = '#c7d3bf';
  const fg = '#1e261b';
  const padX = 24;
  const padY = 18;
  const barH = 34;
  const items = MENU_LABELS[state.lang] || MENU_LABELS.en;
  const fontStack = 'ui-monospace, SFMono-Regular, Menlo, "PingFang SC", "Microsoft YaHei", monospace';

  ctx2d.fillStyle = bg;
  ctx2d.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Top title bar
  ctx2d.fillStyle = fg;
  ctx2d.fillRect(padX, padY, SCREEN_W - padX * 2, barH);
  ctx2d.fillStyle = bg;
  ctx2d.font = `700 18px ${fontStack}`;
  ctx2d.textBaseline = 'middle';
  ctx2d.textAlign = 'left';
  ctx2d.fillText(state.playing ? '▶ iPod' : 'iPod', padX + 10, padY + barH / 2 + 1);

  // Battery glyph on the right
  const bx = SCREEN_W - padX - 38;
  const by = padY + 10;
  ctx2d.strokeStyle = bg;
  ctx2d.lineWidth = 2;
  ctx2d.strokeRect(bx, by, 24, 14);
  ctx2d.fillStyle = bg;
  ctx2d.fillRect(bx + 24, by + 4, 3, 6);
  ctx2d.fillRect(bx + 3, by + 3, 14, 8);

  if (state.subTitle) {
    ctx2d.fillStyle = fg;
    ctx2d.font = `700 22px ${fontStack}`;
    ctx2d.textAlign = 'center';
    ctx2d.fillText(state.subTitle, SCREEN_W / 2, SCREEN_H * 0.52);
    ctx2d.font = `500 14px ${fontStack}`;
    ctx2d.fillText(MENU_HINTS[state.lang] || MENU_HINTS.en, SCREEN_W / 2, SCREEN_H * 0.68);
    return;
  }

  // Menu list with inverted highlight row
  const rowTop = padY + barH + 10;
  const rowH = 34;
  ctx2d.font = `600 18px ${fontStack}`;
  items.forEach((label, idx) => {
    const y = rowTop + idx * rowH;
    const isSel = idx === state.selected;
    if (isSel) {
      ctx2d.fillStyle = fg;
      ctx2d.fillRect(padX, y, SCREEN_W - padX * 2, rowH - 2);
      ctx2d.fillStyle = bg;
    } else {
      ctx2d.fillStyle = fg;
    }
    ctx2d.textAlign = 'left';
    ctx2d.fillText(label, padX + 12, y + rowH / 2 - 1);
    ctx2d.textAlign = 'right';
    ctx2d.fillText('›', SCREEN_W - padX - 10, y + rowH / 2 - 1);
  });
}

/**
 * Clear acrylic without a transmission pass: almost invisible seen straight on, denser towards the rounded
 * edges, and reflections stay at full strength instead of fading with the opacity.
 * material.opacity (0..1) fades the whole layer.
 * @param {import('three').Mesh} mesh
 */
function makeAcrylic(mesh) {
  mesh.material?.dispose();
  const mat = new MeshStandardMaterial({
    color: 0xb4bcc4, roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.5,
    side: DoubleSide, // the inside of the side walls is what you see through the clear rim
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float edge = pow(1.0 - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 1.5);
      float body = 0.02 + 0.5 * edge;
      vec3 shine = totalSpecular;
      float a = clamp(body + max(shine.r, max(shine.g, shine.b)) * 0.8, 0.0, 1.0);
      outgoingLight = (totalDiffuse * body + shine) / max(a, 0.001);
      diffuseColor.a = a * opacity;
      #include <opaque_fragment>`);
  };
  mesh.material = mat;
}

/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'ipod',
  model: 'models/ipod.glb',
  enterTarget: 'screen',
  cameraPhase: [0, 1],
  setup(root, ctx) {
    const { camera, bus, config, requestRender } = ctx;
    const glass = root.getObjectByName('front_glass');
    if (glass?.isMesh) makeAcrylic(glass);
    const baseOpacity = glass?.material?.opacity ?? 1;

    const wheelCenter = root.getObjectByName('wheel_center');
    const radiusInner = Number(wheelCenter?.userData?.radiusInner) || 0.0077;
    const radiusOuter = Number(wheelCenter?.userData?.radiusOuter) || 0.0206;
    const stepsPerRev = Number(config?.wheelStepsPerRev) || 24;
    const stepRad = (Math.PI * 2) / stepsPerRev;

    // Assign a dedicated CanvasTexture material so we never mutate shared GLB materials
    const screenNode = root.getObjectByName('screen');
    const lcdCanvas = document.createElement('canvas');
    lcdCanvas.width = SCREEN_W * LCD_SCALE;
    lcdCanvas.height = SCREEN_H * LCD_SCALE;
    const lcdCtx = lcdCanvas.getContext('2d');
    lcdCtx?.scale(LCD_SCALE, LCD_SCALE);
    const screenTex = new CanvasTexture(lcdCanvas);
    screenTex.colorSpace = SRGBColorSpace;
    screenTex.anisotropy = 4;
    let screenMat = null;
    if (screenNode && screenNode.isMesh) {
      // glTF UVs start at the top-left, three's own geometry (placeholder) at the bottom-left.
      const { uv, position } = screenNode.geometry.attributes;
      let top = 0;
      for (let i = 1; i < position.count; i += 1) if (position.getY(i) > position.getY(top)) top = i;
      screenTex.flipY = uv.getY(top) > 0.5;
      // Not tone mapped, so the colours match the CSS transition layer.
      screenMat = new MeshBasicMaterial({ map: screenTex, toneMapped: false });
      screenNode.material = screenMat;
    }

    const state = {
      selected: 0,
      playing: false,
      subTitle: null,
      lang: detectDocLang(),
    };

    function emitState() {
      bus.emit('ipod:state', { selected: state.selected, playing: state.playing });
    }

    function redraw() {
      if (!lcdCtx) return;
      drawLcd(lcdCtx, state);
      screenTex.needsUpdate = true;
      emitState();
      requestRender();
    }

    function stepMenu(dir) {
      const len = MENU_LABELS[state.lang].length;
      state.subTitle = null;
      state.selected = (state.selected + dir + len) % len;
      redraw();
    }

    redraw();

    // Pointer projection onto wheel_center local plane
    const raycaster = new Raycaster();
    const ndc = new Vector2();
    const worldPos = new Vector3();
    const worldQuat = new Quaternion();
    const worldNormal = new Vector3();
    const invMatrix = new Matrix4();
    const hitWorld = new Vector3();
    const hitLocal = new Vector3();
    const plane = new Plane();

    let enterP = 0;
    /** @type {{ pointerId: number, lastAngle: number, accum: number } | null} */
    let wheelDrag = null;

    function projectToWheel(e) {
      if (!wheelCenter || !camera) return null;
      const canvas = e.target && e.target.getBoundingClientRect ? e.target : document.getElementById('scene');
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      wheelCenter.updateWorldMatrix(true, false);
      wheelCenter.getWorldPosition(worldPos);
      wheelCenter.getWorldQuaternion(worldQuat);
      worldNormal.set(0, 0, 1).applyQuaternion(worldQuat).normalize();
      plane.setFromNormalAndCoplanarPoint(worldNormal, worldPos);

      if (!raycaster.ray.intersectPlane(plane, hitWorld)) return null;
      invMatrix.copy(wheelCenter.matrixWorld).invert();
      hitLocal.copy(hitWorld).applyMatrix4(invMatrix);

      const r = Math.hypot(hitLocal.x, hitLocal.y);
      const angle = Math.atan2(hitLocal.y, hitLocal.x);
      return { r, angle };
    }

    function onWindowMove(e) {
      if (!wheelDrag || e.pointerId !== wheelDrag.pointerId) return;
      const hit = projectToWheel(e);
      if (!hit) return;
      const delta = wrapAngle(hit.angle - wheelDrag.lastAngle);
      wheelDrag.lastAngle = hit.angle;
      wheelDrag.accum += delta;

      while (Math.abs(wheelDrag.accum) >= stepRad) {
        // Clockwise drag (negative math angle) steps down (+1)
        const dir = wheelDrag.accum < 0 ? 1 : -1;
        wheelDrag.accum -= (wheelDrag.accum < 0 ? -stepRad : stepRad);
        bus.emit('wheel:step', { dir });
        stepMenu(dir);
      }
    }

    function endWheelDrag(e) {
      if (!wheelDrag || (e && e.pointerId !== wheelDrag.pointerId)) return;
      const sc = document.getElementById('scene');
      if (sc) delete sc.dataset.wheelActive;
      wheelDrag = null;
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', endWheelDrag);
      window.removeEventListener('pointercancel', endWheelDrag);
    }

    function onPointer(e) {
      if (!wheelCenter || e.type !== 'pointerdown' || wheelDrag) return;
      // Once the push-in has started the wheel fills the view; leave the gesture to scrolling.
      if (enterP > config.switchLockProgress) return;
      const hit = projectToWheel(e);
      if (!hit) return;
      if (hit.r < radiusInner || hit.r > radiusOuter) return;
      const sc = document.getElementById('scene');
      if (sc) sc.dataset.wheelActive = '1';
      wheelDrag = { pointerId: e.pointerId, lastAngle: hit.angle, accum: 0 };
      window.addEventListener('pointermove', onWindowMove);
      window.addEventListener('pointerup', endWheelDrag);
      window.addEventListener('pointercancel', endWheelDrag);
    }

    // On touch screens the browser would take over a vertical move as a scroll and cancel the drag.
    // pointerdown comes before touchstart, so wheelDrag is already set here.
    const sceneEl = document.getElementById('scene');
    const keepTouch = (e) => {
      if (wheelDrag && e.cancelable) e.preventDefault();
    };
    sceneEl?.addEventListener('touchstart', keepTouch, { passive: false });

    const offLang = bus.on('lang:change', (detail) => {
      const next = detail?.lang === 'zh' ? 'zh' : 'en';
      if (next !== state.lang) {
        state.lang = next;
        state.subTitle = null;
        redraw();
      }
    });

    const offBtn = bus.on('button:down', (detail) => {
      if (detail?.device !== 'ipod') return;
      const items = MENU_LABELS[state.lang] || MENU_LABELS.en;
      switch (detail.name) {
        case 'btn_next':
          bus.emit('wheel:step', { dir: 1 });
          stepMenu(1);
          break;
        case 'btn_prev':
          bus.emit('wheel:step', { dir: -1 });
          stepMenu(-1);
          break;
        case 'btn_menu':
          state.subTitle = null;
          redraw();
          break;
        case 'btn_select':
          state.subTitle = state.subTitle ? null : items[state.selected];
          redraw();
          break;
        case 'btn_play':
          state.playing = !state.playing;
          redraw();
          break;
        default:
          break;
      }
    });

    return {
      setEnter(p) {
        enterP = p;
        if (glass?.material) {
          const fade = Math.max(0, Math.min(1, (p - 0.78) / 0.18));
          glass.material.opacity = baseOpacity * (1 - fade);
          glass.visible = glass.material.opacity > 0.005;
        }
        requestRender();
      },
      onPointer,
      dispose() {
        endWheelDrag();
        sceneEl?.removeEventListener('touchstart', keepTouch);
        offLang();
        offBtn();
        screenTex.dispose();
        if (screenMat) screenMat.dispose();
      },
    };
  },
};
