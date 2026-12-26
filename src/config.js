/**
 * Camera direction in radians. yaw 0 / pitch 0 = straight at the front, pitch PI/2 = straight down.
 * `to.zoom` tightens the framing, since an opened device has a larger bounding box.
 * The camera eases to `to` while p goes from 0 to `until`; the push-in (cameraPhase) may overlap it.
 * `steady` frames only the first and last pose and blends between them, instead of following the moving parts.
 * @typedef {{ yaw?: number, pitch?: number, until?: number, steady?: boolean, to?: { yaw?: number, pitch?: number, zoom?: number } }} View
 */

/**
 * Global site configuration. All tunable numbers live here.
 * @typedef {Object} DeviceConfig
 * @property {string} model Relative GLB path (no leading slash)
 * @property {boolean} [usePlaceholder] Override global placeholder flag
 * @property {{ rx: number, ry: number, rz: number }} pose Home showcase tilt (radians)
 * @property {number} [envIntensity] Environment light strength for this device (default 1)
 * @property {View} view Camera direction on the home page and, with `to`, the move that goes with the opening
 * @property {number} [holdVh] How long the screen stays in place once it fills the window, in window heights / 100 (core/scroll.js)
 * @property {{ title: string, author: string, license: string, url: string }} credit
 */

export const config = {
  order: ['ipod', 'ndsl', 'f1', 'hasselblad'],
  defaultDevice: 'ipod',
  enterScrollVh: 250,
  wheelStepsPerRev: 24,
  startLimitMs: 15000, // the loading screen waits for all devices, but not longer than this once the first one is there
  prefetchNeighbors: true,
  keepAll: true, // load and warm up every device in the background and keep it; weak devices only keep the neighbours
  // Real GLBs; set true to fall back to the placeholder boxes
  usePlaceholder: false,
  coverScale: 1.02,
  portraitZoom: 1.2, // devices on the home page are this much larger on upright phones
  pressDurationMs: 80,
  swipeThresholdPx: 48,
  wheelThresholdPx: 60,
  switchLockProgress: 0.02,
  antialias: true,
  maxDpr: { high: 3, low: 2 },
  maxPixels: { high: 8e6, low: 2e6 }, // keeps 4K screens and slow phones affordable
  bg: {
    light: 0xf2f2f0,
    dark: 0x121214,
  },
  /** @type {Record<string, DeviceConfig>} */
  devices: {
    ipod: {
      model: 'models/ipod.glb',
      pose: { rx: 0, ry: 0, rz: 0 },
      view: { pitch: 0 }, // square on, so that the clear rim is equally wide all round
      envIntensity: 0.65, // dimmer, so the white body stands out from the light background
      credit: {
        title: 'iPod (Scroll Wheel)',
        author: 'Antonio Gomez',
        license: 'CC BY-NC 4.0',
        url: 'https://sketchfab.com/3d-models/none-95c2cdb3812149c88daf1dc8431d1e05',
      },
    },
    ndsl: {
      model: 'models/ndsl.glb',
      holdVh: 60, // time for the menu to leave before the camera does
      // Home: square on to the closed lid. The camera swings down as the lid opens and stops square on to the upper
      // screen: to.pitch = lid open angle (140 degrees) - 90. From there it only moves in.
      pose: { rx: 0, ry: 0, rz: 0 },
      view: { pitch: 1.5, until: 0.55, steady: true, to: { pitch: 0.873, zoom: 1.3 } },
      credit: {
        title: 'Nintendo DS Lite - Pokemon White 2',
        author: 'Christopher Turner',
        license: 'CC BY 4.0',
        url: 'https://sketchfab.com/3d-models/nintendo-ds-lite-pokemon-white-2-5f886c3f522c486cb4566dd0ffefb930',
      },
    },
    f1: {
      model: 'models/f1.glb',
      holdVh: 130, // the change up from the display to the start screen (content/f1/upshift.js)
      pose: { rx: 0, ry: 0, rz: 0 },
      view: { pitch: 0.05 },
      credit: {
        title: 'McLaren Formula 1 Steering Wheel',
        author: 'dhimasdc9',
        license: 'CC BY 4.0',
        url: 'https://sketchfab.com/3d-models/mclaren-formula-1-steering-wheel-4dc0ce4effbe43d0a027aa072b437818',
      },
    },
    hasselblad: {
      model: 'models/hasselblad.glb',
      // Home: side view, lens to the right. The camera swings up behind the body, where the photographer looks down.
      pose: { rx: 0, ry: Math.PI / 2, rz: 0 },
      view: { pitch: 0.05, until: 0.6, to: { yaw: -Math.PI / 2, pitch: 1.2, zoom: 1.75 } },
      credit: {
        title: 'Hasselblad 500C/M (highpoly)',
        author: 'DavidKlein',
        license: 'CC BY-NC 4.0',
        url: 'https://sketchfab.com/3d-models/hasselblad-500cm-highpoly-0df63dfc1f594be9aa2b91f91f509ed1',
      },
    },
  },
};
