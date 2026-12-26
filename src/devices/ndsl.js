import { Raycaster, Vector2 } from 'three';
import { isReducedMotion } from '../core/quality.js';
import { createDeviceScreen } from './screen.js';
import { BOTTOM, TITLE_MS, TOP, drawBottom, drawTop, forget, titleParts, under } from './ndsl-screens.js';
import { CATEGORIES, FACES, NAMES, STYLE, usePalette } from './ndsl-style.js';

/** @type {number[] | null} Items per category. The list may become long, so it is not part of the first download. */
let counts = null;
const listed = import('../content/ndsl/library.json').then(({ default: list }) => {
  counts = CATEGORIES.map((key) => list[key].length);
}, () => {});
/** The cut-out letters (styles/content.css). Until they are there, and without them, the system's own have to do. */
const lettered = Promise.all(FACES.flatMap((face) => ['zh', 'en'].map((lang) => document.fonts?.load(`20px ${face}`, NAMES[lang].join(''))))).then(forget, () => {});

/**
 * Nintendo DS Lite: the library. The lower screen has the four categories, the upper one the title of the chosen one.
 * Which one is chosen lives here (`library` below), so the device and its page (content/ndsl/) are always in step.
 * Keeps Claude-tuned lid_pivot opening and cameraPhase untouched.
 */

const LCD_SCALE = 4;
const DPAD_TILT = 0.05; // radians, towards the pressed arm
const SLOW_MS = 24; // where frames take longer than this while a title comes in, only every second one is drawn
const MENU = 0.72; // of that time the lower screen needs
const TAP_PX = 8; // a finger that moves further is scrolling or swiping
const OPEN = 0.3; // progress from which the lower screen can be seen and touched
const COVERED = 0.985; // and from which the page lies over the upper one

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
    const { bus, camera, requestRender, settings } = ctx;
    usePalette(settings.get('palette'));
    const pivot = root.getObjectByName('lid_pivot');
    root.traverse((o) => { if (o.material?.clearcoat) softenCoat(o.material); });
    const openAngle = pivot?.userData?.openAngle ?? -2.4435;

    const state = {
      selected: 0,
      before: 0,
      lang: document.documentElement.lang.startsWith('zh') ? 'zh' : 'en',
      badge: 'READY',
      t: 1, // how far the new title has come in
      bare: false,
    };
    /** @type {((index: number, show: boolean) => void) | null} The page, which moves the title's parts as layers of its own */
    let player = null;
    let enterP = 0;
    let stale = false; // the DS's own screens have not been drawn since

    const topScr = createDeviceScreen(root.getObjectByName('screen_top'), { ...TOP, scale: LCD_SCALE, draw: (g) => drawTop(g, state, counts) });
    const touch = root.getObjectByName('screen_bottom');
    const botScr = createDeviceScreen(touch, { ...BOTTOM, scale: LCD_SCALE, draw: (g) => drawBottom(g, state) });

    function redraw() {
      topScr.redraw();
      if (state.t === 1 || state.t < MENU) botScr.redraw();
      requestRender();
    }

    let raf = 0;
    let pause = 0; // between two drawings: each time both pictures go to the graphics chip
    /** @param {boolean} [show] Let the title slam in (again, if nothing changes); otherwise it is simply there */
    function select(index, show = true) {
      const moves = show && !isReducedMotion();
      state.before = state.selected;
      state.selected = index;
      cancelAnimationFrame(raf);
      if (player && enterP >= COVERED) {
        state.t = 1;
        stale = true;
        player(index, moves);
      } else {
        const start = performance.now();
        let [drawn, frames] = [0, 0];
        const frame = (now) => {
          const t = moves ? Math.min(1, (now - start) / TITLE_MS) : 1;
          if (t < 1) raf = requestAnimationFrame(frame);
          else if (frames > 9) pause = (now - start) / frames > SLOW_MS ? SLOW_MS : 0;
          frames += 1;
          if (t < 1 && now - drawn < pause) return;
          drawn = now;
          state.t = t;
          redraw();
        };
        frame(start);
      }
      bus.emit('ndsl:state', { selected: index, badge: state.badge });
    }

    /** @param {number} i Which of the two. The title slams in again, in the new colours. */
    function setPalette(i) {
      const id = String(i + 1);
      if (id === STYLE.id) return;
      usePalette(id);
      forget();
      settings.set('palette', id); // tells the page, too
      topScr.changed();
      select(state.selected);
    }

    /** What the page's layers lie on: the finished title, or only its background. */
    function setBare(bare) {
      state.bare = bare;
      topScr.changed();
      requestRender();
    }

    const dpad = root.getObjectByName('btn_dpad');
    /** Which arm was pressed. point: where it was hit, from the pad's centre (x right, z towards the player). */
    function pressDpad(point) {
      if (!point) return;
      const sideways = Math.abs(point.x) > Math.abs(point.z);
      const dir = Math.sign(sideways ? point.x : point.z) || 1;
      dpad?.rotation.set(sideways ? 0 : dir * DPAD_TILT, 0, sideways ? -dir * DPAD_TILT : 0);
      // The number of a category is column + 2 * row, each 0 or 1.
      const bit = sideways ? 1 : 2;
      select(dir > 0 ? state.selected | bit : state.selected & ~bit);
    }

    const ray = new Raycaster();
    const spot = new Vector2();
    let finger = null;
    /** A tap on the lower screen chooses what is under it, a category or a palette. Everything that is not a button arrives here (core/picker.js). */
    function onPointer(e) {
      if (e.type === 'pointerdown') {
        finger = enterP > OPEN ? e : null;
        return;
      }
      const tap = e.type === 'pointerup' && finger?.pointerId === e.pointerId && Math.hypot(e.clientX - finger.clientX, e.clientY - finger.clientY) < TAP_PX;
      finger = null;
      if (!tap) return;
      const { left, top, width, height } = e.target.getBoundingClientRect();
      ray.setFromCamera(spot.set(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2), camera);
      const uv = ray.intersectObject(touch, false)[0]?.uv;
      if (!uv) return;
      const { palette, index } = under(uv.x, touch.material.map.flipY ? 1 - uv.y : uv.y);
      if (palette === undefined) select(index);
      else setPalette(palette);
    }

    select(0, false);
    // It is there long before the DS is; drawing again later would cost a frame in the middle of a slide.
    if (!counts) listed.then(redraw);
    lettered.then(redraw);

    const offLang = bus.on('lang:change', ({ lang }) => {
      state.lang = lang === 'zh' ? 'zh' : 'en';
      redraw();
    });

    const offBtn = bus.on('button:down', (detail) => {
      if (detail?.device !== 'ndsl') return;
      const { name } = detail;
      if (name === 'btn_dpad') pressDpad(detail.point);
      else if (/_(r|select)$/.test(name)) select((state.selected + 1) % 4);
      else if (/_(l|b)$/.test(name)) select((state.selected + 3) % 4);
      else {
        state.badge = /_(a|start)$/.test(name) ? 'OPEN' : 'READY';
        select(state.selected);
      }
    });

    const offUp = bus.on('button:up', (detail) => {
      if (detail?.device !== 'ndsl' || detail.name !== 'btn_dpad' || !dpad) return;
      dpad.rotation.set(0, 0, 0);
      requestRender();
    });

    return {
      screen: topScr,
      /**
       * For the page: which category is chosen, and choosing another. Changes are announced as `ndsl:state`. A page
       * with a player shows them itself while its screen fills the window (content/ndsl/title.js).
       */
      library: {
        get selected() { return state.selected; },
        select,
        setPalette,
        setBare,
        parts: () => titleParts(document.createElement('canvas').getContext('2d'), { index: state.selected, lang: state.lang, count: counts?.[state.selected] }),
        set player(fn) {
          player = fn;
          if (state.bare) setBare(false);
        },
      },
      onPointer,
      setEnter(p) {
        enterP = p;
        if (stale && p < COVERED) {
          stale = false;
          state.bare = false;
          redraw();
        }
        if (pivot) {
          // Same easing as the camera move (config view), so lid and camera start and stop together.
          const t = Math.max(0, Math.min(1, p / 0.5));
          pivot.rotation.x = openAngle * t * t * (3 - 2 * t);
        }
        requestRender();
      },
      dispose() {
        cancelAnimationFrame(raf);
        offLang();
        offBtn();
        offUp();
        topScr.dispose();
        botScr.dispose();
      },
    };
  },
};
