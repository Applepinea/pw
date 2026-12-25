/**
 * Global site configuration. All tunable numbers live here.
 * @typedef {Object} DeviceConfig
 * @property {string} model Relative GLB path (no leading slash)
 * @property {boolean} [usePlaceholder] Override global placeholder flag
 * @property {{ rx: number, ry: number, rz: number }} pose Home showcase tilt (radians)
 * @property {{ title: string, author: string, license: string, url: string, noteKey?: string }} credit
 */

export const config = {
  order: ['ipod', 'ndsl', 'f1', 'hasselblad'],
  defaultDevice: 'ipod',
  enterScrollVh: 250,
  transitionStart: 0.92,
  wheelStepsPerRev: 24,
  prefetchNeighbors: true,
  // P1 uses placeholder box devices; flip to false when wiring real GLBs
  usePlaceholder: true,
  coverScale: 1.02,
  pressDurationMs: 80,
  swipeThresholdPx: 48,
  wheelThresholdPx: 60,
  switchLockProgress: 0.02,
  maxDpr: { high: 2, low: 1.5 },
  bg: {
    light: 0xf2f2f0,
    dark: 0x121214,
  },
  /** @type {Record<string, DeviceConfig>} */
  devices: {
    ipod: {
      model: 'models/ipod.glb',
      pose: { rx: -0.06, ry: 0.24, rz: 0 },
      credit: {
        title: 'iPod Classic',
        author: '未知',
        license: 'MIT',
        url: '',
      },
    },
    ndsl: {
      model: 'models/ndsl.glb',
      pose: { rx: 0.38, ry: -0.22, rz: 0 },
      credit: {
        title: 'Nintendo DS Lite - Pokemon White 2',
        author: 'Christopher Turner',
        license: 'CC BY 4.0',
        url: 'https://sketchfab.com/3d-models/nintendo-ds-lite-pokemon-white-2-5f886c3f522c486cb4566dd0ffefb930',
        noteKey: 'credits.ndslNote',
      },
    },
    f1: {
      model: 'models/f1.glb',
      pose: { rx: -0.08, ry: 0.16, rz: 0 },
      credit: {
        title: 'McLaren Formula 1 Steering Wheel',
        author: 'dhimasdc9',
        license: 'CC BY 4.0',
        url: 'https://sketchfab.com/3d-models/mclaren-formula-1-steering-wheel-4dc0ce4effbe43d0a027aa072b437818',
        noteKey: 'credits.f1Note',
      },
    },
    hasselblad: {
      model: 'models/hasselblad.glb',
      pose: { rx: 0.12, ry: -0.36, rz: 0 },
      credit: {
        title: 'Hasselblad 500C/M (highpoly)',
        author: 'DavidKlein',
        license: 'CC BY-NC 4.0',
        url: 'https://sketchfab.com/3d-models/hasselblad-500cm-highpoly-0df63dfc1f594be9aa2b91f91f509ed1',
        noteKey: 'credits.hasselbladNote',
      },
    },
  },
};
