import { CanvasTexture, Color, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';

/** Where the 21 lamps sit in the model, in metres: 15 above the display, three on each side from the top. */
const TOP_Y = [66.7, 67.1, 67.4, 67.7, 67.7, 67.9, 68, 68];
const SIDE_Y = [57.9, 51.8, 45.7];
const Z = 36.3; // just in front of their clear cover
const SIZE = 9.5; // glow included; the lens is 4.6 across
const SPOTS = [
  ...Array.from({ length: 15 }, (_, i) => [(i - 7) * 6.09, TOP_Y[Math.min(i, 14 - i)]]),
  ...SIDE_Y.map((y) => [-56.5, y]),
  ...SIDE_Y.map((y) => [56.5, y]),
];

function glow() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.4, 'rgba(225,225,225,1)');
  r.addColorStop(0.5, 'rgba(200,200,200,0.5)');
  r.addColorStop(0.7, 'rgba(200,200,200,0.14)');
  r.addColorStop(1, 'rgba(200,200,200,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/**
 * The lit lamps, drawn in one go in front of the grey lenses of the model.
 * @param {import('three').Object3D} root
 */
export function createLamps(root) {
  if (!root.getObjectByName('leds_top')) return { show() {}, dispose() {} }; // placeholder model
  const map = glow();
  const mat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  const geo = new PlaneGeometry(SIZE / 1000, SIZE / 1000);
  const mesh = new InstancedMesh(geo, mat, SPOTS.length);
  mesh.name = 'lamps_glass'; // the picker looks through *_glass
  mesh.renderOrder = 2;
  const m = new Matrix4();
  const color = new Color();
  SPOTS.forEach((_, i) => mesh.setColorAt(i, color));
  mesh.frustumCulled = false;
  root.add(mesh);
  return {
    /** @param {(string | null | undefined)[]} colors one per lamp; empty = off */
    show(colors) {
      SPOTS.forEach(([x, y], i) => {
        const on = colors[i] ? 1 : 0;
        m.makeScale(on, on, on).setPosition(x / 1000, y / 1000, Z / 1000);
        mesh.setMatrixAt(i, m);
        if (on) mesh.setColorAt(i, color.set(colors[i]));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      geo.dispose();
      mat.dispose();
      map.dispose();
    },
  };
}
