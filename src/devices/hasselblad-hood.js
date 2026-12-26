/**
 * The waist-level finder is one closed chain of hinged plates with a single degree of freedom, as on the real one:
 * plate - lid - two half sides - back - short link - plate. The angle of the link decides where everything else is.
 * The sizes (mm) and the link's closed and open angle come with the model: `hood_link_pivot.userData.chain`,
 * written by tools/blender/process_hasselblad.py. Also used by tools/viewer.
 * @param {import('three').Object3D} root
 * @returns {((t: number) => void) | null} poses the finder, 0 = closed, 1 = open; null for a model without the chain
 */
export function createHood(root) {
  const link = root.getObjectByName('hood_link_pivot');
  if (!link?.userData.chain) return null;
  const [dy, dz, length, joint, offset, width, from, to] = link.userData.chain;
  const lid = root.getObjectByName('hood_lid_pivot');
  const back = root.getObjectByName('hood_back_slide');
  const half = (part) => ['l', 'r'].map((s) => root.getObjectByName(`hood_side_${s}_${part}_pivot`));
  const [front, rear] = [half('front'), half('rear')];
  const rest = back.position.y;

  function solve(t) {
    const link = from + (to - from) * t;
    // The joint of link and back, seen from the lid's hinge: `joint` along the lid and `away` from it.
    const [y, z] = [dy + length * Math.cos(link), dz + length * Math.sin(link)];
    const away = Math.sqrt(Math.max(0, y * y + z * z - joint * joint));
    const gap = away - offset; // between lid and back, bridged by the two halves of each side
    return { link, lid: Math.atan2(z, y) + Math.atan2(away, joint), gap, fold: Math.asin(Math.min(1, gap / width)) };
  }
  const closed = solve(0);

  return (t) => {
    const s = solve(t);
    lid.rotation.x = s.lid - closed.lid;
    link.rotation.x = s.link - closed.link;
    back.position.y = rest - (s.gap - closed.gap) / 1000;
    for (const p of front) p.rotation.x = s.fold - closed.fold;
    for (const p of rear) p.rotation.x = 2 * (s.fold - closed.fold);
  };
}
