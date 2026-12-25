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
          const t = Math.max(0, Math.min(1, p / 0.42));
          const eased = 1 - Math.pow(1 - t, 3);
          pivot.rotation.x = openAngle * eased;
        }
        ctx.requestRender();
      },
      dispose() {},
    };
  },
};
