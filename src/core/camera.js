import * as THREE from 'three';

/**
 * Clamp a number to [0, 1].
 * @param {number} v
 * @returns {number}
 */
function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Remap progress p from [a, b] into clamped [0, 1].
 * @param {number} p
 * @param {[number, number]} range
 * @returns {number}
 */
export function remap(p, [a, b]) {
  if (b === a) return p >= b ? 1 : 0;
  return clamp01((p - a) / (b - a));
}

/**
 * Cubic ease-in-out curve.
 * @param {number} t
 * @returns {number}
 */
export function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Cubic ease-out curve.
 * @param {number} t
 * @returns {number}
 */
export function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

/**
 * Resolve viewport aspect ratio safely from viewport or camera.
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ width?: number, height?: number }} [viewport]
 * @returns {number}
 */
function getAspect(camera, viewport) {
  const w = Number(viewport?.width);
  const h = Number(viewport?.height);
  if (w > 0 && h > 0) return w / h;
  return camera?.aspect > 0 ? camera.aspect : 16 / 9;
}

/**
 * Bounding box of a device with its knobs and cranks as if never turned: turning one must not move the camera.
 * @param {THREE.Object3D} root
 */
export function restingBox(root) {
  const turned = [];
  root.traverse((o) => {
    const rest = o.userData.restQuaternion;
    if (rest && !o.quaternion.equals(rest)) turned.push([o, o.quaternion.clone()]);
  });
  for (const [o] of turned) o.quaternion.copy(o.userData.restQuaternion);
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root);
  for (const [o, now] of turned) o.quaternion.copy(now);
  if (turned.length) root.updateWorldMatrix(true, true);
  return box;
}

/**
 * Camera pose that frames a device's current bounding box from a given direction.
 * yaw 0 / pitch 0 looks straight at the front (+Z); pitch PI/2 looks straight down.
 * @param {THREE.Object3D} root
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ width?: number, height?: number, safeHeight?: number }} [viewport]
 * @param {{ yaw?: number, pitch?: number, zoom?: number }} [view]
 * @returns {{ position: THREE.Vector3, quaternion: THREE.Quaternion, target: THREE.Vector3 }}
 */
export function homePose(root, camera, viewport, { yaw = 0, pitch = 0, zoom = 1 } = {}) {
  const box = restingBox(root);
  const target = new THREE.Vector3();
  const half = new THREE.Vector3(0.1, 0.1, 0.1);
  if (!box.isEmpty()) {
    box.getCenter(target);
    box.getSize(half).multiplyScalar(0.5);
  }

  const aspect = getAspect(camera, viewport);
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(camera.fov || 45) / 2);
  const tanHalfH = tanHalfV * aspect;
  // Slightly looser fit on portrait so edges never clip hero silhouettes.
  const fill = (aspect < 1 ? 0.62 : 0.66) * zoom;

  // Built from angles rather than lookAt(), which breaks down when looking straight down.
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ'));
  const extent = (x, y, z) => {
    const axis = new THREE.Vector3(x, y, z).applyQuaternion(quaternion);
    return Math.abs(axis.x) * half.x + Math.abs(axis.y) * half.y + Math.abs(axis.z) * half.z;
  };
  const safe = (viewport?.safeHeight ?? 1) / (viewport?.safeHeight ? viewport.height : 1);
  const distV = extent(0, 1, 0) / (fill * safe * tanHalfV);
  const distH = extent(1, 0, 0) / (fill * tanHalfH);
  const dist = Math.max(distV, distH, 0.02) + extent(0, 0, 1);

  return orbitPose({ target, yaw, pitch, dist, drop: (1 - safe) * tanHalfV });
}

/**
 * @param {{ target: THREE.Vector3, yaw: number, pitch: number, dist: number, drop: number }} orbit
 *   drop * dist shifts the camera down, to centre the device in the part the browser bars never cover.
 */
function orbitPose({ target, yaw, pitch, dist, drop }) {
  const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ'));
  const position = new THREE.Vector3(0, -drop * dist, dist).applyQuaternion(quaternion).add(target);
  return { position, quaternion, target, orbit: { target, yaw, pitch, dist, drop } };
}

/**
 * One continuous arc between two homePose() results. The camera never backs away on the way.
 * @param {ReturnType<typeof homePose>} from
 * @param {ReturnType<typeof homePose>} to
 * @param {number} t 0..1, already eased
 */
export function arcPose(from, to, t) {
  const [a, b] = [from.orbit, to.orbit];
  const mix = (x, y) => x + (y - x) * t;
  return orbitPose({
    target: a.target.clone().lerp(b.target, t),
    yaw: mix(a.yaw, b.yaw),
    pitch: mix(a.pitch, b.pitch),
    dist: mix(Math.max(a.dist, b.dist), b.dist),
    drop: mix(a.drop, b.drop),
  });
}

/**
 * View direction at progress p: eases from the home view to the end view over [0, view.until].
 * @param {{ yaw?: number, pitch?: number, until?: number, to?: { yaw?: number, pitch?: number, zoom?: number } }} [view]
 * @param {number} p
 * @param {number} [homeZoom] Extra size at p = 0
 * @returns {{ yaw: number, pitch: number, zoom?: number }}
 */
export function viewAt(view, p, homeZoom = 1) {
  const { yaw = 0, pitch = 0, until = 0.5, to } = view || {};
  if (!to) return { yaw, pitch, zoom: homeZoom };
  const t = remap(p, [0, until]);
  const e = t * t * (3 - 2 * t);
  return {
    yaw: yaw + ((to.yaw ?? yaw) - yaw) * e,
    pitch: pitch + ((to.pitch ?? pitch) - pitch) * e,
    zoom: homeZoom + ((to.zoom ?? 1) - homeZoom) * e,
  };
}

/**
 * Compute world-space width, height, depth, and center of a screen object
 * along its own local X/Y/Z axes (defensive for non-PlaneGeometry meshes or groups).
 * @param {THREE.Object3D} screenObj
 * @param {THREE.Vector3} right
 * @param {THREE.Vector3} up
 * @param {THREE.Vector3} normal
 * @param {THREE.Vector3} worldScale
 * @returns {{ width: number, height: number, depth: number, target: THREE.Vector3 }}
 */
function measureScreenBounds(screenObj, right, up, normal, worldScale) {
  const geom = /** @type {THREE.Mesh} */ (screenObj).geometry;
  if (geom && typeof geom.computeBoundingBox === 'function') {
    if (!geom.boundingBox) geom.computeBoundingBox();
    if (geom.boundingBox && !geom.boundingBox.isEmpty()) {
      const localSize = new THREE.Vector3();
      const localCenter = new THREE.Vector3();
      geom.boundingBox.getSize(localSize);
      geom.boundingBox.getCenter(localCenter);
      return {
        width: Math.max(localSize.x * Math.abs(worldScale.x), 1e-4),
        height: Math.max(localSize.y * Math.abs(worldScale.y), 1e-4),
        depth: Math.max(localSize.z * Math.abs(worldScale.z), 0),
        target: localCenter.applyMatrix4(screenObj.matrixWorld),
      };
    }
  }

  // Fallback for groups or objects without geometry: project world Box3 corners onto local axes.
  const box = new THREE.Box3().setFromObject(screenObj);
  const target = new THREE.Vector3();
  if (box.isEmpty()) {
    screenObj.getWorldPosition(target);
    return { width: 0.1, height: 0.1, depth: 0, target };
  }
  box.getCenter(target);

  const min = box.min;
  const max = box.max;
  const corner = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let xi = 0; xi < 2; xi++) {
    for (let yi = 0; yi < 2; yi++) {
      for (let zi = 0; zi < 2; zi++) {
        corner.set(xi ? max.x : min.x, yi ? max.y : min.y, zi ? max.z : min.z).sub(target);
        const px = corner.dot(right);
        const py = corner.dot(up);
        const pz = corner.dot(normal);
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
    }
  }

  return {
    width: Math.max(maxX - minX, 1e-4),
    height: Math.max(maxY - minY, 1e-4),
    depth: Math.max(maxZ - minZ, 0),
    target,
  };
}

/**
 * Compute camera pose straight along a screen's outward world normal (+Z local)
 * so the screen rectangle covers the viewport with the given coverScale.
 * @param {THREE.Object3D} screenObj
 * @param {THREE.PerspectiveCamera} camera
 * @param {{ width?: number, height?: number }} [viewport]
 * @param {number} [coverScale=1.02]
 * @returns {{ position: THREE.Vector3, quaternion: THREE.Quaternion, target: THREE.Vector3 }}
 */
export function screenPose(screenObj, camera, viewport, coverScale = 1.02) {
  screenObj.updateWorldMatrix(true, true);

  const worldPos = new THREE.Vector3();
  const worldQuat = new THREE.Quaternion();
  const worldScale = new THREE.Vector3();
  screenObj.matrixWorld.decompose(worldPos, worldQuat, worldScale);

  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(worldQuat).normalize();
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(worldQuat).normalize();
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(worldQuat).normalize();

  const { width, height, depth, target } = measureScreenBounds(screenObj, right, up, normal, worldScale);

  const aspect = getAspect(camera, viewport);
  const vFov = THREE.MathUtils.degToRad(camera.fov || 45);
  const tanHalfV = Math.tan(vFov / 2);
  const tanHalfH = tanHalfV * aspect;

  // Use min distance so the screen covers the viewport on both axes; divide by coverScale for extra zoom.
  const distV = (height * 0.5) / tanHalfV;
  const distH = (width * 0.5) / tanHalfH;
  const scale = coverScale > 0 ? coverScale : 1;
  const dist = Math.min(distV, distH) / scale + depth * 0.5;
  const safeDist = Math.max(dist, (camera.near || 0.01) * 1.1);

  const position = target.clone().addScaledVector(normal, safeDist);
  // Respect the screen's world +Y as camera up so horizontal screens (e.g. Hasselblad waist-level glass) align cleanly.
  const lookMat = new THREE.Matrix4().lookAt(position, target, up);
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(lookMat);

  return { position, quaternion, target };
}

/**
 * Interpolate linearly between two camera pose positions and spherically between their quaternions.
 * @param {{ position: THREE.Vector3, quaternion: THREE.Quaternion }} a
 * @param {{ position: THREE.Vector3, quaternion: THREE.Quaternion }} b
 * @param {number} t
 * @param {THREE.Camera | null} [outCamera]
 * @returns {{ position: THREE.Vector3, quaternion: THREE.Quaternion }}
 */
export function lerpPose(a, b, t, outCamera = null) {
  const position = new THREE.Vector3().lerpVectors(a.position, b.position, t);
  const quaternion = new THREE.Quaternion().slerpQuaternions(a.quaternion, b.quaternion, t);

  if (outCamera) {
    outCamera.position.copy(position);
    outCamera.quaternion.copy(quaternion);
    outCamera.updateMatrixWorld();
  }

  return { position, quaternion };
}
