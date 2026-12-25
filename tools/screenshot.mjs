// Usage: node tools/screenshot.mjs <url> <out.jpg> [--size 1440x900] [--dark] [--mobile] [--wait 1500]
// Uses the installed Chrome, so no Playwright browser download is needed. Prints console errors and failed requests.
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const [url, out] = args;
if (!url || !out) {
  console.error('Usage: node tools/screenshot.mjs <url> <out.jpg> [--size WxH] [--dark] [--mobile] [--wait ms]');
  process.exit(2);
}
const [width, height] = opt('size', flag('mobile') ? '414x896' : '1440x900').split('x').map(Number);

const browser = await chromium.launch({ channel: opt('channel', 'chrome') });
let problems = 0;
try {
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme: flag('dark') ? 'dark' : 'light',
    isMobile: flag('mobile'),
    hasTouch: flag('mobile'),
    deviceScaleFactor: flag('mobile') ? 2 : 1,
  });
  const report = (msg) => { problems++; console.log(msg); };
  page.on('console', (m) => m.type() === 'error' && report(`console.error: ${m.text()}`));
  page.on('pageerror', (e) => report(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => report(`requestfailed: ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && report(`HTTP ${r.status()}: ${r.url()}`));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(Number(opt('wait', 1500)));
  await page.screenshot({ path: out, type: 'jpeg', quality: 80 });
  console.log(`saved ${out} (${width}x${height}), problems: ${problems}`);
} finally {
  await browser.close();
}
process.exit(problems ? 1 : 0);
