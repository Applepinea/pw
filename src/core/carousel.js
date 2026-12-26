import * as THREE from 'three';

/**
 * Slides between devices. Both are rendered in the same frame, each from its own home camera, and shifted across
 * the window; they also turn a little on the way. Follows the finger while dragging.
 * Positions are in window widths: 0 = in the middle, 1 = just outside on the right.
 */

const DURATION = 0.55; // seconds for a full width
const TURN = 0.55; // radians a device has turned by the time it leaves
const RESIST = 0.22; // share of the drag that shows when the neighbour is not loaded yet

/**
 * @param {{
 *   rendererCtx: ReturnType<typeof import('./renderer.js').createRenderer>,
 *   app: any,
 *   homeOf: (entry: any) => { position: THREE.Vector3, quaternion: THREE.Quaternion, target: THREE.Vector3 },
 *   canSwitch: () => boolean,
 *   isStill: () => boolean,
 *   onSettled: () => void, one device in the middle again
 * }} opts
 */
export function createCarousel({ rendererCtx, app, homeOf, canSwitch, isStill, onSettled }) {
  const { renderer, scene, camera, addTicker, requestRender, canvas } = rendererCtx;
  /** Position of the current device. */
  let offset = 0;
  /** @type {{ entry: any, home: any, side: number } | null} The other device; side: where it sits next to the current one */
  let other = null;
  let dragging = false;
  let held = 0; // where the devices were when the finger caught them, during a nudge
  let nudging = false;
  let stopTicker = null;
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3();
  const saved = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() };

  function pass(entry, pose, at) {
    if (Math.abs(at) >= 1.02) return;
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    // Orbit around the device, about the camera's own up axis: works for the top view as well.
    up.set(0, 1, 0).applyQuaternion(pose.quaternion);
    turn.setFromAxisAngle(up, -at * TURN);
    camera.position.copy(pose.position).sub(pose.target).applyQuaternion(turn).add(pose.target);
    camera.quaternion.copy(pose.quaternion).premultiply(turn);
    camera.setViewOffset(w, h, -at * w, 0, w, h);
    camera.updateMatrixWorld(true);
    app.stage(entry, 1 - Math.abs(at));
    renderer.render(scene, camera);
  }

  /** Replaces the plain render while two devices are on the way. */
  function render() {
    const main = app.getCurrent();
    if (!main) return;
    saved.position.copy(camera.position);
    saved.quaternion.copy(camera.quaternion);
    const background = scene.background;
    const home = homeOf(main);
    pass(main, home, offset);
    renderer.autoClear = false;
    scene.background = null;
    renderer.clearDepth();
    if (other) pass(other.entry, other.home, offset + other.side);
    renderer.autoClear = true;
    scene.background = background;
    app.stage(main, 1);
    camera.clearViewOffset();
    camera.position.copy(saved.position);
    camera.quaternion.copy(saved.quaternion);
    camera.updateMatrixWorld(true);
  }

  function finish() {
    stopTicker?.();
    stopTicker = null;
    offset = 0;
    other = null;
    dragging = false;
    nudging = false;
    delete canvas.dataset.sliding;
    rendererCtx.setRenderOverride(null);
    onSettled();
    app.tidy();
    requestRender();
  }

  function begin() {
    canvas.dataset.sliding = '1';
    rendererCtx.setRenderOverride(render);
  }

  function settle() {
    stopTicker?.();
    nudging = false;
    const from = offset;
    const time = Math.max(0.18, DURATION * Math.sqrt(Math.abs(from)));
    let t = 0;
    stopTicker = addTicker((dt) => {
      t = Math.min(1, t + dt / time);
      offset = from * (1 - t) ** 3;
      if (t < 1) return true;
      finish();
      return false;
    });
  }

  /** @param {number} px Finger movement since the drag started */
  function drag(px) {
    if (isStill() || !app.getCurrent()) return;
    if (!dragging) {
      held = nudging ? offset : 0;
      if (nudging) {
        stopTicker?.();
        stopTicker = null;
        nudging = false;
      } else if (stopTicker) finish();
      dragging = true;
      begin();
    }
    const share = Math.max(-1, Math.min(1, held + px / (canvas.clientWidth || 1)));
    const side = share < 0 ? 1 : -1;
    if (other?.side !== side) {
      const entry = app.getNeighbor(side);
      other = entry ? { entry, home: homeOf(entry), side } : null;
    }
    offset = other ? share : share * RESIST;
    requestRender();
  }

  /**
   * Lets the next device peek in from the right and go back, to show that there is one.
   * @param {number} reach Share of the window width
   */
  function nudge(reach) {
    const entry = app.getNeighbor(1);
    if (!entry || stopTicker || dragging || isStill() || !canSwitch()) return;
    other = { entry, home: homeOf(entry), side: 1 };
    nudging = true;
    begin();
    const ease = (v) => { const x = Math.max(0, Math.min(1, v)); return x * x * (3 - 2 * x); };
    let t = 0;
    stopTicker = addTicker((dt) => {
      t += dt;
      offset = -reach * ease(t / 0.6) * (1 - ease((t - 0.75) / 0.75));
      if (t < 1.5) return true;
      finish();
      return false;
    });
  }

  /** @param {number} dir 1 = next, -1 = previous, 0 = stay */
  function release(dir) {
    dragging = false;
    if (dir && canSwitch()) (dir > 0 ? app.next() : app.prev());
    // Not loaded yet (or staying): spring back; the slide starts when the device is ready.
    if (canvas.dataset.sliding && !stopTicker) settle();
  }

  /**
   * The app has just switched. Starts from wherever the finger left the two devices.
   * @param {any} from Previous entry
   * @param {number} dir 1 = the new device comes in from the right
   */
  function switched(from, dir) {
    if (!from || isStill()) {
      finish();
      return;
    }
    // `offset` was the old device's position; the new one is one width further on that side.
    stopTicker?.();
    stopTicker = null;
    dragging = false;
    other = { entry: from, home: homeOf(from), side: -dir };
    offset = Math.max(-1, Math.min(1, offset + dir));
    begin();
    settle();
  }

  return { drag, release, switched, finish, nudge, get active() { return Boolean(canvas.dataset.sliding); } };
}
