import { createLcd, LCD, LCD_H, LCD_W } from './ipod-lcd.js';
import { makeAcrylic, makeGlossy } from './ipod-materials.js';
import { createOs } from './ipod-os.js';
import { createWheel } from './ipod-wheel.js';
import { createDeviceScreen } from './screen.js';

/**
 * iPod Classic (1st gen) device module: wheel and buttons operate the menu (ipod-os.js), which is drawn on the pixel
 * LCD (40.9 x 33.2 mm, ipod-lcd.js). The page in content/ipod/ operates the same menu by touch, through `os`.
 */
const COVERED = 0.98; // TAKE_OVER in ui/screenlayer.js: from here on the 3D screen cannot be seen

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

    let enterP = 0;
    let onPage = false;
    let stale = false;
    /** @type {(() => void) | null} */
    let watcher = null;

    const os = createOs({ settings, bus, changed: redraw });
    const colors = () => (settings.get('backlight') ? LCD.on : LCD.off);
    const lcd = createLcd({ os, colors, onFont: redraw });
    const screen = createDeviceScreen(root.getObjectByName('screen'), {
      w: LCD_W,
      h: LCD_H,
      bg: () => colors().bg,
      scale: 8,
      drawBg: (_, open) => { onPage = open === 1; }, // comes before draw and tells which picture is wanted
      draw: (g, unitPx) => lcd.draw(g, unitPx, onPage),
    });

    function redraw() {
      lcd.clear();
      stale = enterP >= COVERED; // a game on the page need not reach the 3D screen in every frame
      if (stale) screen.changed();
      else screen.redraw();
      requestRender();
      watcher?.();
    }

    const wheel = createWheel({
      root, camera, requestRender,
      stepsPerRev: config.wheelStepsPerRev,
      onSpin: os.spin,
      onStep(dir) {
        bus.emit('wheel:step', { dir });
        os.turn(dir);
      },
    });

    const button = (down) => ({ device, name }) => {
      if (device !== 'ipod') return;
      if (down && (name === 'btn_next' || name === 'btn_prev')) bus.emit('wheel:step', { dir: name === 'btn_next' ? 1 : -1 });
      os.press(name.slice(4), down);
    };
    const off = [
      bus.on('settings:change', redraw),
      bus.on('button:down', button(true)),
      bus.on('button:up', button(false)),
    ];

    redraw();

    return {
      screen,
      os,
      /** Called after every change of what is shown. One listener: the page. */
      watch(fn) { watcher = fn; },
      setEnter(p) {
        enterP = p;
        if (stale && p < COVERED) {
          stale = false;
          screen.redraw();
        }
        if (glass?.material) {
          const fade = Math.max(0, Math.min(1, (p - 0.6) / 0.3));
          glass.material.opacity = baseOpacity * (1 - fade);
          glass.visible = glass.material.opacity > 0.005;
        }
        requestRender();
      },
      onPointer(e) {
        // Once the push-in has started the wheel fills the view; leave the gesture to scrolling.
        if (e.type === 'pointerdown' && enterP <= config.switchLockProgress) wheel.start(e);
      },
      dispose() {
        os.app?.close();
        wheel.dispose();
        for (const stop of off) stop();
        screen.dispose();
      },
    };
  },
};
