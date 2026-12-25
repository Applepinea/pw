// Usage: node tools/pipeline/check-model.mjs <model.glb> [--id ipod]   (id defaults to the file name)
// Checks PLAN.md sections 4 and 6. Exit code 1 when a check fails. WARN lines need a look but do not fail.
import { statSync } from 'node:fs';
import { basename } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { Box3, Matrix4, Vector3 } from 'three';
import { devices } from './devices.mjs';

const args = process.argv.slice(2);
const file = args[0];
if (!file) { console.error('Usage: node tools/pipeline/check-model.mjs <model.glb> [--id <device>]'); process.exit(2); }
const id = args.includes('--id') ? args[args.indexOf('--id') + 1] : basename(file).split('.')[0];
const def = devices[id];
if (!def) console.log(`WARN  no rules for "${id}", only generic checks run`);

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(file);
const root = doc.getRoot();
const nodes = root.listNodes();
const byName = new Map(nodes.map((n) => [n.getName(), n]));
let failed = 0;
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
const warn = (msg) => console.log(`WARN  ${msg}`);
const world = (n) => new Matrix4().fromArray(n.getWorldMatrix());
const f = (a, d = 4) => `[${[...a].map((v) => +v.toFixed(d)).join(', ')}]`;
const near = (a, b, eps) => Math.abs(a - b) <= eps;

function positions(node) {
  const m = world(node);
  const out = [];
  for (const p of node.getMesh()?.listPrimitives() ?? []) {
    const a = p.getAttribute('POSITION');
    for (let i = 0; i < a.getCount(); i++) out.push(new Vector3(...a.getElement(i, [])).applyMatrix4(m));
  }
  return out;
}
const boxOf = (node) => new Box3().setFromPoints(positions(node));
const trisOf = (node) => (node.getMesh()?.listPrimitives() ?? [])
  .reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);

// --- totals ---
const box = new Box3();
let tris = 0;
let draws = 0;
for (const n of nodes) {
  if (!n.getMesh()) continue;
  box.union(boxOf(n));
  tris += trisOf(n);
  draws += n.getMesh().listPrimitives().length;
}
const size = box.getSize(new Vector3());
const mid = box.getCenter(new Vector3());
const bytes = statSync(file).size;
console.log(`\n${file}: ${(bytes / 1e6).toFixed(2)} MB, ${tris} tris, ${draws} draw calls, ${f(size.toArray().map((v) => v * 1000), 1)} mm\n`);
if (def) {
  check(tris <= def.maxTris, `triangles ${tris} <= ${def.maxTris}`);
  check(bytes <= def.maxBytes, `file size ${(bytes / 1e6).toFixed(2)} MB <= ${def.maxBytes / 1e6} MB`);
  def.size.forEach((want, i) => {
    if (want) check(near(size.getComponent(i), want, want * 0.12), `size ${'xyz'[i]} ${(size.getComponent(i) * 1000).toFixed(1)} mm, expected about ${want * 1000}`);
  });
}
check(draws <= 40, `draw calls ${draws} <= 40`);

// --- structure and names ---
const scene = root.getDefaultScene() ?? root.listScenes()[0];
const tops = scene.listChildren();
check(tops.length === 1 && tops[0].getName() === 'device', `single root node "device" (found: ${tops.map((n) => n.getName()).join(', ')})`);
check(mid.length() < 0.0005, `bounding box centre at the origin ${f(mid.toArray(), 5)}`);
const bad = nodes.filter((n) => !/^[a-z0-9_]+$/.test(n.getName())).map((n) => n.getName() || '(empty)');
check(!bad.length, `names use a-z 0-9 _ only${bad.length ? `: ${bad.join(', ')}` : ''}`);
check(byName.size === nodes.length, 'names are unique');
for (const name of def?.required ?? []) check(byName.has(name), `node ${name}`);
for (const [child, parent] of Object.entries(def?.under ?? {})) {
  let n = byName.get(child);
  while (n && n.getName() !== parent) n = n.getParentNode();
  check(!!n, `${child} is under ${parent}`);
}

// --- userData ---
for (const n of nodes) {
  const name = n.getName();
  const x = n.getExtras();
  if (x.turnAxis) check(near(Math.hypot(...x.turnAxis), 1, 0.01), `${name}.turnAxis is a unit vector ${JSON.stringify(x.turnAxis)}`);
  if (/^(btn|knob|toggle|paddle)_/.test(name) && n.getMesh() && !x.turnAxis) {
    const a = x.pressAxis;
    check(Array.isArray(a) && a.length === 3 && near(Math.hypot(...a), 1, 0.01), `${name}.pressAxis is a unit vector ${JSON.stringify(a)}`);
    check(x.pressDepth > 0 && x.pressDepth < 0.01, `${name}.pressDepth ${x.pressDepth} m`);
    const off = boxOf(n).getCenter(new Vector3()).distanceTo(new Vector3().setFromMatrixPosition(world(n)));
    check(off < 0.001, `${name} origin at its centre (off by ${(off * 1000).toFixed(2)} mm)`);
  }
  if (name.endsWith('_pivot')) {
    check(!n.getMesh(), `${name} is an empty`);
    check(Number.isFinite(x.openAngle) && x.openAngle !== 0 && Math.abs(x.openAngle) < Math.PI * 1.5, `${name}.openAngle ${x.openAngle}`);
    check(n.listChildren().length > 0, `${name} has children`);
    // Setting rotation.x (Euler XYZ) turns about the parent's X, so any base rotation belongs in a parent node.
    check(Math.abs(n.getRotation()[3]) > 0.99999, `${name} has no base rotation`);
    const [a, b] = [x.openStart ?? 0, x.openEnd ?? 1];
    check(a >= 0 && b <= 1 && a < b, `${name} opens during ${a}-${b}`);
  }
  if (name === 'wheel_center') {
    check(x.radiusInner > 0 && x.radiusOuter > x.radiusInner, `wheel_center radii ${x.radiusInner} / ${x.radiusOuter} m`);
    const z = new Vector3(0, 0, 1).transformDirection(world(n));
    check(z.z > 0.99, `wheel_center local Z is the wheel normal ${f(z.toArray())}`);
  }
}

// --- screens ---
for (const [name, want] of Object.entries(def?.screens ?? {})) {
  const n = byName.get(name);
  if (!n?.getMesh()) continue;
  const p = n.getMesh().listPrimitives()[0];
  check(trisOf(n) === 2, `${name} has two triangles (${trisOf(n)})`);
  const uv = p.getAttribute('TEXCOORD_0');
  const pos = positions(n);
  if (!uv) { check(false, `${name} has UVs`); continue; }
  const at = (u, v) => pos.find((_, i) => near(uv.getElement(i, [])[0], u, 0.01) && near(uv.getElement(i, [])[1], v, 0.01));
  const [bl, br, tl] = [at(0, 0), at(1, 0), at(0, 1)];
  if (!bl || !br || !tl || !at(1, 1)) { check(false, `${name} UVs cover 0-1 at the corners`); continue; }
  const right = br.clone().sub(bl);
  const up = tl.clone().sub(bl);
  const normal = right.clone().cross(up).normalize();
  const idx = p.getIndices().getArray();
  const face = pos[idx[1]].clone().sub(pos[idx[0]]).cross(pos[idx[2]].clone().sub(pos[idx[0]])).normalize();
  check(face.dot(normal) > 0.99, `${name} winding matches its picture (not mirrored)`);
  check(normal.dot(new Vector3(...want.normal)) > 0.8, `${name} faces ${f(normal.toArray(), 2)}, expected ${f(want.normal)}`);
  check(up.clone().normalize().dot(new Vector3(...want.up)) > 0.8, `${name} picture up ${f(up.clone().normalize().toArray(), 2)}, expected ${f(want.up)}`);
  const axis = (x, y, z) => new Vector3(x, y, z).transformDirection(world(n));
  check(axis(1, 0, 0).dot(right.clone().normalize()) > 0.999 && axis(0, 0, 1).dot(normal) > 0.999,
    `${name} local X = right, Y = up, Z = normal`);
  console.log(`      ${name}: ${(right.length() * 1000).toFixed(1)} x ${(up.length() * 1000).toFixed(1)} mm`);
}

// --- textures and extensions ---
const maxTex = root.listTextures().map((t) => [t.getName() || t.getURI(), ...(t.getSize() ?? [0, 0]), t.getImage().length]);
check(maxTex.every(([, w, h]) => w <= 2048 && h <= 2048), 'textures <= 2048');
if (maxTex.filter(([, w]) => w > 1024).length > 1) warn('more than one texture above 1024');
if (!root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) warn('not meshopt-compressed');
for (const [n, w, h, b] of maxTex) console.log(`      texture ${n}: ${w}x${h}, ${(b / 1024).toFixed(0)} KB`);

// --- node list for HANDOFF ---
console.log('\nNodes:');
(function walk(list, depth) {
  for (const n of list) {
    const x = n.getExtras();
    const extras = Object.keys(x).length ? ` ${JSON.stringify(x)}` : '';
    const mesh = n.getMesh() ? ` ${trisOf(n)} tris` : ' (empty)';
    console.log(`${'  '.repeat(depth)}- ${n.getName()}${mesh}${extras}`);
    walk(n.listChildren(), depth + 1);
  }
})(tops, 0);
console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
