import { Vector3 } from 'three';

/**
 * Turns finger movement into the angle of the part under it. A knob seen from the front follows the finger around
 * its centre; a ring or wheel seen from the side rolls with it.
 */
const MIN_PX_PER_RAD = 14; // tiny wheels would spin wildly
const RIGHT_ON_TOP = 8; // px from the centre, where there is no telling which way it would turn

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * @param {{
 *   obj: import('three').Object3D, axis: Vector3 (the part's own axes), point: Vector3 (where it was hit, own axes),
 *   x: number, y: number, camera: import('three').Camera, rect: DOMRect, travel?: number, reach?: number,
 * }} opts
 */
export function createGrab({ obj, axis, point, x, y, camera, rect, travel, reach }) {
  const px = (v) => {
    const p = v.project(camera);
    return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height];
  };
  const center = obj.getWorldPosition(new Vector3());
  const world = axis.clone().transformDirection(obj.matrixWorld);
  const facing = world.dot(camera.position.clone().sub(center).normalize());
  let [lx, ly] = [x, y];

  if (Math.abs(facing) > 0.6 && !travel) {
    const [cx, cy] = px(center);
    /** @type {number | null} */
    let last = Math.atan2(y - cy, x - cx);
    return {
      /** Is this movement along the way the part turns? Otherwise it is a swipe or a scroll. */
      along(dx, dy) {
        const [rx, ry] = [x - cx, y - cy];
        const r = Math.hypot(rx, ry);
        return r < RIGHT_ON_TOP || Math.abs(dy * rx - dx * ry) > 0.5 * r * Math.hypot(dx, dy);
      },
      turn(nx, ny) {
        // Across the centre the direction flips: hold still there and take a new grip on the other side.
        if (Math.hypot(nx - cx, ny - cy) < RIGHT_ON_TOP) {
          last = null;
          return 0;
        }
        const a = Math.atan2(ny - cy, nx - cx);
        const d = last === null ? 0 : wrap(a - last);
        last = a;
        return facing > 0 ? -d : d; // the window's y axis points down
      },
    };
  }

  const at = obj.localToWorld(point.clone());
  const [ax, ay] = px(at.clone());
  const ahead = (angle) => {
    const [bx, by] = px(at.clone().sub(center).applyAxisAngle(world, angle).add(center));
    return [bx - ax, by - ay];
  };
  let [bx, by] = ahead(0.05);
  // A lever that starts out straight towards the viewer: go by where it will be further on.
  const [fx, fy] = travel ? ahead(0.8) : [0, 0];
  if (travel && Math.hypot(bx, by) / 0.05 < Math.hypot(fx, fy) / 0.8) [bx, by] = [fx, fy];
  const len = Math.hypot(bx, by) || 1e-6;
  const [ux, uy] = [bx / len, by / len];
  const perRad = travel ? travel / reach : Math.max(len / 0.05, MIN_PX_PER_RAD);
  return {
    along: (dx, dy) => Math.abs(dx * ux + dy * uy) > 0.5 * Math.hypot(dx, dy),
    turn(nx, ny) {
      const d = ((nx - lx) * ux + (ny - ly) * uy) / perRad;
      [lx, ly] = [nx, ny];
      return d;
    },
  };
}
