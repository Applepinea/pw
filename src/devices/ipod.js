/** @type {import('./registry.js').DeviceDef} */
export default {
  id: 'ipod',
  model: 'models/ipod.glb',
  enterTarget: 'screen',
  cameraPhase: [0, 1],
  setup(root, ctx) {
    const glass = root.getObjectByName('front_glass');
    const baseOpacity = glass?.material?.opacity ?? 0.12;
    return {
      setEnter(p) {
        if (glass?.material) {
          const fade = Math.max(0, Math.min(1, (p - 0.8) / 0.18));
          glass.material.opacity = baseOpacity * (1 - fade);
          glass.visible = glass.material.opacity > 0.005;
        }
        ctx.requestRender();
      },
      dispose() {},
    };
  },
};
