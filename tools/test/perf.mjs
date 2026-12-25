// Usage: npm run build && node tools/test/perf.mjs [--device ipod] [--cpu 4] [--url <address>]
// First-screen bytes and load time, then frame times of the push-in, in the installed Chrome with a phone-sized
// page. --cpu slows the CPU down; the GPU stays this computer's, so this does not replace a test on a phone.
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import { preview } from 'vite';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const id = opt('device', 'ipod');
const server = opt('url') ? null : await preview({ preview: { port: 5230 }, logLevel: 'error' });
const url = opt('url') || server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--window-size=460,980'] });
const page = await (await browser.newContext({
  viewport: { width: 414, height: 896 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
})).newPage();
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(opt('cpu', 4)) });

const files = [];
let ready = false;
page.on('response', async (r) => {
  const early = !ready;
  const body = await r.body().catch(() => null);
  if (body && early) files.push([r.url().split('/').pop() || 'index.html', /\.(js|css|html|wasm)$|\/$/.test(r.url()) ? gzipSync(body).length : body.length]);
});
const t0 = Date.now();
await page.goto(url);
await page.waitForFunction(() => document.getElementById('loading').hidden);
ready = true;
console.log(`ready after ${Date.now() - t0} ms`);
await page.waitForTimeout(1500);
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
for (const [n, s] of files) console.log(`  ${n}  ${kb(s)}`);
console.log(`first screen: ${kb(files.reduce((a, [, s]) => a + s, 0))}, JS: ${kb(files.filter(([n]) => n.endsWith('.js')).reduce((a, [, s]) => a + s, 0))} (gzip)`);

if (id !== 'ipod') {
  await page.locator(`#nav button[data-device=${id}]`).click();
  await page.waitForTimeout(2500);
}
for (const pass of ['first', 'second']) {
  const f = await page.evaluate(() => new Promise((done) => {
    const max = document.getElementById('spacer').offsetHeight - innerHeight;
    const dts = [];
    let t = performance.now();
    const start = t;
    const step = () => {
      const now = performance.now();
      dts.push(now - t);
      t = now;
      const k = (now - start) / 4000; // 2 s down, 2 s back
      scrollTo(0, max * (1 - Math.abs(1 - 2 * Math.min(k, 1))));
      if (k < 1) requestAnimationFrame(step);
      else done(dts.slice(1).sort((a, b) => a - b));
    };
    requestAnimationFrame(step);
  }));
  const avg = f.reduce((a, b) => a + b, 0) / f.length;
  console.log(`${id} push-in, ${pass} run: ${(1000 / avg).toFixed(0)} fps, 95% of frames <= ${f[Math.floor(f.length * 0.95)].toFixed(1)} ms, worst ${f.at(-1).toFixed(1)} ms`);
}
await browser.close();
await server?.close();
process.exit(0);
