// Usage: node tools/test/ndsl.mjs [--only desktop,mobile,covers] [--part shelf | boxes | boxes1 | boxes2] [--shots <dir>]
// boxes: opens every format; boxes1 and boxes2 are its halves. shelf: everything else. Without --part both, one after the other.
// The DS Lite's library: categories in step on the device, the stage and the page; every format opened; the empty shelf;
// both languages; and tools/content/covers.mjs against a mock server (never the real SteamGridDB).
// The page gets a list of its own with one item of every format, so the owner's list does not matter here.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttp } from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';
import { FORMATS } from '../../src/content/ndsl/formats.js';

sharp.cache(false); // it would keep files open, and Windows then refuses to delete them
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const shots = opt('shots', '.tmp/shots-ndsl');
mkdirSync(shots, { recursive: true });
const [, part, half] = /^(\D*)(\d?)$/.exec(opt('part', ''));
const wanted = (n) => !opt('only') || opt('only').split(',').includes(n);

const MUSIC = ['cd', 'vinyl', 'cassette'];
const FILMS = ['bluray', 'uhd', 'dvd'];
const GAMES = Object.keys(FORMATS).filter((f) => !MUSIC.includes(f) && !FILMS.includes(f));
const make = (list) => list.map((format, i) => ({
  id: `t-${format}`, title: { zh: `测试 ${i + 1}`, en: `Test ${i + 1}` }, format, year: 2000 + i, rating: (i % 10) / 2 + 0.5, ...(i % 2 && { note: '一句话。' }),
}));
const LIBRARY = { anime: [], films: make(FILMS), games: make(GAMES), music: make(MUSIC) };
Object.assign(LIBRARY.games[1], { title: { zh: '名字特别长的一个测试条目，看看会不会挤坏版面', en: 'A Test Entry With a Remarkably Long Name to See Whether Anything Breaks' }, by: '某个工作室', note: '很长的一段感想。'.repeat(24) });
LIBRARY.games.find((g) => g.format === 'digital').platform = 'switch';
LIBRARY.music[0].title = '<b>"&quot;';
const COVERS = { 't-ps5': { v: 'abc', grid: 1, author: 'Some <b>body' }, 't-steam': { v: 'abc', steam: 620 }, 't-gba': { v: 'abc', box: 'Some_Console' }, 't-ps2': { v: 'abc', box: 'Some_Console' }, 't-dc': { v: 'abc', box: 'Some_Console' } };
for (const id of Object.keys(COVERS)) Object.assign(LIBRARY.games.find((g) => g.id === id), { genre: { zh: '解谜', en: 'Puzzle' }, about: { zh: '一句介绍。', en: 'One sentence.' } });

async function browserRuns(names) {
  const picture = await sharp({ create: { width: 560, height: 840, channels: 3, background: '#7a4' } }).webp().toBuffer();
  const server = await createServer({
    server: { port: part === 'boxes' ? 5322 + Number(half) : 5312, strictPort: true, hmr: false, watch: null },
    logLevel: 'error',
    plugins: [{
      name: 'pw-test-hooks',
      enforce: 'pre',
      load(id) {
        if (/ndsl[\\/]library\.json/.test(id)) return JSON.stringify(LIBRARY);
        if (/ndsl[\\/]covers\.json/.test(id)) return JSON.stringify(COVERS);
        return null;
      },
      transform(code, id) {
        if (!id.endsWith('/src/main.js')) return null;
        return `${code}\nwindow.__pw = { app, scroll, bus, camera, rendererCtx, config, carousel, screenLayer, settings, page, glide, THREE: await import('three') };`;
      },
      configureServer(s) {
        s.middlewares.use('/covers', (req, res) => { res.setHeader('Content-Type', 'image/webp'); res.end(picture); });
      },
    }],
  });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  const results = await Promise.all(names.map((n) => run(n, browser, server.resolvedUrls.local[0])));
  await browser.close();
  await server.close();
  return results;
}

async function run(name, browser, base) {
  const mobile = name === 'mobile';
  const out = [];
  let failed = 0;
  const check = (ok, msg) => { if (!ok) failed++; out.push(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
  const context = await browser.newContext(mobile
    ? { viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'zh-CN' }
    : { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.setDefaultNavigationTimeout(20000); // the first page waits for Vite to prepare everything
  await page.addInitScript(() => {
    localStorage.setItem('pw.guide', 'sd');
    window.__moving = () => document.getAnimations().filter((a) => a.playState === 'running' && a.timeline instanceof DocumentTimeline && a.effect.target.closest('.nds')).length;
  });
  const problems = new Set();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && problems.add(`${m.type()}: ${m.text().slice(0, 220)}`));
  page.on('pageerror', (e) => problems.add(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.add(`HTTP ${r.status()} ${r.url()}`));
  page.on('request', (r) => !r.url().startsWith(base) && !/^(data|blob):/.test(r.url()) && problems.add(`outside request ${r.url()}`));

  const cdp = await context.newCDPSession(page);
  const shot = (label, options) => page.screenshot({ path: `${shots}/${name}-${label}.jpg`, type: 'jpeg', quality: 82, scale: 'css', ...options });
  const scrollP = async (p) => {
    await page.evaluate((v) => window.scrollTo(0, v < 1 ? window.__pw.scroll.distance * v : document.getElementById('spacer').offsetHeight - innerHeight), p);
    await page.waitForFunction((v) => Math.abs(window.__pw.scroll.p - v) < 0.004, p);
    await page.waitForTimeout(450);
  };
  const tap = (target) => (mobile ? target.tap() : target.click());
  const calm = async () => {
    await page.waitForFunction(() => !window.__moving());
    await page.waitForTimeout(420);
  };
  /** The chosen category in all four places: device, stage, bar, shelf. */
  const state = () => page.evaluate(() => {
    const pressed = (q) => [...document.querySelectorAll(`${q} .nds-choice`)].findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    return [window.__pw.app.getCurrent().instance.library.selected, pressed('.nds-stage'), pressed('.nds-bar'),
      ['动漫', '电影', '游戏', '音乐', 'ANIME', 'FILMS', 'GAMES', 'MUSIC'].indexOf(document.querySelector('.nds-head .sr-only').textContent) % 4].join();
  });
  const inStep = async (want, how) => {
    await calm();
    const s = await state();
    check(s === [want, want, want, want].join(), `${how}: ${want} everywhere (${s})`);
  };
  const overflow = async (where) => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, window.visualViewport.scale]);
    check(w[0] <= w[1] && w[2] === 1 && w[1] === (mobile ? 414 : 1440), `no sideways overflow ${where} (${w})`);
  };
  const lowerScreen = (col, row) => page.evaluate(([c, r]) => {
    const { app, camera, THREE } = window.__pw;
    const o = app.getRoot().getObjectByName('screen_bottom');
    const { min, max } = o.geometry.boundingBox;
    const v = new THREE.Vector3(min.x + (max.x - min.x) * c, max.y - (max.y - min.y) * r, (min.z + max.z) / 2).applyMatrix4(o.matrixWorld).project(camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }, [col, row]);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });

  /** Every format, opened. */
  const everyBox = async () => {
    const cells = [];
    const middle = Math.ceil(GAMES.length / 2) + 3;
    const parts = [[2, GAMES, GAMES.slice(0, middle)], [2, GAMES, GAMES.slice(middle)], [1, FILMS, FILMS], [3, MUSIC, MUSIC]];
    for (const [category, all, formats] of parts.filter((_, i) => !half || (half === '1') === (i === 0))) {
      await page.evaluate((c) => window.__pw.app.getCurrent().instance.library.select(c), category);
      await page.waitForFunction((n) => document.querySelectorAll('.nds-pick').length === n, all.length);
      await calm();
      for (const format of formats) {
        const button = page.locator(`[data-id="t-${format}"]`);
        await button.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForFunction((id) => document.querySelector(`[data-id="${id}"] .nds-face`), `t-${format}`);
        await tap(button);
        await page.waitForSelector('.nds-item.is-open');
        await page.waitForTimeout(620);
        const seen = await page.evaluate(() => {
          const q = (s) => document.querySelector(`.nds-item ${s}`)?.getBoundingClientRect();
          const [front, media, hand] = [q('.is-front'), q('.nds-media'), q('.nds-hand')];
          const shown = media && document.elementsFromPoint(media.left + media.width / 2, media.top + media.height * 0.3).some((e) => e.closest('.nds-hand'));
          const parts = [front, media].filter(Boolean);
          return { inside: parts.every((r) => r.left > -2 && r.right < innerWidth + 2 && r.top > -2 && r.bottom < innerHeight), size: Math.max(...parts.map((r) => r.height)), shown: media ? shown : true, media: Boolean(media), h: hand.height };
        });
        // The platform's name fits its band. offsetWidth and the like leave out how the box is turned.
        seen.cut = await page.evaluate(() => [...document.querySelectorAll('.nds-item .is-front :is(.nds-strip, .nds-badge) > *')].some((e) => {
          const [long, thick] = e.classList.contains('is-tall') ? ['clientHeight', 'clientWidth'] : ['clientWidth', 'clientHeight'];
          return e.offsetWidth > e.parentElement[long] || e.offsetHeight > e.parentElement[thick];
        }));
        const good = seen.inside && seen.size > 120 && seen.shown && !seen.cut && seen.media === Boolean(FORMATS[format].media);
        if (!good) check(false, `${format} opens properly (${JSON.stringify(seen)})`);
        else out.push(`ok    ${format} opens`);
        cells.push(await sharp(await page.screenshot({ scale: 'css' })).resize({ width: mobile ? 207 : 480 }).toBuffer({ resolveWithObject: true }));
        await page.keyboard.press('Escape');
        await page.waitForSelector('.nds-item', { state: 'detached' });
      }
    }
    const [cw, ch] = [cells[0].info.width, cells[0].info.height];
    const cols = mobile ? 8 : 5;
    await sharp({ create: { width: cols * cw, height: Math.ceil(cells.length / cols) * ch, channels: 3, background: '#222' } })
      .composite(cells.map((c, i) => ({ input: c.data, left: (i % cols) * cw, top: Math.floor(i / cols) * ch }))).jpeg({ quality: 82 }).toFile(`${shots}/${name}-formats${half}.jpg`);
    if (half !== '2') {
      // Where a picture is from decides its credit, and whether the box needs a band of its own.
      const credits = { 't-ps5': ['封面：Some <b>body · SteamGridDB', 'https://www.steamgriddb.com/grid/1', true], 't-steam': ['封面：Steam', 'https://store.steampowered.com/app/620/', false], 't-gba': ['盒子扫描：libretro-thumbnails', 'https://github.com/libretro-thumbnails/Some_Console', false], 't-ps2': ['盒子扫描：libretro-thumbnails', 'https://github.com/libretro-thumbnails/Some_Console', false], 't-dc': ['盒子扫描：libretro-thumbnails', 'https://github.com/libretro-thumbnails/Some_Console', true] };
      await page.evaluate(() => window.__pw.app.getCurrent().instance.library.select(2));
      await page.waitForFunction((n) => document.querySelectorAll('.nds-pick').length === n, GAMES.length);
      await calm();
      for (const [id, want] of Object.entries(credits)) {
        const button = page.locator(`[data-id="${id}"]`);
        await button.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await page.waitForFunction((v) => document.querySelector(`[data-id="${v}"] .nds-face`), id);
        const small = await button.evaluate((el) => el.querySelector('.is-front img').src.includes('-s.webp'));
        await tap(button);
        await page.waitForSelector('.nds-item.is-open');
        const got = await page.evaluate(() => {
          const a = document.querySelector('.nds-credit a');
          return [a.textContent, a.href, Boolean(document.querySelector('.nds-item .is-front :is(.nds-strip, .nds-badge)')), document.querySelector('.nds-about').textContent, document.querySelector('.nds-info').textContent.includes('解谜'), document.querySelector('.nds-item .is-front img').src.includes('-s.webp')];
        });
        check(small && JSON.stringify(got) === JSON.stringify([...want, '一句介绍。', true, false]), `${id}: credit, band, description, genre, large picture (${JSON.stringify(got)})`);
        await page.keyboard.press('Escape');
        await page.waitForSelector('.nds-item', { state: 'detached' });
      }
    }
    if (half !== '1') check(await page.evaluate(() => document.querySelector('[data-id="t-cd"] b').textContent) === '<b>"&quot;', 'titles are shown as written, not as HTML');
  };

  const walk = async () => {
    await page.goto(`${base}?real${mobile ? '&pan=1' : ''}`);
    await page.waitForFunction(() => window.__pw?.app.getCurrentId() === 'ipod' && document.getElementById('loading').hidden, null, { timeout: 20000 });
    await page.evaluate(() => window.__pw.app.switchTo('ndsl'));
    await page.waitForFunction(() => window.__pw.app.getCurrentId() === 'ndsl' && !window.__pw.carousel.active && document.querySelector('.nds-shelf'), null, { timeout: 20000 });
    if (part === 'boxes') { await everyBox(); return; }

    // On the device: tapping a category on the lower screen
    await scrollP(0.5);
    for (const [col, row, want] of [[0.75, 0.57, 3], [0.25, 0.25, 0], [0.75, 0.25, 1], [0.25, 0.57, 2]]) {
      const at = await lowerScreen(col, row);
      if (mobile) await page.touchscreen.tap(...at);
      else await page.mouse.click(...at);
      if (want === 2 || want === 3) await inStep(want, 'tap on the lower screen');
      else await page.waitForTimeout(120);
    }
    await shot('device');
    /** The palette everywhere: page, screen, what is stored, the buttons. */
    const palette = () => page.evaluate(() => {
      const { dataset, style } = document.documentElement;
      const { screen } = window.__pw.app.getCurrent().instance;
      return [dataset.palette, localStorage.getItem('pw.palette') ?? '1', document.querySelector('.nds-palettes [aria-pressed="true"]').dataset.paletteId, screen.bg, document.getElementById('content').style.getPropertyValue('--bg'), document.querySelector('.nds').style.getPropertyValue('--pink')].join();
    });
    const [ONE, TWO] = [['1', '#6a45ff'], ['2', '#f9a9bc']].map(([id, c]) => [id, id, id, c, c, c].join());
    check(await palette() === ONE, `the first palette at first (${await palette()})`);
    for (const [col, want] of [[0.75, TWO], [0.25, ONE], [0.75, TWO]]) {
      const at = await lowerScreen(col, 0.87);
      if (mobile) await page.touchscreen.tap(...at);
      else await page.mouse.click(...at);
      await calm();
      const got = await palette();
      check(got === want && (await state()).startsWith('2'), `a tap on a palette on the lower screen changes the colours, not the category (${got})`);
    }
    await shot('device-two');
    const from = await lowerScreen(0.75, 0.57);
    if (mobile) {
      const y = await page.evaluate(() => scrollY);
      await touch('touchStart', [{ x: from[0], y: from[1] }]);
      for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: from[0], y: from[1] - i * 12 }]); await page.waitForTimeout(16); }
      await touch('touchEnd', []);
      // It rolls on for a while (core/pan.js).
      await page.waitForFunction(() => { const was = window.__y; window.__y = scrollY; return was === scrollY; }, null, { polling: 150 });
      check(await page.evaluate(() => scrollY) > y + 30 && (await state()).startsWith('2'), 'a swipe over the lower screen scrolls and chooses nothing');
    } else {
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(from[0] + 30, from[1]);
      await page.mouse.up();
      await page.waitForTimeout(100);
      check((await state()).startsWith('2'), 'a drag over the lower screen chooses nothing');
    }
    const count = await page.evaluate(() => window.__pw.app.getCurrent().instance.library.selected);
    check(count === 2, 'the choice is still there');

    // On the stage
    await scrollP(1);
    await calm();
    await shot('stage');
    await overflow('on the stage');
    await tap(page.locator('.nds-stage .nds-choice').nth(1));
    await inStep(1, 'chosen on the stage');
    const fits = await page.evaluate(() => [...document.querySelectorAll('.nds-stage button')].map((b) => b.getBoundingClientRect()).every((r) => r.left >= 0 && r.right <= innerWidth && r.top >= 60 && r.bottom <= innerHeight));
    check(fits, 'every button of the stage is inside the window and below the logo');
    const covered = await page.evaluate(() => [...document.querySelectorAll('.nds-stage button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') !== b;
    }).map((b) => b.textContent.trim()));
    check(covered.length === 0, `no button of the stage lies under something else (${covered})`);
    await shot('stage-two');
    await tap(page.locator('[data-palette-id="1"]'));
    await calm();
    check(await palette() === ONE, `the buttons on the page change the colours, too (${await palette()})`);
    // A new title comes in as layers. Where they come to rest, the canvas below must have the very same picture.
    const raw = async () => sharp(await page.screenshot({ scale: 'device' })).removeAlpha().raw().toBuffer();
    await page.evaluate(() => {
      const { library } = window.__pw.app.getCurrent().instance;
      const { setBare } = library;
      window.__bare = [];
      library.setBare = (on) => { window.__bare.push(on); setBare(on); };
      library.select(3);
    });
    await page.waitForTimeout(400);
    const layers = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.nds-title canvas')];
      const moving = document.getAnimations().filter((a) => a.effect.target.closest('.nds-title'));
      for (const a of moving) { a.pause(); a.currentTime = a.effect.getComputedTiming().endTime; }
      window.__finish = () => moving.forEach((a) => a.finish());
      return list.length;
    });
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || !(a.timeline instanceof DocumentTimeline) || !a.effect.target.closest('.nds')));
    const asLayers = await raw();
    await page.evaluate(() => window.__finish());
    await page.waitForFunction(() => !document.querySelector('.nds-title canvas'));
    const asCanvas = await raw();
    const off = asLayers.reduce((n, v, i) => n + (Math.abs(v - asCanvas[i]) > 40), 0);
    check(layers >= 6 && off < asCanvas.length * 0.0004, `a new title: ${layers} layers land on the pixel (${off} differ)`);
    check(await page.evaluate(() => window.__bare.join()) === 'true,false', 'meanwhile the large canvas is painted twice, not in every frame');

    // Going back, the menu leaves while the screen still stands; who stays after all gets it back.
    const watch = (to, ms) => page.evaluate(([y, t]) => new Promise((done) => {
      const seen = { out: false, held: true };
      const start = performance.now();
      window.scrollTo(0, y < 0 ? window.__pw.scroll.distance : y);
      const f = () => {
        const isIn = document.querySelector('.nds-stage').classList.contains('is-in');
        const { p } = window.__pw.scroll;
        if (!isIn && p === 1) seen.out = true;
        if (isIn && p < 0.985) seen.held = false;
        if (performance.now() - start < t) requestAnimationFrame(f);
        else done({ ...seen, isIn, p });
      };
      f();
    }), [to, ms]);
    const stays = await watch(-1, 1500);
    check(stays.out && stays.isIn && stays.p === 1, `turning back sends the menu out, staying brings it back (${JSON.stringify(stays)})`);
    await scrollP(1);
    await calm();
    const leaves = await watch(0, 2200);
    check(leaves.out && leaves.held && !leaves.isIn && leaves.p === 0, `on the way out it is gone before the camera moves (${JSON.stringify(leaves)})`);
    await scrollP(1);
    await calm();
    await tap(page.locator('.nds-stage .nds-choice').nth(1));
    await calm();
    const frames = () => page.evaluate(() => [window.__pw.rendererCtx.renderer.info.render.frame, window.__moving()].join());
    const still = await frames();
    await page.waitForTimeout(500);
    check(await frames() === still && still.endsWith(',0'), `the stage is still when idle (${still})`);
    await tap(page.locator('.nds-down'));
    await page.waitForFunction(() => document.querySelector('.nds-page').getBoundingClientRect().top < 5);
    await page.waitForTimeout(300);

    // On the page
    await tap(page.locator('.nds-bar .nds-choice').nth(2));
    await inStep(2, 'chosen on the page');
    check(await page.locator('.nds-pick').count() === GAMES.length, `the shelf holds all ${GAMES.length} games`);
    await shot('shelf');
    await overflow('on the shelf');
    const built = await page.evaluate(() => [document.querySelectorAll('.nds-row[data-built]').length, document.querySelectorAll('.nds-row').length]);
    check(!mobile || built[0] < built[1], `only rows near the window are built (${built.join(' of ')})`);
    const far = await page.evaluate(() => [...document.querySelectorAll('ul.nds-row')].filter((row) => Boolean(row.dataset.built) === [...row.querySelectorAll('.nds-tag')].some((t) => t.getAttribute('hidden') === 'until-found')).length);
    check(far === 0, 'names far away are not drawn but can still be searched for, those near are drawn');
    const wide = await page.evaluate(() => {
      const list = [...document.querySelectorAll('.nds-row[data-built] .nds-pick')].map((b) => [b.dataset.id, b.getBoundingClientRect(), b.querySelector('.is-front').getBoundingClientRect()]);
      return list.filter(([, b, o]) => o.left < b.left - 4 || o.right > b.right + 4 || o.height < 40).map(([id]) => id);
    });
    check(wide.length === 0, `every object fits its place on the shelf (${wide.join() || 'all'})`);
    // One console at a time. Its name stands there in full, and both regions' boxes count as the same console.
    const chip = (id) => page.locator(`[data-platform="${id}"]`);
    const there = () => page.evaluate(() => [...document.querySelectorAll('.nds-pick')].map((e) => e.dataset.id.slice(2)).join());
    const consoles = await page.evaluate(() => [...document.querySelectorAll('.nds-platforms button')].map((e) => [e.querySelector('span').firstChild.data, Number(e.querySelector('b').textContent)]));
    const full = ['全部', 'Family Computer', 'Super Nintendo Entertainment System', 'PlayStation', 'PlayStation 2', 'PlayStation 3', 'PlayStation Portable', 'Sega Saturn', 'Sega Mega Drive', 'Sega Dreamcast'];
    check(full.every((n) => consoles.some(([m]) => m === n)) && !consoles.some(([n]) => /日版|早期|数字版/.test(n)) && new Set(consoles.map(([n]) => n)).size === consoles.length, `the consoles are named in full, each once (${consoles.length - 1})`);
    check(consoles[0][1] === GAMES.length && consoles.slice(1).reduce((n, [, v]) => n + v, 0) === GAMES.length, 'every game belongs to one of them');
    await page.evaluate(() => window.scrollTo({ top: document.querySelector('.nds-shelf').getBoundingClientRect().top + scrollY - 60, behavior: 'instant' }));
    await calm();
    const at = await page.evaluate(() => scrollY);
    for (const [id, want] of [['ps1', 'ps1,ps1-jp'], ['switch', 'switch,digital'], ['dc', 'dc,dc-jp']]) {
      await tap(chip(id));
      await page.waitForFunction((n) => document.querySelectorAll('.nds-pick').length === n, want.split(',').length);
      await calm();
      const now = await page.evaluate(() => {
        const on = document.querySelectorAll('.nds-platforms [aria-pressed="true"]');
        const { left, right } = on[0].getBoundingClientRect();
        return { on: on.length, id: on[0].dataset.platform, seen: left >= 0 && right <= innerWidth, n: parseInt(document.querySelector('.nds-head p').textContent, 10), y: scrollY, up: [...document.querySelectorAll('.nds-stand')].every((e) => getComputedStyle(e).opacity === '1') };
      });
      check(await there() === want && now.on === 1 && now.id === id && now.seen && now.n === want.split(',').length && now.y === at && now.up, `only ${id}: ${await there()} (${JSON.stringify(now)}, was at ${at})`);
    }
    if (mobile) {
      const strip = () => page.evaluate(() => { const on = document.querySelector('.nds-platforms [aria-pressed="true"]'); return [on.parentElement.scrollLeft, scrollY, on.dataset.platform]; });
      const was = await strip();
      const y = await page.evaluate(() => { const { top, height } = document.querySelector('.nds-platforms [aria-pressed="true"]').parentElement.getBoundingClientRect(); return top + height / 2; });
      await touch('touchStart', [{ x: 120, y }]);
      for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: 120 + i * 20, y: y + i }]); await page.waitForTimeout(16); }
      await touch('touchEnd', []);
      await page.waitForTimeout(300);
      const is = await strip();
      check(is[0] < was[0] - 100 && is[1] === was[1] && is[2] === was[2], `a finger pushes a maker's strip of consoles along and chooses nothing (${was} / ${is})`);
    }
    await shot('platform');
    await overflow('with one console');
    await page.evaluate(() => { for (const id of ['ps2', 'psp', 'saturn', 'md']) document.querySelector(`[data-platform="${id}"]`).click(); });
    await page.waitForTimeout(400);
    check(await there() === 'md,md-jp', `four quick choices: the last one counts (${await there()})`);
    if (!mobile) {
      await page.setViewportSize({ width: 1000, height: 900 });
      await page.waitForFunction(() => document.querySelector('.nds-shelf').style.getPropertyValue('--columns') === '4');
      check(await there() === 'md,md-jp', 'another width keeps the choice');
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector('.nds-shelf').style.getPropertyValue('--columns') === '5');
    }
    await tap(chip(''));
    await page.waitForFunction((n) => document.querySelectorAll('.nds-pick').length === n, GAMES.length);
    await calm();
    check(await page.locator('.nds-row.is-kept').count() === 0, 'all of them again');

    // Down the page: the bar stays, and moves up when the logo leaves
    await page.evaluate(() => scrollBy(0, 300));
    await page.waitForTimeout(500);
    const barTop = await page.evaluate(() => document.querySelector('.nds-bar').getBoundingClientRect().top);
    check(barTop >= 0 && barTop < 40, `the bar takes the logo's place on the way down (${barTop.toFixed(0)} px)`);
    await page.evaluate(() => scrollBy(0, -40));
    await page.waitForTimeout(500);
    const barBack = await page.evaluate(() => [document.querySelector('.nds-bar').getBoundingClientRect().top, document.getElementById('logo').getBoundingClientRect().bottom]);
    check(barBack[0] >= 60 && barBack[0] >= barBack[1] - 6, `and makes room for it on the way up (${barBack.map((v) => v.toFixed(0))})`);

    // An item, by hand
    const first = page.locator('[data-id="t-switch"]');
    await tap(first);
    await page.waitForSelector('.nds-item.is-open');
    await page.waitForTimeout(700);
    await shot('item');
    const y0 = await page.evaluate(() => scrollY);
    await tap(page.locator('.nds-item .nds-obj'));
    check(await page.locator('.nds-item.is-open').count() === 0, 'a tap on the opened case shuts it');
    await tap(page.locator('.nds-item .nds-obj'));
    check(await page.locator('.nds-item.is-open').count() === 1, 'and opens it again');
    await page.waitForTimeout(500);
    const b = await page.locator('.nds-item .nds-obj').boundingBox();
    const mid = [b.x + b.width / 2, b.y + b.height / 2];
    const turned = () => page.evaluate(() => document.querySelector('.nds-flight').style.transform);
    if (mobile) {
      await touch('touchStart', [{ x: mid[0], y: mid[1] }]);
      for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: mid[0] + i * 14, y: mid[1] + i * 5 }]); await page.waitForTimeout(16); }
    } else {
      await page.mouse.move(...mid);
      await page.mouse.down();
      await page.mouse.move(mid[0] + 70, mid[1] + 25, { steps: 5 });
    }
    const angle = await turned();
    if (mobile) await touch('touchEnd', []); else await page.mouse.up();
    await page.waitForTimeout(400);
    check(/rotateY\(1\d|rotateY\(\d\d/.test(angle) && await turned() === '' && await page.locator('.nds-item.is-open').count() === 1, `the object turns with the hand and swings back (${angle})`);
    if (!mobile) { await page.mouse.move(400, 40); await page.mouse.wheel(0, 400); await page.waitForTimeout(150); }
    check(await page.evaluate(() => scrollY) === y0, 'the page behind stays where it is');
    await tap(page.locator('.nds-back'));
    await page.waitForSelector('.nds-item', { state: 'detached' });
    check(await page.evaluate(() => document.activeElement?.dataset.id) === 't-switch', 'putting it back returns the focus');
    // By keyboard
    await page.locator('[data-id="t-switch2"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('.nds-item.is-open');
    await page.waitForTimeout(700);
    await shot('item-long');
    const info = await page.evaluate(() => { const i = document.querySelector('.nds-info'); const r = i.getBoundingClientRect(); return [i.scrollWidth <= i.clientWidth + 1, r.bottom <= innerHeight + 1, i.scrollHeight > i.clientHeight]; });
    check(info[0] && info[1], `a long text stays inside its column (${info})`);
    const inside = [];
    for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      inside.push(await page.evaluate(() => (document.activeElement.closest('.nds-item') ? document.activeElement.className || document.activeElement.tagName : 'OUTSIDE')));
    }
    check(!inside.includes('OUTSIDE') && new Set(inside).size > 1, `Tab goes round inside the opened item (${inside})`);
    // It leaves at once, and nothing holds up its landing.
    const leaving = await page.evaluate(() => new Promise((done) => {
      const flight = document.querySelector('.nds-flight');
      document.querySelector('.nds-back').click();
      const at = performance.now();
      const moves = flight.getAnimations().some((a) => a instanceof Animation && a.effect.getTiming().duration > 300) && getComputedStyle(flight).visibility === 'visible'; // no other page's style hides it
      const look = () => (flight.isConnected ? requestAnimationFrame(look) : done([moves, Math.round(performance.now() - at)]));
      look();
    }));
    check(leaving[0] && leaving[1] < 900, `it flies back at once, in full view (${leaving})`);
    check(await page.evaluate(() => document.activeElement?.dataset.id) === 't-switch2', 'and gives the focus back');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.nds-item.is-open');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.nds-item', { state: 'detached' });
    check(await page.evaluate(() => document.activeElement?.dataset.id) === 't-switch2', 'Escape puts it back and returns the focus');
    // Pressed twice at once, and Escape while it is still opening
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.nds-item', { state: 'detached' });
    check(await page.evaluate(() => [...document.querySelectorAll('.nds-obj')].every((o) => o.style.visibility === '')), 'nothing is missing on the shelf after a hasty Escape');

    if (part !== 'shelf') await everyBox();

    // An empty category, and quick changes of mind
    for (const i of [0, 1, 2, 3, 0]) { await page.locator('.nds-bar .nds-choice').nth(i).click({ force: true }); await page.waitForTimeout(40); }
    await inStep(0, 'five quick changes');
    check(await page.locator('.nds-empty').isVisible() && await page.locator('.nds-wipe').isHidden(), 'the empty shelf says so');
    await shot('empty');

    // English: rebuilt, with the same category
    await page.evaluate(() => window.__pw.app.getCurrent().instance.library.select(2));
    await calm();
    // Every name fits on its bar, chosen or not, on the stage and above the shelf.
    const tooWide = () => page.evaluate(() => [...document.querySelectorAll('.nds-choice')].flatMap((c) => {
      const plain = c.querySelector('.nds-plain');
      const used = [...plain.children].reduce((n, k) => n + (k.getClientRects().length ? k.offsetWidth : 0), 0);
      const over = [used - c.offsetWidth, c.querySelector('.nds-cut').offsetWidth - c.offsetWidth * 1.08];
      return Math.max(...over) > 0 ? [`${c.ariaLabel} by ${Math.max(...over).toFixed(0)} px`] : [];
    }).join());
    check(await tooWide() === '', `the names fit their bars (${await tooWide()})`);
    // Held at the top, the bar has ink behind it, down to below its own edge: nothing mixes with the names.
    const backed = () => page.evaluate(() => {
      const bar = document.querySelector('.nds-bar');
      const ink = getComputedStyle(bar, '::before');
      return `${bar.classList.contains('is-stuck')},${Number(ink.opacity) > 0.01},${new DOMMatrix(ink.transform === 'none' ? '' : ink.transform).f === 0}`;
    });
    await page.evaluate(() => document.querySelector('.nds-page').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(700);
    const before = await backed();
    await page.evaluate(() => window.scrollBy(0, 220));
    await page.waitForTimeout(900);
    check(before === 'false,false,false' && await backed() === 'true,true,true', `ink runs down behind the bar once it is held at the top (${before} / ${await backed()})`);
    await shot('bar-stuck');
    // Straight there from above, as after a quick flick
    await scrollP(1);
    await page.evaluate(() => window.scrollTo(0, document.querySelector('.nds-page').getBoundingClientRect().top + scrollY + 220));
    await page.waitForTimeout(900);
    check(await backed() === 'true,true,true', `also after a jump (${await backed()})`);
    await page.evaluate(() => document.querySelector('.nds-page').scrollIntoView({ behavior: 'instant' }));
    await calm();
    await page.evaluate(() => window.__pw.settings.set('lang', 'en'));
    await page.waitForFunction(() => document.querySelector('.nds-head .sr-only')?.textContent === 'GAMES');
    await inStep(2, 'after a change of language');
    const chinese = await page.evaluate(() => document.getElementById('content').innerText.match(/[\u4e00-\u9fff]+/g)?.join() ?? '');
    check(chinese === '', `no Chinese is left in English (${chinese})`);
    await overflow('in English');
    check(await tooWide() === '', `the names fit their bars in English (${await tooWide()})`);
    await shot('shelf-en');
    await scrollP(1);
    await calm();
    await shot('stage-en');
    await overflow('on the stage in English');

    // Reduced motion: no flights, no wipes
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => document.querySelector('.nds-page').scrollIntoView({ behavior: 'instant' }));
    await page.waitForTimeout(200);
    await tap(page.locator('.nds-bar .nds-choice').nth(1));
    await page.waitForTimeout(80);
    check(await state() === '1,1,1,1', 'reduced motion changes the shelf at once');
    await tap(page.locator('.nds-bar .nds-choice').nth(2));
    await page.waitForTimeout(80);
    await tap(page.locator('[data-platform="psp"]'));
    check(await page.evaluate(() => [...document.querySelectorAll('.nds-pick')].map((e) => e.dataset.id).join()) === 't-psp', 'and the console');
    await tap(page.locator('.nds-pick').first());
    check(await page.locator('.nds-item.is-open').count() === 1, 'and opens at once');
    await page.keyboard.press('Escape');
    check(await page.locator('.nds-item').count() === 0, 'and shuts at once');

    // Leaving with an item in the hand takes everything along
    await tap(page.locator('.nds-pick').first());
    await page.evaluate(() => { window.__pw.scroll.reset(); return window.__pw.app.switchTo('ipod'); });
    await page.waitForFunction(() => !document.querySelector('.nds, .nds-item'));
    check(true, 'the page cleans up after itself');
  };
  try {
    await walk();
  } catch (e) {
    check(false, `run aborted: ${e.message.split('\n').slice(0, 3).join(' ')}`);
    await shot('aborted').catch(() => {});
  }
  check(problems.size === 0, `no console errors, no outside requests${[...problems].map((p) => `\n        ${p}`).join('')}`);
  await context.close();
  return { name, out, failed };
}

/** tools/content/covers.mjs in a folder of its own, against a stand-in for SteamGridDB. */
async function coversRun() {
  const out = [];
  let failed = 0;
  const check = (ok, msg) => { if (!ok) failed++; out.push(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
  const root = path.resolve('.tmp/covers-test');
  const KEY = 'not-a-real-key-123';
  rmSync(root, { recursive: true, force: true });
  mkdirSync(path.join(root, 'src/content/ndsl'), { recursive: true });
  mkdirSync(path.join(root, 'assets-src/covers'), { recursive: true });
  const listFile = path.join(root, 'src/content/ndsl/library.json');
  const indexFile = path.join(root, 'src/content/ndsl/covers.json');
  const put = (list) => writeFileSync(listFile, JSON.stringify({ anime: [], films: [], games: [], music: [], ...list }));

  const asked = [];
  const web = [];
  let mode = 'ok';
  const tall = await sharp({ create: { width: 600, height: 900, channels: 3, background: '#a33' } }).png().toBuffer();
  const flat = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: '#33a' } }).jpeg().toBuffer();
  const mock = createHttp((req, res) => {
    const url = new URL(req.url, 'http://x');
    const send = (code, data, head = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...head }); res.end(JSON.stringify(data)); };
    if (url.pathname.startsWith('/IStoreBrowseService/')) return send(200, { response: { store_items: JSON.parse(url.searchParams.get('input_json')).ids.filter(({ appid }) => appid === 620).map(({ appid }) => ({ id: appid, assets: { library_capsule: 'up.jpg', asset_url_format: `steam/apps/${appid}/\${FILENAME}?t=1` } })) } });
    if (/^\/(store_item_assets|libretro-thumbnails)\//.test(url.pathname)) {
      web.push(decodeURIComponent(url.pathname));
      if (web.at(-1).endsWith('/Alias.png')) res.end('Real (Japan).png');
      else res.end(tall);
      return;
    }
    if (url.pathname.startsWith('/img/')) { res.end(url.pathname.includes('square') ? flat : tall); return; }
    asked.push(url.pathname + url.search);
    if (req.headers.authorization !== `Bearer ${KEY}`) return send(401, { success: false, errors: ['no'] });
    if (mode === 'limit') return send(429, { success: false }, { 'Retry-After': '120' });
    const host = `http://localhost:${mock.address().port}`;
    if (url.pathname.startsWith('/search/autocomplete/')) {
      const term = decodeURIComponent(url.pathname.split('/').pop());
      return send(200, { success: true, data: term === 'Nothing' ? [] : [{ id: 11, name: `${term} Deluxe` }, { id: 12, name: term }] });
    }
    const square = url.searchParams.get('dimensions').includes('1024x1024');
    if (url.pathname === '/grids/game/99' && !square) return send(200, { success: true, data: [] });
    return send(200, { success: true, data: [
      { id: 501, score: 9, nsfw: true, tags: [], url: `${host}/img/bad.png`, author: { name: 'Bad' } },
      { id: 502, score: 1, tags: [], url: `${host}/img/low.png`, author: { name: 'Low' } },
      { id: 503, score: 5, tags: [], url: `${host}/img/${square ? 'square' : 'tall'}.png`, author: { name: 'Good "One"' } }] });
  });
  await new Promise((r) => { mock.listen(0, r); });
  const start = (key, ...more) => new Promise((resolve) => {
    const env = { ...process.env, COVERS_ROOT: root, STEAMGRIDDB_URL: `http://localhost:${mock.address().port}`, COVERS_WEB: `http://localhost:${mock.address().port}`, STEAMGRIDDB_API_KEY: key };
    const child = spawn(process.execPath, ['tools/content/covers.mjs', ...more], { env });
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { text += d; });
    child.on('close', (code) => resolve({ code, text }));
  });
  const index = () => JSON.parse(readFileSync(indexFile, 'utf8'));
  const cover = (id) => path.join(root, `public/covers/${id}.webp`);

  const game = (id, format, more) => ({ id, title: { zh: `游戏 ${id}`, en: `Game ${id}` }, format, ...more });
  put({ games: [game('a', 'switch'), game('b', 'gb', { search: 'Other' }), game('c', 'ps5', { sgdb: 77 }), game('d', 'ps4', { sgdb: 99 }), game('e', 'pc', { search: 'Nothing' }), game('f', 'switch', { sample: true }), game('mine', 'switch')],
    films: [{ id: 'film', title: '电影', format: 'dvd' }], music: [{ id: 'disc', title: '专辑', format: 'cd' }] });
  await sharp({ create: { width: 1500, height: 1500, channels: 3, background: '#3a3' } }).png().toFile(path.join(root, 'assets-src/covers/disc.png'));
  await sharp({ create: { width: 800, height: 1200, channels: 3, background: '#3a3' } }).jpeg().toFile(path.join(root, 'assets-src/covers/mine.jpg'));

  const none = await start('');
  check(none.code === 1 && /密钥/.test(none.text) && /\.env\.local/.test(none.text) && asked.length === 0, 'without a key it explains what to do and asks nothing');
  writeFileSync(path.join(root, '.env.local'), `# keys\r\nSTEAMGRIDDB_API_KEY="${KEY}"\r\n`);
  const dry = await start('', '--dry');
  check(dry.code === 0 && !existsSync(cover('a')) && /会下载/.test(dry.text), '--dry only says what it would do; the key in .env.local works');
  asked.length = 0;
  const go = await start('');
  check(go.code === 0 && ['a', 'b', 'c', 'd', 'disc', 'mine'].every((id) => existsSync(cover(id))) && !existsSync(cover('e')) && !existsSync(cover('f')), 'fetches what it can find, leaves samples alone');
  check(asked.includes('/search/autocomplete/Game%20a') && asked.includes('/search/autocomplete/Other') && asked.some((q) => q.startsWith('/grids/game/12?')) && asked.some((q) => q.startsWith('/grids/game/77?')) && !asked.some((q) => q.includes('mine')), 'searches by title or `search`, uses `sgdb`, prefers the exact name');
  check(asked.filter((q) => q.startsWith('/grids')).every((q) => /types=static/.test(q) && /nsfw=false/.test(q) && /humor=false/.test(q)), 'asks for still pictures without adult or joke ones');
  const [ma, mb, md, mc] = await Promise.all(['a', 'b', 'd', 'disc'].map((id) => sharp(cover(id)).metadata()));
  check(ma.width === 480 && ma.height === 720 && mb.width === mb.height && md.width === md.height && mc.width === 480 && existsSync(cover('a-s')), `sizes: ${[ma, mb, md, mc].map((m) => `${m.width}x${m.height}`)}`);
  const list = index();
  check(list.a.author === 'Good "One"' && list.a.grid === 503 && list.disc.local && list.mine.local && !list.mine.grid, 'notes author and source; own pictures win');
  check(/没搜到“Nothing”/.test(go.text) && /film：SteamGridDB 只有游戏/.test(go.text), 'says what is missing and why');
  asked.length = 0;
  const again = await start('');
  check(again.code === 0 && !asked.some((q) => /Game%20a|\/77/.test(q)), 'a second run does not fetch again what is there');
  const forced = await start('', '--force', 'c');
  check(forced.code === 0 && asked.some((q) => q.startsWith('/grids/game/77')), '--force fetches one again');
  mkdirSync(path.join(root, 'tools/content'), { recursive: true });
  writeFileSync(path.join(root, 'tools/content/cover-sources.json'), JSON.stringify({ shop: 'steam:620', scan: 'box:gba/Alias', gone: 'steam:1' }));
  const before = JSON.parse(readFileSync(listFile, 'utf8'));
  put({ games: [game('shop', 'steam'), game('scan', 'gba-jp'), game('gone', 'steam')] });
  asked.length = 0;
  const named = await start('');
  const from = index();
  check(named.code === 0 && asked.length === 0 && from.shop.steam === 620 && from.scan.box === 'Nintendo_-_Game_Boy_Advance' && web.at(-1).endsWith('/Named_Boxarts/Real (Japan).png') && existsSync(cover('shop-s')) && existsSync(cover('scan')), 'pictures named in cover-sources.json come from Steam and from scans of boxes, other names followed');
  check(/gone：steam:1 没有竖版封面/.test(named.text), 'says which of them has none');
  web.length = 0;
  rmSync(cover('shop'));
  const redone = await start('', '--redo');
  check(redone.code === 0 && existsSync(cover('shop')) && web.length === 0, '--redo makes them again without fetching');
  put(before);
  rmSync(cover('a'));
  rmSync(path.join(root, 'assets-src/covers-web/a'));
  mode = 'limit';
  const limit = await start('');
  check(limit.code === 1 && /限流/.test(limit.text) && /2 分钟/.test(limit.text), 'stops at the limit and says so');
  mode = 'ok';
  const wrong = await start('wrong-key');
  check(wrong.code === 1 && /不接受这个密钥/.test(wrong.text), 'says when the key is refused');
  put({ games: [game('../x', 'switch')] });
  const bad = await start('');
  put({ games: [game('x', 'megadrive')] });
  const odd = await start('');
  check(bad.code === 1 && /id/.test(bad.text) && odd.code === 1 && /format 不认识/.test(odd.text), 'refuses a bad id or an unknown format');
  check(![none, dry, go, again, forced, limit, wrong, bad, odd].some((r) => r.text.includes(KEY) || r.text.includes('wrong-key')) && !JSON.stringify(list).includes(KEY), 'the key never shows up');
  await new Promise((r) => { mock.close(r); mock.closeAllConnections(); });
  rmSync(root, { recursive: true, force: true });
  return { name: 'covers (mock server)', out, failed };
}

/** The owner's list itself: nothing missing, nothing misspelt. */
function listRun() {
  const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const { games } = read('src/content/ndsl/library.json');
  const covers = read('src/content/ndsl/covers.json');
  const both = (v) => typeof v === 'string' ? v.trim() : v?.zh?.trim() && v?.en?.trim();
  const real = games.filter((g) => !g.sample);
  const tests = {
    'known formats': (g) => FORMATS[g.format] && (!g.platform || FORMATS[g.platform]),
    'names, makers, genres and descriptions in both languages': (g) => both(g.title) && both(g.by) && g.genre?.zh && g.genre?.en && g.about?.zh && g.about?.en,
    'a year': (g) => Number.isInteger(g.year) && g.year > 1980,
    'a cover in both sizes': (g) => covers[g.id] && ['', '-s'].every((end) => existsSync(`public/covers/${g.id}${end}.webp`)),
  };
  const out = Object.entries(tests).map(([what, ok]) => { const bad = real.filter((g) => !ok(g)).map((g) => g.id); return `${bad.length ? 'FAIL ' : 'ok   '} all ${real.length} games have ${what}${bad.length ? `: not ${bad.slice(0, 12).join()}` : ''}`; });
  return { name: 'library.json', out, failed: out.filter((l) => l.startsWith('FAIL')).length };
}

const names = ['desktop', 'mobile'].filter(wanted);
const results = (await Promise.all([names.length ? browserRuns(names) : [], wanted('covers') && part !== 'boxes' ? coversRun().then((r) => [r, listRun()]) : []])).flat();
for (const r of results) console.log(`\n== ${r.name}: ${r.failed ? `${r.failed} FAILED` : 'passed'}\n${r.out.join('\n')}`);
process.exit(results.some((r) => r.failed) ? 1 : 0);
