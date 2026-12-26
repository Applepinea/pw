// Usage: npm run build && node tools/review.mjs [--out review/<date>] [--url <address>]
// Contact sheets of the whole site for review/: every device on a computer and a phone, light and dark.
// Each sheet has Chinese on top and English below: home, half way in, the screen as large as the window, a good window further, content end.
// Also prints anything that sticks out sideways, text that is cut off, and console errors.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { preview } from 'vite';
import { config } from '../src/config.js';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const now = new Date();
const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const out = opt('out', `review/${day}`);
const devices = ['ipod', 'ndsl', 'f1', 'hasselblad'];
const sizes = [
  { width: 1440, height: 900, cell: 560, ratio: 1 },
  { width: 414, height: 896, cell: 300, ratio: 2, phone: true },
];
const LIMIT = 200 * 1024;

await mkdir(out, { recursive: true });
const server = opt('url') ? null : await preview({ preview: { port: 5240 }, logLevel: 'error' });
const url = opt('url') || server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome' });

/** Puts rows of pictures on one sheet, as sharp as fits in LIMIT. */
async function sheet(name, rows, cell) {
  const gap = 8;
  const cells = await Promise.all(rows.flatMap((row, y) => row.map(async (png, x) => {
    const { data, info } = await sharp(png).resize(cell).toBuffer({ resolveWithObject: true });
    return { input: data, x, y, h: info.height };
  })));
  const h = cells[0].h;
  const canvas = sharp({ create: { width: rows[0].length * (cell + gap) - gap, height: rows.length * (h + gap) - gap, channels: 3, background: '#d33' } })
    .composite(cells.map(({ input, x, y }) => ({ input, left: x * (cell + gap), top: y * (h + gap) })));
  const flat = await canvas.png().toBuffer();
  let [quality, width] = [86, rows[0].length * (cell + gap) - gap];
  let jpg;
  do {
    jpg = await sharp(flat).resize(width).jpeg({ quality, mozjpeg: true }).toBuffer();
    // Very colourful sheets get smaller rather than blotchy.
    if (quality > 56) quality -= 6;
    else width = Math.round(width * 0.93);
  } while (jpg.length > LIMIT);
  await writeFile(`${out}/${name}.jpg`, jpg); // not through sharp, which would compress it again
  console.log(`${name}.jpg  ${(jpg.length / 1024).toFixed(0)} KB`);
}

async function shoot({ width, height, cell, ratio, phone }, theme) {
  const tag = `${width}-${theme}`;
  const shots = {};
  for (const lang of ['zh', 'en']) {
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: ratio, isMobile: !!phone, hasTouch: !!phone,
      locale: lang === 'zh' ? 'zh-CN' : 'en-US',
    });
    const page = await context.newPage();
    await page.addInitScript((t) => { localStorage.setItem('pw.guide', 'sd'); localStorage.setItem('pw.theme', t); }, theme);
    const note = (msg) => console.log(`  ! ${tag} ${lang}: ${msg}`);
    page.on('pageerror', (e) => note(e.message));
    page.on('console', (m) => m.type() === 'error' && note(m.text().slice(0, 200)));
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('loading').hidden && document.querySelector('.guide-dot'));
    await page.waitForTimeout(1500);
    const check = async (where) => {
      const found = await page.evaluate(() => {
        const bad = [];
        const w = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > w) bad.push(`page is ${document.documentElement.scrollWidth} wide`);
        // Only text counts, and not what a page slides or hides behind an edge of its own.
        const own = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        const behind = (el) => {
          for (let up = el.parentElement; up && !['content', 'stage', 'nav'].includes(up.id); up = up.parentElement) {
            if (getComputedStyle(up).overflowX !== 'visible') return true;
          }
          return false;
        };
        for (const el of document.querySelectorAll('#nav *, #content *, #stage[data-near] *')) {
          if (!own(el) || el.closest('.sr-only') || behind(el)) continue;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const who = `${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 24)}"`;
          if (r.right > w + 1 || r.left < -1) bad.push(`sticks out: ${who}`);
          else if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') bad.push(`cut off: ${who}`);
        }
        return [...new Set(bad)].slice(0, 6);
      });
      found.forEach((f) => note(`${where}: ${f}`));
    };
    const scroll = async (part) => {
      await page.evaluate(([k, vh]) => {
        // The way in, and then for some devices a stretch where the screen stands still (holdVh)
        const way = (innerHeight * vh) / 100;
        const end = document.getElementById('spacer').offsetHeight - document.getElementById('stage').offsetHeight;
        scrollTo(0, k === 'end' ? document.documentElement.scrollHeight : k > 1 ? end + innerHeight * (k - 1) : k < 1 ? way * k : end);
      }, [part, config.enterScrollVh]);
      await page.waitForTimeout(1300);
    };
    for (const id of devices) {
      await page.locator(`.guide-dot[data-device=${id}]`).click();
      await page.waitForTimeout(id === 'ipod' ? 600 : 1400);
      const row = [await page.screenshot()];
      if (id === 'ipod') await check('home');
      await scroll(0.45);
      row.push(await page.screenshot());
      await scroll(1);
      row.push(await page.screenshot());
      await check(`${id} content`);
      await scroll(2.2);
      row.push(await page.screenshot());
      await scroll('end');
      row.push(await page.screenshot());
      (shots[id] ??= []).push(row);
      await scroll(0);
    }
    await context.close();
  }
  for (const id of devices) await sheet(`${id}-${tag}`, shots[id], cell);
}

await Promise.all(sizes.flatMap((size) => ['light', 'dark'].map((theme) => shoot(size, theme))));
await browser.close();
await server?.close();
process.exit(0);
