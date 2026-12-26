// Usage: node tools/viewer/render.mjs <model.glb|gltf> <out.jpg> [options]
//   --views front,back,left,right,top,bottom,iso,isoback   one tile per view (default: front,iso,top,back)
//   --open 0..1         rotate every *_pivot to openAngle * value, within its openStart..openEnd phase (the Hasselblad's finder: its linkage)
//   --focus <node>      frame one node instead of the whole model
//   --only a,b          show only these nodes (and what is under them); --hide a,b hides nodes
//   --color             flat random colour per mesh, with a legend
//   --test-screens      draw a labelled test card on every screen* mesh (checks UV orientation and mirroring)
//   --press 0..1        press every button by pressAxis * pressDepth * value
//   --tile 700          tile size in px   --zoom 1   --dark
// Loads the model in three.js, as the site does, in the installed Chrome.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const [model, out] = args;
if (!model || !out) { console.error('Usage: node tools/viewer/render.mjs <model> <out.jpg> [options]'); process.exit(2); }
const params = { model: `/${relative(root, resolve(model)).replaceAll('\\', '/')}` };
for (let i = 2; i < args.length; i++) {
  const next = args[i + 1];
  params[args[i].slice(2)] = next === undefined || next.startsWith('--') ? true : (i++, next);
}

const types = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  const path = join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!path.startsWith(root) || !existsSync(path) || !statSync(path).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
  createReadStream(path).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const browser = await chromium.launch({ channel: 'chrome' });
let code = 0;
try {
  const page = await browser.newPage();
  page.on('console', (m) => console.log(`[page ${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => { code = 1; console.log(`[page error] ${e.message}`); });
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/viewer/index.html`);
  const size = await page.evaluate((p) => window.renderModel(p), params);
  await page.setViewportSize(size);
  await page.screenshot({ path: out, type: 'jpeg', quality: 85 });
  console.log(`saved ${out}`);
} catch (e) {
  code = 1;
  console.error(e.message);
} finally {
  await browser.close();
  server.close();
}
process.exit(code);
