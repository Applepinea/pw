import {
  Matrix4, Plane, Quaternion, Raycaster, Vector2, Vector3,
} from 'three';
import { createLcd, LCD, LCD_H, LCD_W } from './ipod-lcd.js';
import { makeAcrylic, makeGlossy } from './ipod-materials.js';
import { createDeviceScreen } from './screen.js';

/**
 * iPod Classic (1st gen) device module.
 * Fixed click wheel emits wheel:step on angular drag inside [radiusInner, radiusOuter].
 * The pixel LCD (40.9 x 33.2 mm) is drawn in ipod-lcd.js.
 */

const MENU_LABELS = {
  zh: ['音乐', '项目', '笔记', '关于', '设置'],
  en: ['Music', 'Projects', 'Notes', 'About', 'Settings'],
};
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

const WHEEL_TILT = 0.014; // rad

/**
 * The wheel gives way a little under the finger.
 * @param {import('three').Object3D | undefined} wheel
 * @param {() => void} requestRender
 */
function createWheelTilt(wheel, requestRender) {
  const rest = wheel?.quaternion.clone();
  const to = new Vector2();
  const at = new Vector2();
  const axis = new Vector3();
  const turn = new Quaternion();
  let frame = 0;
  function step() {
    at.lerp(to, 0.3);
    const done = at.distanceTo(to) < 1e-4;
    if (done) at.copy(to);
    const angle = at.length();
    wheel.quaternion.copy(rest);
    if (angle > 0) wheel.quaternion.multiply(turn.setFromAxisAngle(axis.set(-at.y, at.x, 0).divideScalar(angle), angle));
    requestRender();
    frame = done ? 0 : requestAnimationFrame(step);
  }
  return {
    /** @param {number | null} angle Where the finger is, null = lifted */
    set(angle) {
      if (!wheel) return;
      if (angle === null) to.set(0, 0);
      else to.set(Math.cos(angle), Math.sin(angle)).multiplyScalar(WHEEL_TILT);
      if (!frame) frame = requestAnimationFrame(step);
    },
    dispose() { cancelAnimationFrame(frame); },
  };
}

/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'ipod',
  model: 'models/ipod.glb',
  enterTarget: 'screen',
  cameraPhase: [0, 1],
  setup(root, ctx) {
    const { camera, bus, config, settings, requestRender } = ctx;
    const glass = root.getObjectByName('front_glass');
    if (glass?.isMesh) makeAcrylic(glass);
    for (const name of ['wheel', 'btn_select', 'btn_menu', 'btn_prev', 'btn_next', 'btn_play']) {
      const part = root.getObjectByName(name);
      if (part?.isMesh) makeGlossy(part);
    }
    const baseOpacity = glass?.material?.opacity ?? 1;

    const wheelCenter = root.getObjectByName('wheel_center');
    const radiusInner = Number(wheelCenter?.userData?.radiusInner) || 0.0077;
    const radiusOuter = Number(wheelCenter?.userData?.radiusOuter) || 0.0206;
    const tilt = createWheelTilt(root.getObjectByName('wheel'), requestRender);
    const stepsPerRev = Number(config?.wheelStepsPerRev) || 24;
    const stepRad = (Math.PI * 2) / stepsPerRev;

    const colors = () => (settings.get('backlight') ? LCD.on : LCD.off);
    const lcd = createLcd(() => redraw(), colors);
    const screen = createDeviceScreen(root.getObjectByName('screen'), {
      w: LCD_W, h: LCD_H, bg: () => colors().bg, scale: 8, draw: lcd.draw,
    });

    const state = {
      selected: 0,
      playing: false,
      subTitle: null,
      lang: detectDocLang(),
    };

    function redraw() {
      lcd.render({ ...state, items: MENU_LABELS[state.lang] || MENU_LABELS.en });
      screen.redraw();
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
      tilt.set(hit.angle);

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
      tilt.set(null);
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
      tilt.set(hit.angle);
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

    const offSettings = bus.on('settings:change', ({ key }) => { if (key === 'backlight') redraw(); });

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
      screen,
      setEnter(p) {
        enterP = p;
        if (glass?.material) {
          const fade = Math.max(0, Math.min(1, (p - 0.6) / 0.3));
          glass.material.opacity = baseOpacity * (1 - fade);
          glass.visible = glass.material.opacity > 0.005;
        }
        requestRender();
      },
      onPointer,
      dispose() {
        endWheelDrag();
        tilt.dispose();
        sceneEl?.removeEventListener('touchstart', keepTouch);
        offLang();
        offSettings();
        offBtn();
        screen.dispose();
      },
    };
  },
};
