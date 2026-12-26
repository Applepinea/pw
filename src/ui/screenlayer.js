import { Vector3 } from 'three';

/**
 * The one continuous shot from the device into the page. The interface on the 3D screen grows with the camera until
 * it fits the window and stays there, while the bezel moves on out of view. Once the screen fills the window, this
 * layer repaints the same picture at full resolution on top. Its canvas is sticky inside #spacer, so past p = 1 it
 * simply scrolls away with the page, and the content below has the same background.
 */

const TAKE_OVER = [0.93, 0.98]; // progress; the camera has all but arrived by then, so both pictures coincide
const SOFT = 0.66; // size of the interface (1 = fits the window) from which its growth eases out
const MAX_DPR = 3;

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v, a, b) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Follows x at first, then settles towards 1 without a kink. */
const settle = (x) => (x < SOFT ? x : SOFT + (1 - SOFT) * (1 - Math.exp(-(x - SOFT) / (1 - SOFT))));

/**
 * @param {{ parent: HTMLElement, camera: import('three').PerspectiveCamera,
 *   getViewport: () => { width: number, height: number, safeHeight: number } }} opts
 */
export function createScreenLayer({ parent, camera, getViewport }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'screen-layer';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.hidden = true;
  parent.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const v = new Vector3();
  let alpha = 0;
  let painted = ''; // what is on the canvas now
  let faded = false; // shown without a camera move

  function fitCanvas(vp) {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const [pw, ph] = [Math.round(vp.width * dpr), Math.round(vp.height * dpr)];
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      painted = '';
    }
    return dpr;
  }

  function hide() {
    alpha = 0;
    canvas.hidden = true;
  }

  /** Screen corner in window pixels. */
  function corner(mesh, x, y, z, vp) {
    v.set(x, y, z).applyMatrix4(mesh.matrixWorld).project(camera);
    return [((v.x + 1) / 2) * vp.width, ((1 - v.y) / 2) * vp.height];
  }

  /** Where the screen is in the window, and how large its interface has to be drawn on it. */
  function locate(screen, still) {
    const vp = getViewport();
    let tl; let tr; let bl;
    if (still) {
      const k = Math.max(vp.width / screen.w, vp.height / screen.h) * 1.02;
      tl = [(vp.width - screen.w * k) / 2, (vp.height - screen.h * k) / 2];
      tr = [vp.width - tl[0], tl[1]];
      bl = [tl[0], vp.height - tl[1]];
    } else {
      const { geometry } = screen.mesh;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      const z = (min.z + max.z) / 2;
      tl = corner(screen.mesh, min.x, max.y, z, vp);
      tr = corner(screen.mesh, max.x, max.y, z, vp);
      bl = corner(screen.mesh, min.x, min.y, z, vp);
    }
    const ax = [tr[0] - tl[0], tr[1] - tl[1]];
    const ay = [bl[0] - tl[0], bl[1] - tl[1]];
    const k = Math.hypot(...ax) / screen.w;
    const x = k / Math.min((vp.width * 0.94) / screen.w, (vp.safeHeight * 0.8) / screen.h);
    return { vp, tl, ax, ay, k, fit: settle(x) / x };
  }

  function paint(g, screen, { tl, ax, ay, k, fit }, dpr) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.save();
    g.setTransform((ax[0] / screen.w) * dpr, (ax[1] / screen.w) * dpr, (ay[0] / screen.h) * dpr, (ay[1] / screen.h) * dpr, tl[0] * dpr, tl[1] * dpr);
    g.beginPath();
    g.rect(0, 0, screen.w, screen.h);
    g.clip();
    screen.paint(g, { unitPx: k * dpr, fit, open: 1 });
    g.restore();
  }

  /**
   * Before the 3D frame: size the interface on the device's screen for this camera position.
   * @param {ReturnType<typeof import('../devices/screen.js').createDeviceScreen> | undefined} screen
   */
  function pose(screen, p, still) {
    if (screen?.mesh?.geometry) screen.setFit(p > 0 && !still ? locate(screen, false).fit : 1);
  }

  /**
   * After the 3D frame, so both always show the same moment.
   * @param {ReturnType<typeof import('../devices/screen.js').createDeviceScreen> | undefined} screen
   * @param {number} p
   * @param {boolean} still Reduced motion: no camera move, just a fade
   */
  function update(screen, p, still) {
    faded = still;
    alpha = ctx && screen?.mesh?.geometry ? smooth(p, ...(still ? [0.8, 0.98] : TAKE_OVER)) : 0;
    if (alpha <= 0) return hide();
    const place = locate(screen, still);
    const dpr = fitCanvas(place.vp);
    canvas.hidden = false;
    canvas.style.opacity = String(alpha);
    // The whole window at full resolution: only when it would look different.
    const { tl, ax, ay, fit } = place;
    const now = [screen.mesh.id, screen.version, screen.bg, dpr, fit, ...tl, ...ax, ...ay].join();
    if (now !== painted) paint(ctx, screen, place, dpr);
    painted = now;
    return undefined;
  }

  /**
   * Draw a screen once out of sight: the browser then has the letters and drawing programs ready.
   * On a canvas of its own, because reading back makes browsers move a canvas off the graphics chip.
   */
  function rehearse(screen) {
    if (!screen?.mesh?.geometry) return;
    const spare = document.createElement('canvas');
    const dpr = fitCanvas(getViewport());
    spare.width = canvas.width;
    spare.height = canvas.height;
    const g = spare.getContext('2d');
    if (g) {
      paint(g, screen, locate(screen, true), dpr);
      g.getImageData(0, 0, 1, 1); // waits until it is really drawn
    }
    spare.width = 0;
  }

  /** Whether the layer hides the 3D picture completely, which then need not be drawn. */
  const covers = (p, still) => alpha >= 1 && p >= (still ? 0.98 : TAKE_OVER[1]);

  /** Reserve the canvas ahead of time, so the first push-in does not have to. */
  function prepare() {
    if (!ctx) return;
    fitCanvas(getViewport());
    ctx.fillRect(0, 0, 1, 1); // the browser reserves the memory on the first drawing
    ctx.clearRect(0, 0, 1, 1);
    painted = '';
  }

  /** Where the finished picture lies in the window: a point (x, y) of the interface is at left + x * k, top + y * k.
   * @param {boolean} [exact] As painted now, to a fraction of a pixel (heights with ky). Only while it is there and the window keeps its size */
  function place(screen, exact = false) {
    const { vp, tl, ax, ay, k, fit } = locate(screen, !exact || alpha < 1 || faded);
    const [size, ky] = [k * fit, (Math.hypot(...ay) / screen.h) * fit];
    return { left: tl[0] + ax[0] / 2 - (screen.w * size) / 2, top: tl[1] + ay[1] / 2 - (screen.h * ky) / 2, k: size, ky, w: screen.w, h: screen.h, safeHeight: vp.safeHeight };
  }

  return { pose, prepare, rehearse, covers, update, place, get alpha() { return alpha; } };
}
