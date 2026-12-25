/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'hasselblad',
  model: 'models/hasselblad.glb',
  enterTarget: 'screen',
  cameraPhase: [0.42, 1],
  setup(root, ctx) {
    // Lid and back open first, then the sides: each pivot turns within its own openStart..openEnd.
    const pivots = ['hood_lid_pivot', 'hood_back_pivot', 'hood_side_l_pivot', 'hood_side_r_pivot']
      .map((name) => root.getObjectByName(name))
      .filter(Boolean);
    return {
      setEnter(p) {
        const h = Math.max(0, Math.min(1, p / 0.5));
        for (const pivot of pivots) {
          const { openAngle = -1.65, openStart = 0, openEnd = 1 } = pivot.userData;
          const t = Math.max(0, Math.min(1, (h - openStart) / (openEnd - openStart)));
          pivot.rotation.x = openAngle * t * t * (3 - 2 * t);
        }
        ctx.requestRender();
      },
      dispose() {},
    };
  },
};
