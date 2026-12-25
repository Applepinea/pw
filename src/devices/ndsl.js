/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'ndsl',
  model: 'models/ndsl.glb',
  enterTarget: 'screen_top',
  cameraPhase: [0.35, 1],
  setup(root, ctx) {
    const pivot = root.getObjectByName('lid_pivot');
    const openAngle = pivot?.userData?.openAngle ?? -2.0128;
    return {
      setEnter(p) {
        if (pivot) {
          // Same easing as the camera move (config view), so lid and camera start and stop together.
          const t = Math.max(0, Math.min(1, p / 0.5));
          pivot.rotation.x = openAngle * t * t * (3 - 2 * t);
        }
        ctx.requestRender();
      },
      dispose() {},
    };
  },
};
