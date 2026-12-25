// Usage: node tools/pipeline/cull-hidden.mjs <id> <in.glb> <out.glb>
// Removes the triangles no visitor can ever see. Plays the real site with this model: the home view, the slide
// between devices and the whole push-in, in several window shapes and with every button pressed, and notes which
// triangles reach the picture. Kept as well: their neighbours, and the outermost triangles of every part, so all
// bounding boxes (framing, shadow, button centres) stay the same.
// Everything that is not clear becomes single-sided.
// Changed camera moves (config.js `view`, core/camera.js, core/carousel.js) or opening angles: build the models again.
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const [id, input, output] = process.argv.slice(2);
if (!output) { console.error('Usage: node tools/pipeline/cull-hidden.mjs <id> <in.glb> <out.glb>'); process.exit(2); }

const WINDOWS = [[1440, 900], [414, 896], [768, 1024], [2200, 900], [896, 414]];

const server = await createServer({
  server: { port: 0, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [{
    name: 'pw-cull',
    configureServer(s) {
      s.middlewares.use((req, res, next) => {
        if (!req.url.includes(`/models/${id}.glb`)) return next();
        res.setHeader('Content-Type', 'model/gltf-binary');
        return res.end(readFileSync(input));
      });
    },
    transform(code, file) {
      if (file.endsWith('/src/main.js')) return `${code}\nwindow.__pw = { app, bus, camera, carousel, scroll, rendererCtx, frameOf, THREE: await import('three') };`;
      if (file.endsWith('/src/config.js')) return `${code}\nconfig.prefetchNeighbors = false; config.defaultDevice = '${id}';`;
      return undefined;
    },
  }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

/** @returns {Promise<Record<string, number[]>>} seen triangles by "node/primitive" */
async function look([width, height]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => { throw e; });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction((x) => window.__pw?.app.getCurrentId() === x, id, { timeout: 30000 });
  const seen = await page.evaluate(() => {
    const { app, bus, camera, frameOf, rendererCtx: { renderer, scene }, THREE } = window.__pw;
    const entry = app.getCurrent();
    const { root } = entry;
    const parts = [];
    let next = 1;
    root.updateMatrixWorld(true);
    root.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const n = mesh.geometry.index.count / 3;
      // A mesh with several materials is loaded as a group of meshes, one per primitive, in order.
      const siblings = mesh.parent.children.filter((o) => o.isMesh);
      const split = mesh.name === `${mesh.parent.name}_${siblings.indexOf(mesh) + 1}`;
      const key = split ? `${mesh.parent.name}/${siblings.indexOf(mesh)}` : `${mesh.name}/0`;
      const geometry = mesh.geometry.toNonIndexed();
      const ids = new Float32Array(n * 3);
      for (let i = 0; i < ids.length; i++) ids[i] = next + Math.floor(i / 3);
      geometry.setAttribute('triangle', new THREE.BufferAttribute(ids, 1));
      const mat = mesh.material;
      parts.push({ mesh, first: next, n, clear: mat.transparent, key });
      mesh.geometry = geometry;
      mesh.material = new THREE.ShaderMaterial({
        side: mat.side,
        vertexShader: 'attribute float triangle; flat varying float id; void main() { id = triangle; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'flat varying float id; void main() { float v = floor(id + 0.5); gl_FragColor = vec4(mod(v, 256.0), mod(floor(v / 256.0), 256.0), floor(v / 65536.0), gl_FrontFacing ? 255.0 : 128.0) / 255.0; }',
      });
      next += n;
    });
    const flags = new Uint8Array(next);
    const scale = Math.min(3, 2600 / Math.max(innerWidth, innerHeight));
    const [w, h] = [Math.round(innerWidth * scale), Math.round(innerHeight * scale)];
    const target = new THREE.WebGLRenderTarget(w, h, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    const px = new Uint8Array(w * h * 4);
    const words = new Uint32Array(px.buffer);
    scene.background = null;
    renderer.setClearColor(0, 0);
    root.parent.children.forEach((o) => { if (o !== root) o.visible = false; });
    const shoot = () => {
      // With and without the clear parts: neither may hide what is behind it, or be forgotten.
      for (const clear of [true, false]) {
        const shown = parts.map((o) => o.mesh.visible);
        for (const o of parts) o.mesh.visible = o.clear ? clear : o.mesh.visible;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, w, h, px);
        parts.forEach((o, i) => { o.mesh.visible = shown[i]; });
        let last = 0;
        for (let i = 0; i < words.length; i++) {
          const v = words[i];
          if (v !== last) { flags[v & 0xffffff] |= (v >>> 24) > 200 ? 1 : 2; last = v; } // 1 = front, 2 = back
        }
      }
      renderer.setRenderTarget(null);
    };
    const pressable = [];
    root.traverse((o) => { if (o.userData.pressAxis) pressable.push([o, o.position.clone()]); });
    const press = (on) => pressable.forEach(([o, rest]) => {
      const a = o.userData.pressAxis;
      const d = on ? (o.userData.pressDepth ?? 0.0006) : 0;
      o.position.set(rest.x + a[0] * d, rest.y + a[1] * d, rest.z + a[2] * d);
      o.updateMatrixWorld(true);
    });
    for (let k = 0; k <= 40; k++) {
      bus.emit('enter:progress', { p: k / 40 });
      shoot();
      if (k % 8 === 0) { press(true); shoot(); press(false); }
    }
    // Knobs and cranks in every position, seen from the first half of the way in
    const turning = (entry.instance.turns ?? []).map(([name, axis]) => {
      const o = root.getObjectByName(name);
      return [o, o.quaternion.clone(), new THREE.Vector3(...axis)];
    });
    if (turning.length) {
      for (const p of [0, 0.2, 0.4]) {
        bus.emit('enter:progress', { p });
        for (let k = 1; k < 30; k++) {
          for (const [o, base, axis] of turning) o.quaternion.copy(base).multiply(new THREE.Quaternion().setFromAxisAngle(axis, (k / 30) * Math.PI * 2));
          root.updateMatrixWorld(true);
          shoot();
        }
      }
      for (const [o, base] of turning) o.quaternion.copy(base);
      root.updateMatrixWorld(true);
    }
    bus.emit('enter:progress', { p: 0 });
    // The slide: the camera swings round the device, a little further than core/carousel.js goes
    const { home } = frameOf(entry);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(home.quaternion);
    for (let a = -0.6; a <= 0.601; a += 0.1) {
      const turn = new THREE.Quaternion().setFromAxisAngle(up, a);
      camera.position.copy(home.position).sub(home.target).applyQuaternion(turn).add(home.target);
      camera.quaternion.copy(home.quaternion).premultiply(turn);
      camera.updateMatrixWorld(true);
      shoot();
    }
    return Object.fromEntries(parts.map(({ key, first, n }) => [key, Array.from({ length: n }, (_, i) => flags[first + i])]));
  });
  await page.close();
  return seen;
}

const views = await Promise.all(WINDOWS.map(look));
await browser.close();
await server.close();

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
let [before, after, drawn] = [0, 0, 0];
for (const node of doc.getRoot().listNodes()) {
  const list = node.getMesh()?.listPrimitives() ?? [];
  list.forEach((prim, k) => {
    const index = prim.getIndices();
    const pos = prim.getAttribute('POSITION');
    const n = index.getCount() / 3;
    const key = `${node.getName()}/${k}`;
    const lists = views.map((v) => v[key]);
    if (lists.some((l) => l?.length !== n)) throw new Error(`${key}: ${n} triangles in the file, ${lists.map((l) => l?.length)} on the page`);
    const corner = Array.from({ length: n * 3 }, (_, i) => index.getScalar(i));
    const point = corner.map((v) => pos.getElement(v, []));
    const place = point.map((v) => v.map((x) => Math.round(x * 1e6)).join());
    // From which side(s): 1 = front, 2 = back. Neighbours count as seen from the same side.
    const side = Array.from({ length: n }, (_, t) => lists.reduce((a, l) => a | l[t], 0));
    const seen = new Map();
    for (let t = 0; t < n; t++) if (side[t]) for (let c = 0; c < 3; c++) seen.set(place[t * 3 + c], seen.get(place[t * 3 + c]) | side[t]);
    const keep = new Set();
    for (let t = 0; t < n; t++) if ([0, 1, 2].some((c) => seen.has(place[t * 3 + c]))) keep.add(t);
    for (let axis = 0; axis < 3; axis++) {
      let [lo, hi] = [0, 0];
      for (let i = 1; i < point.length; i++) {
        if (point[i][axis] < point[lo][axis]) lo = i;
        if (point[i][axis] > point[hi][axis]) hi = i;
      }
      keep.add(Math.floor(lo / 3)).add(Math.floor(hi / 3));
    }
    before += n;
    after += keep.size;
    // Drawn from one side only, which saves the graphics chip the insides. Triangles seen from behind are turned
    // round, on vertices of their own with the opposite normal. Clear parts stay: both of their sides show.
    const single = prim.getMaterial()?.getAlphaMode() !== 'BLEND';
    const out = [];
    const copies = new Map();
    const copy = (v) => copies.get(v) ?? copies.set(v, pos.getCount() + copies.size).get(v);
    for (const t of [...keep].sort((a, b) => a - b)) {
      const [a, b, c] = corner.slice(t * 3, t * 3 + 3);
      const from = !single ? 1 : side[t] || [0, 1, 2].reduce((m, k) => m | seen.get(place[t * 3 + k]), 0) || 1;
      if (from & 1) out.push(a, b, c);
      if (from & 2) out.push(copy(a), copy(c), copy(b));
    }
    if (copies.size) {
      for (const name of prim.listSemantics()) {
        const old = prim.getAttribute(name);
        const width = old.getElementSize();
        const values = new (old.getArray().constructor)((old.getCount() + copies.size) * width);
        values.set(old.getArray());
        for (const [v, to] of copies) for (let k = 0; k < width; k++) values[to * width + k] = old.getArray()[v * width + k] * (name === 'NORMAL' ? -1 : 1);
        prim.setAttribute(name, old.clone().setArray(values));
      }
    }
    prim.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(index.getBuffer()).setArray(new Uint32Array(out)));
    drawn += out.length / 3;
  });
}
for (const m of doc.getRoot().listMaterials()) if (m.getAlphaMode() !== 'BLEND') m.setDoubleSided(false);
await io.write(output, doc);
console.log(`${id}: kept ${after} of ${before} triangles, ${drawn} single-sided`);
process.exit(0);
