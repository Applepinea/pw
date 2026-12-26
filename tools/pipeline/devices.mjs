// Per-device facts used by build.mjs and check-model.mjs. Sizes in metres (x, y, z), null = not checked.
import { existsSync } from 'node:fs';

export const ROOT = new URL('../../', import.meta.url);

export const BLENDER = [
  process.env.BLENDER,
  'C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe',
  'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
].find((p) => p && existsSync(p)) ?? 'blender';

export const KTX = [
  process.env.KTX,
  'C:/Program Files/KTX-Software/bin/ktx.exe',
].find((p) => p && existsSync(p)) ?? 'ktx';

const btns = (s) => s.split(' ').map((n) => `btn_${n}`);

export const devices = {
  ipod: {
    source: 'assets-src/ipod_classic_apple_studio/iPod.gltf',
    maxTris: 18_000, maxBytes: 1.2e6, size: [0.061, 0.102, 0.021],
    optimize: ['--color-codec', 'uastc'],
    required: ['screen', 'wheel', 'wheel_center', ...btns('menu prev next play select')],
    screens: { screen: { normal: [0, 0, 1], up: [0, 1, 0] } },
  },
  ndsl: {
    source: 'assets-src/nds_lite_ice_blue_studio/scene.gltf',
    maxTris: 15_000, maxBytes: 1.6e6, size: [0.133, 0.022, 0.074],
    optimize: ['--color-codec', 'uastc', '--data-codec', 'uastc'],
    required: ['base', 'lid_pivot', 'lid', 'lid_glass', 'screen_top', 'screen_bottom',
      ...btns('a b x y dpad start select l r')],
    under: { lid: 'lid_pivot', lid_glass: 'lid_pivot', screen_top: 'lid_pivot' },
    // Closed: the top screen faces down and its picture's top points away from the hinge (+Z).
    screens: {
      screen_bottom: { normal: [0, 1, 0], up: [0, 0, -1] },
      screen_top: { normal: [0, -1, 0], up: [0, 0, 1] },
    },
  },
  f1: {
    source: 'assets-src/mclaren_f1_wheel_studio/scene.gltf',
    maxTris: 50_000, maxBytes: 2.5e6, size: [0.280, null, null],
    required: ['screen', 'screen_glass', 'btn_l1', 'btn_r1', 'knob_1', 'knob_2', 'knob_3', 'toggle_l', 'toggle_r',
      'paddle_l', 'paddle_r', 'paddle_top_l', 'paddle_top_r', 'clutch_l', 'clutch_r',
      ...['l1', 'l2', 'l3', 'r1', 'r2', 'r3'].map((n) => `roller_${n}`)],
    screens: { screen: { normal: [0, 0, 1], up: [0, 1, 0] } },
  },
  hasselblad: {
    source: 'assets-src/hasselblad_500cm_studio/scene.gltf',
    maxTris: 40_000, maxBytes: 2.5e6, size: [null, null, null],
    optimize: ['--main', '^Lens_baseColor', '--normal-codec', 'etc1s'],
    required: ['screen', 'hood_lid_pivot', 'hood_link_pivot', 'hood_back_slide', 'btn_shutter', 'btn_mirror', 'btn_link', 'crank', 'crank_film', 'ring_shutter',
      'ring_aperture', 'knob_focus', 'lever_time'],
    // The photographer stands behind the camera (-Z) looking down: the picture's top points at the lens (+Z).
    screens: { screen: { normal: [0, 1, 0], up: [0, 0, 1] } },
  },
};
