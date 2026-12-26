import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three';

/** Without a named font Chinese Windows picks a serif for `monospace`. */
export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "PingFang SC", "Microsoft YaHei", monospace';
/** Bars that should run edge to edge are drawn this far past the screen; whatever sticks out is clipped. */
export const BLEED = 4000;
/** Bars keep this distance from the top and bottom edge: the outermost rows repeat (setFit) and must be background. */
export const EDGE = 3;

/**
 * A device screen: one drawing used twice. On the model it is a texture; during the push-in ui/screenlayer.js
 * paints the same drawing at full resolution on top, and carries it into the page.
 * @param {import('three').Object3D | undefined} mesh
 * @param {{
 *   w: number, h: number, bg: string | (() => string), scale: number,
 *   draw: (ctx: CanvasRenderingContext2D, unitPx: number) => void,
 *   drawBg?: (ctx: CanvasRenderingContext2D, open: number) => void,
 * }} opts  bg: #rrggbb, also the colour of the page. w/h: drawing units. unitPx: pixels per unit. open: 0 on the device, 1 as a page.
 */
export function createDeviceScreen(mesh, { w, h, bg, scale, draw, drawBg }) {
  const color = typeof bg === 'function' ? bg : () => bg;
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx2d = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  tex.center.set(0.5, 0.5);
  let version = 0;
  let mat = null;
  if (mesh?.isMesh) {
    // glTF UVs start at the top-left, three's own geometry (placeholder) at the bottom-left.
    const { uv, position } = mesh.geometry.attributes;
    let top = 0;
    for (let i = 1; i < position.count; i += 1) if (position.getY(i) > position.getY(top)) top = i;
    tex.flipY = uv.getY(top) > 0.5;
    // A new material: the GLB ones are shared. Not tone mapped, so the colours match the page.
    mat = new MeshBasicMaterial({ map: tex, toneMapped: false });
    mesh.material = mat;
  }

  /**
   * Draw in screen units; the caller has set the transform and the clip.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ unitPx: number, fit?: number, open?: number }} view fit: size of the interface relative to the screen
   */
  function paint(ctx, { unitPx, fit = 1, open = 0 }) {
    ctx.fillStyle = color();
    ctx.fillRect(-BLEED, -BLEED, w + BLEED * 2, h + BLEED * 2);
    drawBg?.(ctx, open);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(fit, fit);
    ctx.translate(-w / 2, -h / 2);
    draw(ctx, unitPx * fit);
    ctx.restore();
  }

  return {
    mesh, w, h, paint,
    get bg() { return color(); },
    /** Another number after every change of the picture */
    get version() { return version; },
    /** The picture has changed, but nobody sees the 3D screen now: only the page's copy has to be drawn again. */
    changed() { version += 1; },
    /** Size of the interface on the 3D screen. Around it the outermost pixels repeat: background, and the bars. */
    setFit(fit) {
      tex.repeat.setScalar(1 / fit);
    },
    redraw() {
      version += 1;
      if (!ctx2d) return;
      ctx2d.setTransform(scale, 0, 0, scale, 0, 0);
      paint(ctx2d, { unitPx: scale });
      tex.needsUpdate = true;
    },
    dispose() {
      tex.dispose();
      mat?.dispose();
    },
  };
}
