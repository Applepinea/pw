// Usage: node tools/test/hasselblad.mjs [--only photos,desktop,phone] [--shots <dir>]
// The Hasselblad's page: the photo pipeline with generated pictures, then the page in the installed Chrome, on a desktop
// and an emulated phone in parallel, with the stand-ins and with those pictures. Exit code 1 when a check fails.
// Everything it makes lies in .tmp/hasselblad-test and is deleted at the end.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';
import { samples } from '../../src/content/hasselblad/samples.js';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const wanted = (n) => !opt('only') || opt('only').split(',').includes(n);
const shots = opt('shots', '.tmp/shots');
mkdirSync(shots, { recursive: true });
const DIR = '.tmp/hasselblad-test';
const [SRC, OUT, DATA] = [`${DIR}/src`, `${DIR}/out`, `${DIR}/photos.json`];
const BEFORE = '0f9e45b'; // the last version of the camera without photos; its empty glass must stay as it is, but for the rings of the Fresnel lens

sharp.cache(false); // it would keep the files open, and Windows then does not delete them
let failed = 0;
const results = [];
function report(name) {
  const out = [];
  results.push({ name, out });
  return (ok, msg) => { if (!ok) failed++; out.push(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
}

// ---- Pictures: left and right half in two colours, a white bar at the top, so that turned or mirrored ones are noticed
const COLOURS = [['#c81e1e', '#1e3cc8'], ['#1e9632', '#c8aa14'], ['#7828a0', '#14a0a0'], ['#c86414', '#505050'], ['#14508c', '#c83c78']];
const picture = (i, w, h) => sharp({ create: { width: w, height: h, channels: 3, background: COLOURS[i][0] } }).composite([
  { input: { create: { width: w / 2, height: h, channels: 3, background: COLOURS[i][1] } }, left: w / 2, top: 0 },
  { input: { create: { width: w, height: Math.round(h * 0.06), channels: 3, background: '#ffffff' } }, left: 0, top: 0 }]).png().toBuffer();
const PRIVATE = {
  IFD0: { Make: 'SecretCam', Artist: 'Somebody Private' }, IFD2: { DateTimeOriginal: '2024:05:06 07:08:09' },
  IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '35/1 41/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '139/1 45/1 0/1' },
};
const run = (...more) => spawnSync(process.execPath, ['tools/content/photos.mjs', '--src', SRC, '--out', OUT, '--json', DATA, ...more], { encoding: 'utf8' });
const read = () => JSON.parse(readFileSync(DATA, 'utf8'));

async function makePhotos() {
  const check = report('photos');
  rmSync(DIR, { recursive: true, force: true });
  mkdirSync(`${SRC}/01 Series`, { recursive: true });
  mkdirSync(OUT, { recursive: true });
  await sharp(await picture(0, 1800, 1200)).withExif(PRIVATE).jpeg().toFile(`${SRC}/a.jpg`);
  // Stored lying on its side, with the note that it has to be turned
  await sharp(await sharp(await picture(1, 1500, 1880)).rotate(270).png().toBuffer()).withExif(PRIVATE).withMetadata({ orientation: 6 }).jpeg().toFile(`${SRC}/b.jpg`);
  await sharp(await picture(2, 1400, 1400)).webp().toFile(`${SRC}/01 Series/c1.webp`);
  await sharp(await picture(3, 900, 1200)).tiff().toFile(`${SRC}/01 Series/c2.tif`);
  await sharp(await picture(4, 2400, 1350)).png().toFile(`${SRC}/01 Series/c10.png`);
  writeFileSync(`${SRC}/01 Series/broken.jpg`, 'not a picture');
  writeFileSync(`${SRC}/01 Series/texts.txt`, '标题：系列 / Set\n\n[c1.webp]\n标题：方 / Square\n日期：2025年4月\n胶片=Film\n');
  writeFileSync(`${OUT}/mine.webp`, 'x'); // a file that is not the script's

  const given = await sharp(`${SRC}/b.jpg`).metadata();
  check(given.exif?.includes('SecretCam') && given.orientation === 6 && readFileSync(`${SRC}/a.jpg`).includes('Somebody Private'), 'the test pictures carry EXIF with GPS and an orientation');
  const first = run();
  const { photos, series } = read();
  check(photos.length === 5 && /broken\.jpg/.test(first.stdout) && first.status === 1, `5 pictures done, the broken one is named and left out (${photos.length})`);
  check(photos.map((p) => p.width / p.height).map((r) => r.toFixed(2)).join() === '1.50,0.80,1.00,0.75,1.78', 'upright sizes, in the natural order of their names');
  check(series.length === 1 && series[0].title.en === 'Set' && photos[2].title.zh === '方' && photos[2].date === '2025-04' && photos[2].film === 'Film' && photos[0].series === undefined, 'series, titles and dates come from the text file');
  const files = readdirSync(OUT).filter((f) => f !== 'mine.webp');
  const marks = [];
  for (const f of files) {
    const m = await sharp(`${OUT}/${f}`).metadata();
    const raw = readFileSync(`${OUT}/${f}`);
    if (m.exif || m.xmp || m.iptc || m.icc || m.orientation || ['SecretCam', 'Private', 'GPS', 'Exif', '2024:05'].some((s) => raw.includes(s))) marks.push(f);
  }
  check(files.length === 26 && !marks.length, `no metadata in any of the ${files.length} files (${marks})`);
  check(!/a\.jpg|b\.jpg|c10|SecretCam/.test(readFileSync(DATA, 'utf8')), 'nor file names or camera data in photos.json');
  const px = async (p, x, y) => [...await sharp(`${OUT}/${p.id}-640.webp`).extract({ left: Math.round(640 * x), top: Math.round((640 * p.height / p.width) * y), width: 1, height: 1 }).raw().toBuffer()];
  const [l, r, t] = [await px(photos[1], 0.2, 0.6), await px(photos[1], 0.8, 0.6), await px(photos[1], 0.2, 0.02)];
  check(l[1] > l[0] && r[0] > 150 && Math.min(...t) > 230, `the one lying on its side is turned upright (${l} | ${r} | ${t})`);
  const sizes = files.map((f) => statSync(`${OUT}/${f}`).size / 1024);
  check(Math.max(...sizes) < 700 && /共 [\d.]+ MB/.test(first.stdout), 'within the size limit, and the total is printed');

  const edited = read();
  edited.photos[0].title = 'By hand';
  writeFileSync(DATA, JSON.stringify(edited));
  const time = statSync(`${OUT}/${photos[0].id}-640.avif`).mtimeMs;
  rmSync(`${SRC}/01 Series/c2.tif`);
  const second = run();
  check(read().photos[0].title === 'By hand' && read().photos[2].title.zh === '方', 'texts written by hand survive another run');
  check(statSync(`${OUT}/${photos[0].id}-640.avif`).mtimeMs === time && !/×/.test(second.stdout), 'unchanged pictures are not written again');
  check(!readdirSync(OUT).some((f) => f.startsWith(photos[3].id)) && existsSync(`${OUT}/mine.webp`), 'files without a source are removed, those of others are not');
  renameSync(`${SRC}/a.jpg`, `${SRC}/a0.jpg`);
  run();
  check(read().photos[0].title === 'By hand' && read().photos[0].id !== photos[0].id && !readdirSync(OUT).some((f) => f.startsWith(photos[0].id)), 'a renamed picture keeps its texts');
  const nothing = spawnSync(process.execPath, ['tools/content/photos.mjs', '--src', `${DIR}/none`, '--out', OUT, '--json', DATA], { encoding: 'utf8' });
  check(nothing.status === 1 && read().photos.length === 4, 'without the folder nothing is touched');
  execFileSync(process.execPath, ['tools/content/photos.mjs', '--src', SRC, '--out', `${DIR}/empty`, '--json', `${DIR}/empty.json`, '--empty']);
  const stand = JSON.parse(readFileSync(`${DIR}/empty.json`, 'utf8'));
  check(stand.sample && stand.photos.length === 9 && stand.photos.every((p) => p.src), 'without photos the stand-ins are written');

  // The photos that are on the site
  const own = JSON.parse(readFileSync('src/content/hasselblad/photos.json', 'utf8'));
  if (own.sample) return;
  const ownFiles = own.photos.flatMap((p) => p.widths.flatMap((w) => ['avif', 'webp'].map((f) => `${p.id}-${w}.${f}`)));
  const there = existsSync('public/photos') ? readdirSync('public/photos') : [];
  check(ownFiles.length > 0 && ownFiles.every((f) => there.includes(f)) && there.every((f) => ownFiles.includes(f)), `the site's ${own.photos.length} photos have all their files, and there are no others (${there.length})`);
  const telling = [];
  for (const f of there) {
    const m = await sharp(`public/photos/${f}`).metadata();
    if (m.exif || m.xmp || m.iptc || m.icc || m.orientation) telling.push(f);
  }
  check(!telling.length && own.photos.every((p) => !p.place && !p.camera && (!p.date || /^\d{4}$/.test(p.date))), `they carry no metadata, no place, and no date beyond the year (${telling})`);
}

// ---- The page
const plugin = {
  name: 'pw-test-hooks',
  enforce: 'post',
  configureServer(s) {
    s.middlewares.use((req, res, next) => {
      const file = `${OUT}/${req.url.split('?')[0].split('/').pop()}`;
      if (!req.url.startsWith('/photos/') || !existsSync(file)) return next();
      res.setHeader('content-type', file.endsWith('avif') ? 'image/avif' : 'image/webp');
      return res.end(readFileSync(file));
    });
  },
  resolveId: (id) => (id === '/src/devices/hasselblad-before.js' ? id : undefined),
  load: (id) => (id === '/src/devices/hasselblad-before.js' ? execFileSync('git', ['show', `${BEFORE}:src/devices/hasselblad.js`], { encoding: 'utf8' }).replaceAll("from './", "from '/src/devices/") : undefined),
  transform(code, id) {
    if (id.endsWith('/src/main.js')) return `${code}\nwindow.__pw = { app, scroll, bus, camera, rendererCtx, config, carousel, screenLayer, settings, page, glide, THREE: await import('three') };`;
    if (id.endsWith('/src/config.js')) return `${code}\nconfig.usePlaceholder = !new URLSearchParams(location.search).has('real');`;
    if (id.endsWith('/hasselblad/photos.json')) return `export default window.__photos ?? ${JSON.stringify({ sample: true, series: [], photos: samples() })};`;
    return undefined;
  },
};

async function visit(browser, base, form, photos) {
  const phone = form === 'phone';
  const name = `${form}${photos ? '-photos' : ''}`;
  const check = report(name);
  const context = await browser.newContext(phone
    ? { viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'zh-CN' }
    : { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const problems = new Set();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && problems.add(`${m.type()}: ${m.text().slice(0, 200)}`));
  page.on('pageerror', (e) => problems.add(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.add(`HTTP ${r.status()} ${r.url()}`));
  page.on('request', (r) => !r.url().startsWith(base) && !/^(data|blob):/.test(r.url()) && problems.add(`request to elsewhere: ${r.url()}`));
  await page.addInitScript((data) => {
    localStorage.setItem('pw.guide', 'sd');
    if (data) window.__photos = data;
    const ask = window.requestAnimationFrame;
    window.__frames = 0;
    window.requestAnimationFrame = (fn) => { window.__frames++; return ask.call(window, fn); };
  }, photos);
  const cdp = await context.newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  const swipe = async (x, y, dx, dy) => {
    await touch('touchStart', [x, y]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [x + (dx * i) / 8, y + (dy * i) / 8]); await page.waitForTimeout(16); }
    await touch('touchEnd');
  };
  const shot = (label) => page.screenshot({ path: `${shots}/hasselblad-${name}-${label}.jpg`, type: 'jpeg', quality: 80 });
  const vh = phone ? 896 : 900;
  const count = photos ? photos.photos.length : 9;
  /** To this many windows past the point where the glass fills the window; negative = above it. */
  const to = async (n, wait = 300) => {
    await page.evaluate((v) => window.scrollTo(0, document.getElementById('spacer').offsetHeight - document.getElementById('stage').offsetHeight + v * innerHeight), n);
    await page.waitForTimeout(wait);
  };
  const colour = async (x, y) => [...await sharp(await page.screenshot({ scale: 'css' })).extract({ left: Math.round(x), top: Math.round(y), width: 1, height: 1 }).removeAlpha().raw().toBuffer()];
  const near = (a, hex) => [1, 3, 5].every((k, i) => Math.abs(parseInt(hex.slice(k, k + 2), 16) - a[i]) < 42);
  const lead = () => page.evaluate(() => {
    const r = document.querySelector('.hb-lead .hb-shot').getBoundingClientRect();
    const el = document.querySelector('.hb-track');
    return { x: r.left, y: r.top, w: r.width, h: r.height, away: el.classList.contains('is-away'), seen: getComputedStyle(el).visibility === 'visible' && el.style.opacity !== '0' };
  });
  /** Two colours of the camera's own drawing of its glass, left and right of the middle; null = the empty glass. */
  const onGlass = () => page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 384;
    const g = c.getContext('2d', { willReadFrequently: true });
    window.__pw.app.getCurrent().instance.screen.paint(g, { unitPx: 1, open: 1 });
    return [90, 290].map((x) => [...g.getImageData(x, 230, 1, 1).data].slice(0, 3));
  });
  const wide = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  try {
    await page.goto(`${base}?real${phone ? '&pan=1' : ''}`);
    await page.waitForFunction(() => window.__pw?.app.getCurrentId() === 'ipod' && document.getElementById('loading').hidden, null, { timeout: 20000 });
    await page.evaluate(() => window.__pw.app.switchTo('hasselblad'));
    await page.waitForFunction(() => document.querySelector('.hb h1'), null, { timeout: 15000 });
    await page.waitForTimeout(500);

    if (!photos) {
      const same = await page.evaluate(async () => {
        const before = (await import('/src/devices/hasselblad-before.js')).default;
        const now = window.__pw.app.getCurrent().instance;
        const old = before.setup({ getObjectByName: () => undefined }, { bus: { on: () => () => {}, emit() {} }, requestRender() {} });
        const draw = (it, open) => {
          const c = document.createElement('canvas');
          c.width = c.height = 1152;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.setTransform(3, 0, 0, 3, 0, 0);
          it.screen.paint(g, { unitPx: 3, open });
          return g.getImageData(0, 0, 1152, 1152).data;
        };
        return [0, 0.5, 1].map((open) => {
          const [a, b] = [draw(now, open), draw(old, open)];
          // 384 units, 3 px each; the frame is 22 units in, the rings begin 42 units from the middle and are 2 apart
          let outside = 0;
          for (let y = 0; y < 1152; y++) for (let x = 0; x < 1152; x++) {
            const i = (y * 1152 + x) * 4;
            const far = Math.max(Math.abs(x - 575.5), Math.abs(y - 575.5));
            // The outermost pixel of the frame's own line is only partly covered, and the browser rounds it differently.
            const most = far > 513 ? 0 : 3;
            if (far > 512 && [0, 1, 2].some((k) => Math.abs(a[i + k] - b[i + k]) > most)) outside++;
          }
          const turns = [10, 100, 190, 280, 55].map((deg) => {
            let [n, was] = [0, 0];
            for (let r = 50; r < 150; r += 0.25) {
              const [x, y] = [Math.cos, Math.sin].map((f) => Math.floor(576 + f(deg * Math.PI / 180) * r * 3));
              const sign = Math.sign(a[(y * 1152 + x) * 4] - b[(y * 1152 + x) * 4]);
              if (sign && sign !== was) { n++; was = sign; }
            }
            return n;
          });
          return [outside, ...turns];
        });
      });
      check(same.every(([outside, ...turns]) => outside === 0 && turns.every((n) => n > 90 && n < 110)), `the empty glass has the rings of a Fresnel lens inside its frame, and is as before around it (${same.join(' | ')})`);
    } else {
      await page.waitForTimeout(500);
      const wind = async (n) => {
        await page.evaluate(() => {
          const { bus, app } = window.__pw;
          bus.emit('button:down', { device: 'hasselblad', name: 'btn_shutter' });
          bus.emit('button:up', { device: 'hasselblad', name: 'btn_shutter' });
          app.getCurrent().instance.motion.tap('crank');
        });
        await page.waitForFunction((k) => window.__pw.app.getCurrent().instance.shots === k, n, { timeout: 4000 });
        // The page follows once the crank is at rest: building it earlier would hold up the movement.
        await page.waitForFunction(() => !window.__pw.app.getCurrent().instance.motion.moving);
        await page.waitForTimeout(700);
      };
      const glass = [await onGlass()];
      await wind(1);
      glass.push(await onGlass());
      check(glass.every((g, i) => near(g[0], COLOURS[i][1]) && near(g[1], COLOURS[i][0])), `the photo stands on the glass mirrored, and the crank brings the next (${glass.map((g) => g.join(' | '))})`);
      check(await page.evaluate(() => document.querySelector('.hb-lead .hb-shot').dataset.photo) === '1', 'the page begins with the photo on the glass');
      for (let k = 2; k <= count; k++) await wind(k);
      check(near((await onGlass())[0], COLOURS[0][1]), 'after the last photo comes the first again');
      await to(-0.9);
      await shot('0-finder');
    }

    // From the glass into the page and back
    await to(-0.3);
    check(!(await lead()).seen, 'above the page the first photo is not there yet');
    await to(0, 600);
    const at = await lead();
    const place = await page.evaluate(() => {
      const { screenLayer, app } = window.__pw;
      const p = screenLayer.place(app.getCurrent().instance.screen);
      const r = document.querySelector('.hb-turn').getBoundingClientRect();
      const c = [...document.querySelectorAll('.hb-cut')].map((e) => e.getBoundingClientRect());
      return { left: p.left + 22 * p.k, top: p.top + 22 * p.k, side: 340 * p.k, right: Math.min(...c.map((b) => b.right)), bottom: Math.min(...c.map((b) => b.bottom)),
        x: Math.max(...c.map((b) => b.left)), y: Math.max(...c.map((b) => b.top)), mirrored: new DOMMatrix(getComputedStyle(document.querySelector('.hb-turn')).transform).a < 0, r: r.width };
    });
    const off = [place.x - place.left, place.y - place.top, place.right - place.left - place.side, place.bottom - place.top - place.side];
    check(at.seen && !at.away && place.mirrored && off.every((v) => Math.abs(v) < 1), `it lies in the engraved frame, mirrored (${off.map((v) => v.toFixed(2))} px off)`);
    await shot('1-glass');
    if (photos) {
      const far = await page.evaluate(() => [...document.querySelectorAll('.hb-item')].map((el) => ({
        away: (el.getBoundingClientRect().top - innerHeight) / innerHeight, asked: !!el.querySelector('img').currentSrc })));
      check(far.some((f) => f.away > 1.05) && far.every((f) => (f.away > 1.05 ? !f.asked : f.away > 0.95 || f.asked)), `photos are downloaded once they are less than a window away (${far.map((f) => `${f.away.toFixed(1)}${f.asked ? ' here' : ''}`)})`);
      check((await onGlass()).every((c) => near(c, '#d8d7d1')), 'and has left the camera\'s glass');
      const a = await page.screenshot({ scale: 'css' });
      await page.evaluate(async () => {
        const { app } = window.__pw;
        document.querySelector('.hb-track').style.visibility = 'hidden';
        window.__pw.bus.emit('enter:progress', { p: 0.985 }); // hands it back
        document.querySelector('.hb-track').style.visibility = 'hidden';
        app.getCurrent().instance.screen.redraw();
        window.__pw.rendererCtx.requestRender();
        await new Promise((r) => { setTimeout(r, 120); });
      });
      const b = await page.screenshot({ scale: 'css' });
      const [x, y] = await Promise.all([a, b].map((i) => sharp(i).removeAlpha().blur(1.2).raw().toBuffer()));
      const mean = x.reduce((n, v, i) => n + Math.abs(v - y[i]), 0) / x.length;
      check(mean < 3, `the camera's glass and the page show the same picture where they change places (mean ${mean.toFixed(2)})`);
      await page.evaluate(() => { document.querySelector('.hb-track').style.visibility = ''; window.__pw.bus.emit('enter:progress', { p: 1 }); });
    }
    await to(0.2, 80);
    await page.waitForTimeout(1250);
    const out = await lead();
    const want = photos ? 1.5 : 0.8;
    check(out.away && Math.abs(out.w / out.h - want) < 0.01 && out.w <= (phone ? 414 : 1440), `scrolling on it opens to its own shape (${out.w.toFixed(0)} x ${out.h.toFixed(0)})`);
    if (photos) {
      const [l, r] = [await colour(out.x + out.w * 0.2, out.y + out.h * 0.5), await colour(out.x + out.w * 0.8, out.y + out.h * 0.5)];
      check(near(l, COLOURS[0][0]) && near(r, COLOURS[0][1]), `and is the right way round (${l} | ${r})`);
    }
    await shot('2-page');
    await to(0.5);
    const held = await lead();
    check(Math.abs(held.y - out.y) < 1, 'it stands still while the glass moves on');
    check(await wide() === 0, 'nothing sticks out sideways');
    await to(0.03, 1400);
    const home = await lead();
    check(!home.away && home.seen, 'on the way back it returns to the glass');
    await to(-0.3, 400);
    check(!(await lead()).seen && (!photos || near((await onGlass())[0], COLOURS[0][1])), 'and into the camera');

    // The list
    await to(1.35, 1500);
    await shot('3-title');
    await page.evaluate(async () => {
      for (let y = scrollY; y < document.body.scrollHeight - innerHeight; y += innerHeight * 0.6) { window.scrollTo(0, y); await new Promise((r) => { setTimeout(r, 120); }); }
    });
    await page.waitForTimeout(1500);
    const seen = await page.evaluate(() => ({ items: document.querySelectorAll('.hb-item').length, shown: document.querySelectorAll('.hb-item.is-in img.is-loaded').length,
      count: new DOMMatrix(getComputedStyle(document.querySelector('.hb-count i')).transform).f / document.querySelector('.hb-count b').offsetHeight }));
    check(seen.items === count - 1 && seen.shown === seen.items, `every other photo is on the page and uncovered (${seen.shown} of ${count - 1})`);
    check(Math.round(-seen.count) === count - 1, `the counter ends at the last photo (${(1 - seen.count).toFixed(1)})`);
    await shot('4-end');

    // The viewer
    const thumb = (i) => page.evaluate(async (n) => {
      const el = document.querySelector(`.hb-photos .hb-shot[data-photo="${n}"]`);
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      await new Promise((r) => { setTimeout(r, 150); });
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    }, i);
    const opened = () => page.evaluate(() => {
      const d = document.querySelector('.hb-viewer');
      if (!d?.open) return null;
      const n = Number(d.querySelector('.hb-info b').textContent) - 1;
      const pic = [...d.querySelectorAll('.hb-pic')].map((e) => e.getBoundingClientRect()).find((r) => r.right > 40 && r.left < innerWidth - 40);
      return { n, x: pic.left, y: pic.top, w: pic.width, h: pic.height, inside: d.contains(document.activeElement) };
    });
    const focus = () => page.evaluate(() => (document.querySelector('.hb-viewer')?.open ? 'viewer' : document.activeElement?.dataset.photo));
    const from = await thumb(2);
    if (phone) await page.touchscreen.tap(from.cx, from.cy);
    else await page.mouse.click(from.cx, from.cy);
    const early = await opened();
    await page.waitForTimeout(1100);
    const large = await opened();
    check(early && early.w < large.w && Math.abs(early.x + early.w / 2 - from.cx) < from.w, `${phone ? 'a tap' : 'a click'} lets the photo grow out of its place (${from.w.toFixed(0)}, ${early?.w.toFixed(0)}, ${large?.w.toFixed(0)} px)`);
    check(large.inside && large.n === 2 && large.x >= -0.5 && large.x + large.w <= (phone ? 414.5 : 1440), 'it fills the window and holds the focus');
    await shot('5-viewer');
    if (phone) {
      await swipe(300, 450, -180, 6);
      await page.waitForTimeout(800);
      check((await opened()).n === 3, 'a swipe leads to the next photo');
      const plain = await opened();
      await page.touchscreen.tap(plain.x + plain.w * 0.3, plain.y + plain.h * 0.5);
      await page.waitForTimeout(700);
      const tapped = await opened();
      await swipe(200, 450, 60, 60);
      await page.touchscreen.tap(200, 450);
      await page.waitForTimeout(700);
      const small = await opened();
      check(tapped.w > plain.w * 1.9 && Math.abs(small.w - plain.w) < 1 && small.n === 3, `a tap enlarges and the next one goes back (${plain.w.toFixed(0)}, ${tapped.w.toFixed(0)}, ${small.w.toFixed(0)} px)`);
      await touch('touchStart', [180, 440], [230, 460]);
      for (let i = 1; i <= 8; i++) { await touch('touchMove', [180 - i * 10, 440], [230 + i * 10, 460]); await page.waitForTimeout(16); }
      await touch('touchEnd');
      await page.waitForTimeout(100);
      const pinched = await opened();
      check(pinched.w > plain.w * 2, `two fingers enlarge (${pinched.w.toFixed(0)} px)`);
      await page.touchscreen.tap(200, 450);
      await page.waitForTimeout(700);
      const top = await page.evaluate(() => scrollY);
      await swipe(200, 450, 8, 190);
      await page.waitForTimeout(1000);
      check(await focus() === '3', `pulling it down closes it, the focus is on the photo shown last (${await focus()})`);
      check(Math.abs(await page.evaluate(() => scrollY) - top) < 896, 'and the page is there');
    } else {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(800);
      const second = await opened();
      for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
      const trapped = await page.evaluate(() => document.querySelector('.hb-viewer').contains(document.activeElement) || document.activeElement === document.body);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1000);
      check(second.n === 3 && trapped && await focus() === '3', `arrow keys, Tab and Escape work, the focus returns to the photo shown last (${second.n}, ${trapped}, ${await focus()})`);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(1100);
      await page.mouse.click(40, 420);
      await page.waitForTimeout(800);
      const third = await opened();
      check(third.n === 2, `Enter opens, the side of the window leads to the next one (${third.n})`);
      await page.mouse.click(720, 400);
      await page.waitForTimeout(700);
      const zoomed = await opened();
      await page.mouse.click(720, 400);
      await page.waitForTimeout(700);
      check(zoomed.w > third.w * 1.9 && Math.abs((await opened()).w - third.w) < 1, `a click enlarges and the next one goes back (${third.w.toFixed(0)}, ${zoomed.w.toFixed(0)} px)`);
      await page.locator('.hb-close').click();
      await page.waitForTimeout(1000);
      check(await focus() === String(third.n), `the button closes it (${await focus()})`);
    }
    check(await page.evaluate(() => !document.querySelector('.is-out') && !document.querySelector('.hb-slide')), 'nothing is left behind');

    // The mouse's companion
    if (phone) check(await page.evaluate(() => !document.querySelector('.hb-cursor') && !document.querySelector('.has-cursor')), 'no cursor without a mouse');
    else {
      const over = await thumb(1);
      await page.mouse.move(over.cx - 40, over.cy, { steps: 3 });
      await page.mouse.move(over.cx, over.cy, { steps: 3 });
      await page.waitForTimeout(1200);
      const cursor = await page.evaluate(() => {
        const r = document.querySelector('.hb-cursor b b').getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, as: document.querySelector('.hb-cursor').dataset.as, says: document.querySelector('.hb-cursor b b').textContent };
      });
      check(Math.hypot(cursor.x - over.cx, cursor.y - over.cy) < 1 && cursor.w > 80 && cursor.as === 'label' && cursor.says === '看', `the cursor has followed and is a label over photos (${cursor.says}, ${cursor.w.toFixed(0)} px)`);
    }

    // At rest
    await page.waitForTimeout(700);
    const idle = await page.evaluate(async () => {
      const { info } = window.__pw.rendererCtx.renderer;
      const [f, d] = [window.__frames, info.render.frame];
      await new Promise((r) => { setTimeout(r, 700); });
      return [window.__frames - f, info.render.frame - d, document.getAnimations().filter((a) => a.playState === 'running' && a.timeline === document.timeline && a.effect.target.closest('#content, #stage'))
        .map((a) => `${a.animationName || a.transitionProperty || 'script'} on ${a.effect.target.className?.baseVal ?? a.effect.target.className}`)];
    });
    check(!idle[0] && !idle[1] && !idle[2].length, `nothing runs while nothing happens (${idle[0]} frames, ${idle[1]} 3D pictures, animations: ${idle[2]})`);

    if (!phone) {
      for (const w of [340, 820, 1100, 2200]) {
        await page.setViewportSize({ width: w, height: 760 });
        await page.waitForTimeout(250);
        const [over, tall] = [await wide(), await page.evaluate(() => Math.max(...[...document.querySelectorAll('.hb-item .hb-shot')].map((e) => e.offsetHeight)))];
        if (over > 0 || (w >= 800 && tall > 700)) check(false, `${w} px wide: ${over} px too wide, photo ${tall} px tall`);
      }
      check(true, 'other window sizes looked at');
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    const words = await page.evaluate(async () => {
      const texts = (await import('/src/content/hasselblad/text.js')).default;
      window.__pw.settings.set('lang', 'en');
      await new Promise((r) => { setTimeout(r, 500); });
      return { h1: document.querySelector('.hb h1').textContent, back: document.querySelector('.hb-back').textContent, keys: Object.keys(texts.zh).join() === Object.keys(texts.en).join(), all: Object.values(texts).every((t) => Object.values(t).every(Boolean)), pages: document.querySelectorAll('.hb').length, foreign: /[一-鿿]/.test(document.querySelector('.hb').innerText) };
    });
    check(words.h1.startsWith('Photos') && words.back === 'Back to the camera' && words.keys && words.all && words.pages === 1 && !words.foreign, `English as well, completely (${words.h1}, ${words.back})`);
    check(await wide() === 0, 'also not too wide');
    await to(1.35, 1400);
    await shot('6-english');

    // Less motion: everything is there, without the movements.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await to(0.2, 500);
    const calm = await lead();
    const place2 = await thumb(1);
    if (phone) await page.touchscreen.tap(place2.cx, place2.cy);
    else await page.mouse.click(place2.cx, place2.cy);
    await page.waitForTimeout(400);
    const still = await opened();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    check(calm.away && still?.n === 1 && !(await opened()), 'works with less motion too');

    await to(3, 300);
    await page.locator('.hb-back').click();
    await page.waitForFunction(() => scrollY === 0 && window.__pw.scroll.p === 0, null, { timeout: 5000 }).catch(() => {});
    check(await page.evaluate(() => scrollY === 0), 'the last line leads back to the camera');
    await page.evaluate(() => window.__pw.app.switchTo('ipod'));
    await page.waitForFunction(() => document.querySelector('.ipod-list'), null, { timeout: 5000 }).catch(() => {});
    check(await page.evaluate(() => !document.querySelector('.hb, .hb-viewer, .hb-cursor')), 'the page leaves nothing behind');
  } catch (err) {
    check(false, `stopped: ${err.message.split('\n')[0]}`);
    await shot('stopped').catch(() => {});
  }
  check(!problems.size, `no errors in the console ${[...problems].join(' | ')}`);
  await context.close();
}

const started = Date.now();
let browser;
let server;
try {
  await makePhotos();
  if (wanted('desktop') || wanted('phone')) {
    server = await createServer({ server: { port: 5314, hmr: false, watch: null }, logLevel: 'error', plugins: [plugin] });
    await server.listen();
    const base = server.resolvedUrls.local[0];
    browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
    await Promise.all(['desktop', 'phone'].filter(wanted).map(async (form) => {
      await visit(browser, base, form, null);
      await visit(browser, base, form, read());
    }));
  }
} finally {
  await browser?.close();
  await server?.close();
  rmSync(DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
for (const { name, out } of results) console.log(`\n== ${name}\n${out.join('\n')}`);
console.log(`\n${failed ? `${failed} failed` : 'all passed'} in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(failed ? 1 : 0);
