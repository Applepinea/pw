import {
  Matrix4, Plane, Quaternion, Raycaster, Vector2, Vector3,
} from 'three';

/**
 * The iPod's wheel: a finger or mouse going round on it, inside [radiusInner, radiusOuter] of `wheel_center`.
 */
const TILT = 0.014; // rad

/** Normalize an angle difference into (-PI, PI]. @param {number} a */
function wrapAngle(a) {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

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
      else to.set(Math.cos(angle), Math.sin(angle)).multiplyScalar(TILT);
      if (!frame) frame = requestAnimationFrame(step);
    },
    dispose() { cancelAnimationFrame(frame); },
  };
}

/**
 * @param {{
 *   root: import('three').Object3D, camera: import('three').Camera, requestRender: () => void, stepsPerRev: number,
 *   onStep: (dir: number) => void, one click, 1 = clockwise
 *   onSpin: (rad: number) => void, every movement, clockwise positive
 * }} opts
 */
export function createWheel({ root, camera, requestRender, stepsPerRev, onStep, onSpin }) {
  const center = root.getObjectByName('wheel_center');
  const radiusInner = Number(center?.userData?.radiusInner) || 0.0077;
  const radiusOuter = Number(center?.userData?.radiusOuter) || 0.0206;
  const stepRad = (Math.PI * 2) / stepsPerRev;
  const tilt = createWheelTilt(root.getObjectByName('wheel'), requestRender);
  const sceneEl = document.getElementById('scene');

  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const worldPos = new Vector3();
  const worldQuat = new Quaternion();
  const normal = new Vector3();
  const invMatrix = new Matrix4();
  const hit = new Vector3();
  const plane = new Plane();

  /** @type {{ pointerId: number, lastAngle: number, accum: number } | null} */
  let drag = null;

  /** Where a pointer is on the wheel, in the wheel's own plane. */
  function project(e) {
    if (!center || !sceneEl) return null;
    const rect = sceneEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    center.updateWorldMatrix(true, false);
    center.getWorldPosition(worldPos);
    center.getWorldQuaternion(worldQuat);
    plane.setFromNormalAndCoplanarPoint(normal.set(0, 0, 1).applyQuaternion(worldQuat).normalize(), worldPos);
    if (!raycaster.ray.intersectPlane(plane, hit)) return null;
    hit.applyMatrix4(invMatrix.copy(center.matrixWorld).invert());
    return { r: Math.hypot(hit.x, hit.y), angle: Math.atan2(hit.y, hit.x) };
  }

  function onMove(e) {
    if (e.pointerId !== drag?.pointerId) return;
    const at = project(e);
    if (!at) return;
    const delta = wrapAngle(at.angle - drag.lastAngle);
    drag.lastAngle = at.angle;
    drag.accum += delta;
    tilt.set(at.angle);
    onSpin(-delta);
    while (Math.abs(drag.accum) >= stepRad) {
      const dir = drag.accum < 0 ? 1 : -1; // clockwise is a negative angle
      drag.accum += dir * stepRad;
      onStep(dir);
    }
  }

  function end(e) {
    if (!drag || (e && e.pointerId !== drag.pointerId)) return;
    if (sceneEl) delete sceneEl.dataset.wheelActive;
    drag = null;
    tilt.set(null);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
  }

  // On touch screens the browser would take over a vertical move as a scroll and cancel the drag.
  // pointerdown comes before touchstart, so drag is already set here.
  const keepTouch = (e) => { if (drag && e.cancelable) e.preventDefault(); };
  sceneEl?.addEventListener('touchstart', keepTouch, { passive: false });

  return {
    /** @param {PointerEvent} e pointerdown */
    start(e) {
      if (drag) return;
      const at = project(e);
      if (!at || at.r < radiusInner || at.r > radiusOuter) return;
      if (sceneEl) sceneEl.dataset.wheelActive = '1';
      drag = { pointerId: e.pointerId, lastAngle: at.angle, accum: 0 };
      tilt.set(at.angle);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },
    dispose() {
      end();
      tilt.dispose();
      sceneEl?.removeEventListener('touchstart', keepTouch);
    },
  };
}
