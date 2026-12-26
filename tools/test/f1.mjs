// Usage: node tools/test/f1.mjs [--only desktop|mobile] [--shots <dir>]
// The page of the F1 wheel: its display at rest, the change into the start screen and back (both ways the same, as far as
// the page is scrolled), the list and the projects. Set up like
// e2e.mjs, with the real model, on a desktop and an emulated phone in parallel. Exit code 1 when a check fails.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const shots = opt('shots', '.tmp/shots');
mkdirSync(shots, { recursive: true });
const oldDash = execFileSync('git', ['show', 'HEAD:src/devices/f1-dash.js'], { encoding: 'utf8' });
const { projects } = JSON.parse(readFileSync('src/content/f1/projects.json', 'utf8'));
const { repos } = JSON.parse(readFileSync('src/content/f1/github.json', 'utf8'));
/** As the page should show them: last push first, then what is in progress */
const done = projects.filter((p) => p.repo).map((p) => p.repo).sort((a, b) => new Date(repos[b].pushed) - new Date(repos[a].pushed));
const doing = projects.filter((p) => !p.repo).map((p) => p.id);
const inZh = (v) => (v && typeof v === 'object' ? v.zh : v);

const server = await createServer({
  server: { port: 5313, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [{
    name: 'pw-test-hooks',
    transform(code, id) {
      if (id.endsWith('/src/main.js')) return `${code}\nwindow.__pw = { app, scroll, bus, rendererCtx, screenLayer, settings, page, glide };`;
      if (id.endsWith('/src/config.js')) return `${code}\nconfig.usePlaceholder = !new URLSearchParams(location.search).has('real');`;
    },
  }],
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

async function run(name) {
  const mobile = name === 'mobile';
  const out = [];
  let failed = 0;
  const check = (ok, msg) => { if (!ok) failed++; out.push(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
  const context = await browser.newContext(mobile
    ? { viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'zh-CN' }
    : { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await context.newPage();
  await page.addInitScript(() => localStorage.setItem('pw.guide', 'sd'));
  page.setDefaultTimeout(6000);
  const problems = new Set();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && problems.add(`${m.type()}: ${m.text().slice(0, 220)}`));
  page.on('pageerror', (e) => problems.add(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.add(`HTTP ${r.status()} ${r.url()}`));
  page.on('request', (r) => !/^(data|blob):/.test(r.url()) && !r.url().startsWith(base) && problems.add(`request to ${r.url()}`));
  const cdp = await context.newCDPSession(page);
  const shot = (label) => page.screenshot({ path: `${shots}/f1-${name}-${label}.jpg`, type: 'jpeg', quality: 82 });

  /** Where the screen stops standing still: h is 1 there */
  const END = "document.getElementById('spacer').offsetHeight - document.getElementById('stage').offsetHeight";
  const scrollTo = (p) => page.evaluate(([v, end]) => window.scrollTo(0, v < 1 ? window.__pw.scroll.distance * v : (0, eval)(end)), [p, END]);
  /** Scroll to a share of the change and wait until it is shown. */
  const holdAt = async (h) => {
    await page.evaluate(([v, end]) => { const d = window.__pw.scroll.distance; window.scrollTo(0, d + ((0, eval)(end) - d) * v); }, [h, END]);
    await page.waitForFunction((v) => Math.abs(window.__pw.scroll.hold - v) < 0.0015 && window.__pw.scroll.p === 1, h);
    // Until it has come to rest entirely: the last hundredth of a pixel takes a moment.
    await page.evaluate(async () => {
      for (let same = 0, was = -1, i = 0; same < 6 && i < 600; i += 1) {
        await new Promise((ok) => requestAnimationFrame(ok));
        same = window.__pw.scroll.hold === was ? same + 1 : 0;
        was = window.__pw.scroll.hold;
      }
    });
    await page.waitForTimeout(80);
  };
  const arrive = (p) => page.waitForFunction((v) => (v === 1 ? window.__pw.scroll.p === 1 : Math.abs(window.__pw.scroll.p - v) < 0.004), p);
  /** Settled on the tiles (true) or the display (false) */
  const rest = (open) => page.waitForFunction((want) => {
    const el = document.querySelector('.f1-start');
    return el.classList.contains('is-on') === want && !el.classList.contains('is-moving') && window.__pw.scroll.hold === Number(want) && el.inert !== want;
  }, open, { timeout: 4000 }).then(() => true, () => false);
  const enter = async () => { await scrollTo(1); await arrive(1); return rest(true); };
  const leave = async () => { await scrollTo(0.9); await arrive(0.9); return rest(false); };
  const dash = (values) => page.evaluate((v) => { const { dash: d, screen } = window.__pw.app.getCurrent().instance; Object.assign(d, v); screen.redraw(); }, values);
  /** Animations of the page that are running right now */
  const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.target.closest('#stage, #content')).length);
  const press = async (selector) => {
    const box = await page.locator(selector).boundingBox();
    const at = [box.x + box.width / 2, box.y + box.height / 2];
    if (mobile) await page.touchscreen.tap(...at);
    else await page.mouse.click(...at);
  };
  const opened = (id) => page.waitForFunction((x) => {
    const el = document.querySelector('#content .f1-project');
    return el?.dataset.id === x && !document.getAnimations().some((a) => a.playState === 'running' && el.contains(a.effect.target));
  }, id).then(() => true, () => false);
  const closed = () => page.waitForFunction(() => !document.querySelector('.f1-project')
    && !document.getAnimations().some((a) => a.playState === 'running' && a.effect.target.closest('#stage, #content'))).then(() => true, () => false);
  /** The middle of an empty block that can be touched */
  const emptyBlock = () => page.evaluate(() => {
    const free = [...document.querySelectorAll('.f1-wall i')].map((el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    return free.find(([x, y]) => document.elementFromPoint(x, y)?.matches('.f1-wall i'));
  });
  const top = () => page.evaluate(() => Math.round(document.querySelector('.f1-project').getBoundingClientRect().top));

  try {
    await page.goto(`${base}?real${mobile ? '&pan=1' : ''}`);
    await page.waitForFunction(() => window.__pw?.app.getCurrentId() === 'ipod' && document.getElementById('loading').hidden, null, { timeout: 20000 });
    await page.evaluate(() => window.__pw.app.switchTo('f1'));
    await page.waitForFunction(() => window.__pw.app.getCurrentId() === 'f1' && document.querySelector('.f1-start'), null, { timeout: 20000 });
    // The other devices are warmed up in the background, which draws them once.
    await page.waitForFunction(() => window.__pw.app.isPrepared(), null, { timeout: 20000 });
    await page.waitForTimeout(400);

    // The display at rest: every picture it can show, drawn by the version in git and by this one
    const pixels = await page.evaluate(async (source) => {
      const was = await import(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
      const now = await import('/src/devices/f1-dash.js');
      const { cellsOf } = await import('/src/content/f1/cells.js');
      const { screen } = window.__pw.app.getCurrent().instance;
      const rows = ['STRAT', 'ENGINE BRAKE', 'RECHARGE', 'ENGINE MAP', 'DIFF ENTRY', 'DIFF EXIT', 'HYDRAULICS', 'BRAKE BAL', 'LAUNCH MAP', 'CLUTCH BITE'];
      const base = { page: 0, gear: 4, speed: 176, charge: 8, motor: 0.5, drs: false, overtake: false, limiter: false, acs: false, popup: null, radio: null,
        brake: 56, brakeOffset: 1, delta: '-0.05', light: 1, setup: rows.map((n, i) => [n, i, '#e9ecee']) };
      const tags = { drs: true, overtake: true, limiter: true, acs: true };
      const popup = { title: 'PIT LIMITER', value: '80', note: 'KPH', color: '#f0dc6a' };
      const states = [0, 1, 2].flatMap((p) => [{}, tags, { gear: -1, motor: -1 }, { gear: 0, motor: 1 }, { gear: 8, popup }, { popup: { title: 'CLUTCH', value: '50%', bar: 0.5 }, ...tags }].map((s) => ({ ...base, ...s, page: p })));
      states.push({ ...base, radio: 0.4 });
      const draw = (mod, state, like = { willReadFrequently: true }) => {
        const c = document.createElement('canvas');
        [c.width, c.height] = [1152, 684];
        const g = c.getContext('2d', like);
        g.scale(3, 3);
        g.fillStyle = '#0c0f14';
        g.fillRect(0, 0, 384, 228);
        mod.drawDash(g, state);
        return g;
      };
      const read = (g) => new Uint32Array(g.getImageData(0, 0, 1152, 684).data.buffer);
      let [differ, uncovered] = [0, []];
      states.forEach((state, n) => {
        const [a, g] = [read(draw(was, state)), draw(now, state)];
        const b = read(g);
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) differ++;
        // What is left when all cells are taken away
        g.fillStyle = '#0c0f14';
        for (const { rect } of cellsOf(state)) g.fillRect(...rect);
        const c = read(g);
        // The smoothed edges of the rectangles may be off by one step of brightness.
        const off = (v) => [12, 15, 20].some((want, i) => Math.abs(((v >> (8 * i)) & 255) - want) > 2);
        const left = c.reduce((sum, v) => sum + off(v), 0);
        if (left) uncovered.push(`${n}: ${left}`);
      });
      // And the real one on the wheel, as it is before anything was touched. Both drawn in the same way, by the graphics chip.
      const copy = (canvas) => {
        const c = document.createElement('canvas');
        [c.width, c.height] = [1152, 684];
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(canvas, 0, 0);
        return read(g);
      };
      const [a, b] = [copy(screen.mesh.material.map.image), copy(draw(was, base, {}).canvas)];
      // The graphics chip rounds the edge of a letter now one way, now the other: a few of 788 000 pixels, by a shade.
      const apart = (v, w) => Math.max(...[0, 8, 16].map((k) => Math.abs(((v >> k) & 255) - ((w >> k) & 255))));
      const off = [...a].map((v, i) => (v === b[i] ? 0 : apart(v, b[i]))).filter(Boolean);
      return { states: states.length, differ, uncovered, wheel: off.length, most: Math.max(0, ...off) };
    }, oldDash);
    check(pixels.differ === 0, `the display draws ${pixels.states} states exactly as before (${pixels.differ} pixels differ)`);
    check(pixels.wheel <= 40 && pixels.most <= 3, `and at rest on the wheel it is that picture (${pixels.wheel} pixels differ, by ${pixels.most} of 255 at most)`);
    check(pixels.uncovered.length === 0, `the cells cover everything it draws (${pixels.uncovered.join('; ') || 'nothing left'})`);

    // Into the tiles and back, from each of its pages
    const seen = async () => sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer();
    const apart = (a, b) => {
      let [sum, most] = [0, 0];
      for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > 60) most++; }
      return [sum / a.length, most / a.length];
    };
    /** Where everything on the sheet is, and how much of it can be seen */
    const pose = () => page.evaluate(() => [...document.querySelectorAll('.f1-start :is(.f1-cell, .f1-lamp, .f1-line, .f1-pit, .f1-wall i, .f1-tile, .f1-dusk, .f1-face > *, .f1-d i, .f1-more)')]
      .map((el) => { const s = getComputedStyle(el); return `${s.transform} ${s.opacity}`; }));
    const left = () => page.evaluate(() => document.querySelectorAll('.f1-lamp, .f1-line, .f1-pit, .f1-start.is-moving').length
      + document.querySelector('.f1-start').getAnimations({ subtree: true }).length);
    for (const n of [0, 1, 2]) {
      const STOPS = n ? [0.3, 0.6] : [0.15, 0.3, 0.5, 0.7, 0.85];
      await dash({ page: n });
      // Held at its first moment, the sheet must look like the display underneath.
      await scrollTo(0.9);
      await arrive(0.9);
      await holdAt(0.006);
      const a = await seen();
      await page.evaluate(() => { document.querySelector('.f1-start').style.visibility = 'hidden'; });
      const b = await seen();
      await page.evaluate(() => { document.querySelector('.f1-start').style.visibility = ''; });
      const [mean, share] = apart(a, b);
      const cells = await page.locator('.f1-cell').count();
      check(mean < 1 && share < 0.006, `display page ${n + 1}: nothing jumps as the cells take over (mean ${mean.toFixed(2)}, ${(100 * share).toFixed(2)}% differ, ${cells} cells)`);

      // Stopped on the way, there and back: the same picture, and nothing goes on by itself
      const there = [];
      let running = 0;
      for (const h of STOPS) {
        await holdAt(h);
        there.push({ pose: await pose(), picture: await seen() });
        running += await moving();
        if (n === 0 || h === 0.3) await shot(`change-${n + 1}-${h}`);
      }
      const locked = await page.evaluate(() => document.querySelector('.f1-start').inert);
      await press('.f1-tile.is-wide');
      check(locked && running === 0 && !await page.locator('.f1-project').count(), `display page ${n + 1}: half way the change stands still (${running} running) and the tiles cannot be touched yet`);
      await enter();
      if (!mobile) await page.mouse.move(4, 4);
      const grid = await page.evaluate(() => [...document.querySelectorAll('.f1-tile')].map((t) => {
        const o = t.parentElement.getBoundingClientRect();
        const [r, q] = [t.getBoundingClientRect(), t.querySelector('.f1-plane').getBoundingClientRect()];
        return Math.max(Math.abs(r.left - o.left - parseFloat(t.style.left)), Math.abs(r.top - o.top - parseFloat(t.style.top)), Math.abs(r.width - q.width), Math.abs(r.height - q.height));
      }));
      await page.waitForTimeout(500); // the tile under the pointer lights up
      const over = await left();
      check(grid.length === done.length + 1 && Math.max(...grid) < 0.01 && over === 0, `display page ${n + 1}: ${grid.length} tiles, all in their places (${Math.max(...grid).toFixed(3)} px off), nothing left over (${over})`);
      const off = [];
      for (const [i, h] of STOPS.entries()) { // the last one first
        const k = STOPS.length - 1 - i;
        await holdAt(STOPS[k]);
        const now = await pose();
        // A pixel of scrolling is a thousandth of the way, so the two stops are not exactly the same.
        const [m, s] = apart(there[k].picture, await seen());
        off.push(now.length === there[k].pose.length && m < 1.5 && s < 0.012 ? 0 : `${STOPS[k]}: ${m.toFixed(2)}, ${(100 * s).toFixed(2)}%`);
        if (h === STOPS[0]) running += await moving();
      }
      check(off.every((v) => v === 0) && running === 0, `display page ${n + 1}: scrolled back, the change runs backwards through the same pictures (${off})`);
      // Turned round half way
      await holdAt(0.4);
      await holdAt(0.8);
      check(await enter() && await leave() && await left() === 0 && await moving() === 0, `display page ${n + 1}: turns round on the way, and is back at the display with nothing left over`);
    }
    await dash({ page: 0 });

    // As soon as every block is where it stays the tiles can be touched, long before the screen begins to move on.
    const THERE = await page.evaluate(async () => (await import('/src/content/f1/upshift.js')).THERE);
    /** Every block and the button below them: where it is on the sheet, and how much of it can be seen */
    const blocks = () => page.evaluate(() => {
      const o = document.querySelector('.f1-start').getBoundingClientRect();
      return [...document.querySelectorAll('.f1-start :is(.f1-tile, .f1-wall i, .f1-more)')].map((el) => {
        const b = el.getBoundingClientRect();
        return { at: [b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top], opacity: Number(getComputedStyle(el).opacity), more: el.matches('.f1-more') };
      });
    });
    const touchable = () => page.evaluate(() => !document.querySelector('.f1-start').inert);
    const resting = () => page.evaluate(() => !document.querySelector('.f1-start.is-moving, .f1-lamp, .f1-line, .f1-pit'));
    const pointAt = async (q) => { if (!mobile) { const b = await page.locator(q).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(500); } };
    await enter();
    const final = await blocks();
    const [wide0, high0] = await page.evaluate(() => [innerWidth, innerHeight]);
    const inside = final.map(({ at: [a, b, c, d] }) => c > 0 && a < wide0 && d > 0 && b < high0);
    const from = (now) => Math.max(...now.map((b, i) => (inside[i] ? Math.max(...b.at.map((v, k) => Math.abs(v - final[i].at[k]))) : 0)));
    const faint = (now) => Math.min(...now.filter((b, i) => inside[i] && !b.more).map((b) => b.opacity));
    let calm = 0; // the first place where all of them look settled
    let ready = null;
    for (let h = 0.8; h < 0.96 && !calm; h += 0.005) {
      await holdAt(h);
      const now = await blocks();
      if (from(now) < 1 && faint(now) > 0.98) { calm = h; ready = { off: from(now), faint: faint(now), live: await touchable() }; }
    }
    check(calm > 0 && calm < 0.9 && ready.live, `the blocks are in their places from ${calm.toFixed(3)} of the way on (${ready?.off.toFixed(2)} px off, opacity ${ready?.faint.toFixed(2)}), and can be touched there`);
    const stand = [];
    for (const h of [THERE + 0.002, 0.93, 1]) {
      await holdAt(h);
      const now = await blocks();
      stand.push(from(now) < 0.01 && now.every((b) => b.opacity === 1) && await touchable() && await resting());
    }
    check(THERE <= 0.9 && stand.every(Boolean), `from ${THERE} on they stand still, all there and nothing left over (${stand})`);
    // The moment the parts of the change are taken away, a pixel of scrolling before and after
    await holdAt(THERE - 0.0015);
    await pointAt('.f1-tile.is-wide');
    const [with1, was1] = [await resting(), await seen()];
    await holdAt(THERE + 0.0015);
    await page.waitForTimeout(400);
    const [with2, was2] = [await resting(), await seen()];
    const [swapMean, swapShare] = apart(was1, was2);
    check(!with1 && with2 && swapMean < 0.1 && swapShare < 0.0001, `nothing jumps as they are taken away (mean ${swapMean.toFixed(3)}, ${(100 * swapShare).toFixed(3)}% differ)`);
    await shot('settled');
    // Into a project and out again from there: while the last pixel is still missing, and where the screen stands still
    await holdAt(0.6);
    const midway = await pose();
    for (const h of [calm, 0.93]) {
      await holdAt(h);
      await pointAt('.f1-tile.is-wide');
      const y0 = await page.evaluate(() => scrollY);
      await press('.f1-tile.is-wide');
      const free = await page.waitForFunction(() => document.querySelector('.f1-project')).then(resting, () => false);
      const ok = await opened(done[3]) && await top() === 0;
      await press('.f1-back');
      const shut = await closed();
      const y1 = await page.evaluate(() => scrollY);
      await pointAt('.f1-tile.is-wide');
      const [mean, share] = apart(was2, await seen());
      const back = await blocks();
      // From the first place it returns to where the tiles stand still, a few pixels on.
      const [hold, tail] = await page.evaluate(() => [window.__pw.scroll.hold, document.getElementById('stage').offsetHeight * 1.3]);
      check(ok && free && shut && hold >= THERE && y1 - y0 >= 0 && y1 - y0 <= (h < THERE ? 0.08 * tail : 0) && from(back) < 0.01 && back.every((b) => b.opacity === 1) && mean < 0.1 && share < 0.0001,
        `at ${h.toFixed(3)} a tile opens and closes, and all is as it was (${Math.round(y1 - y0)} px further, mean ${mean.toFixed(3)}, ${(100 * share).toFixed(3)}% differ)`);
      await holdAt(0.6);
      const again = await pose();
      const same = again.filter((v, i) => v === midway[i]).length;
      check(same === midway.length && again.length === same, `and scrolled back from there the change runs backwards (${same} of ${midway.length} parts in the same place)`);
    }
    await holdAt(calm);
    const spot = await emptyBlock();
    if (mobile) await page.touchscreen.tap(...spot); else await page.mouse.click(...spot);
    await page.waitForTimeout(200);
    const waves = await moving();
    await page.waitForFunction(() => !document.querySelector('.f1-start').getAnimations({ subtree: true }).length);
    await holdAt(calm);
    await press('.f1-more');
    const list = await page.waitForFunction(() => Math.abs(document.querySelector('.f1-list').getBoundingClientRect().top) < 2).then(() => true, () => false);
    await page.waitForTimeout(600); // the page glides to its end
    check(waves > 10 && list, `at ${calm.toFixed(3)} an empty block answers as well (${waves} blocks), and the button leads to the list`);
    if (!mobile) {
      await holdAt(calm);
      await page.locator('.f1-tile.is-wide').focus();
      await page.keyboard.press('Enter');
      const ok = await opened(done[3]);
      await page.keyboard.press('Escape');
      check(ok && await closed() && await page.evaluate(() => document.activeElement.dataset.id) === done[3], 'and the keyboard opens a tile there');
    }
    // Scrolled up a little, an open project leaves at once, and the tiles below it can be touched again.
    await holdAt(0.93);
    await press('.f1-tile.is-wide');
    await opened(done[3]);
    await page.evaluate(() => window.scrollBy(0, -8));
    const gone = await closed();
    const freed = await touchable() && await resting();
    await press('.f1-tile.is-wide');
    check(gone && freed && await opened(done[3]), 'scrolled up a few pixels a project makes way for the tiles, which can be touched');
    await page.keyboard.press('Escape');
    await closed();

    // However hard the flick, the change can be seen, and the camera waits for it.
    const fling = async (to) => {
      await page.evaluate(() => {
        window.__film = [];
        const step = (t) => { const { hold, p } = window.__pw.scroll; window.__film.push([t, hold, p]); window.__filming = requestAnimationFrame(step); };
        window.__filming = requestAnimationFrame(step);
      });
      await scrollTo(to);
      await arrive(to);
      const calm = await rest(to === 1);
      const film = await page.evaluate(() => { cancelAnimationFrame(window.__filming); return window.__film; });
      const on = film.filter(([, h]) => h > 0 && h < 1);
      return { calm, ms: on.length ? on.at(-1)[0] - on[0][0] : 0, camera: on.every(([, , p]) => p === 1), frames: on.length };
    };
    await scrollTo(0);
    await arrive(0);
    for (const [to, name] of [[1, 'in'], [0, 'back out']]) {
      const f = await fling(to);
      check(f.calm && f.ms >= 400 && f.camera, `a hard flick ${name}: the change still takes ${f.ms.toFixed(0)} ms (${f.frames} frames), the camera waits`);
    }

    // The gear says which project is the wide one. The others keep the order of their last push.
    const order = () => page.evaluate(() => [document.querySelector('.f1-tile.is-wide').dataset.id, ...[...document.querySelectorAll('.f1-tile:not(.is-wide, [data-id=doing])')].map((t) => t.dataset.id)]);
    const wide = [];
    for (const gear of [1, 2, 3, 4, 5, 0]) {
      await dash({ gear });
      await enter();
      const [first, ...others] = await order();
      wide.push(first === done[gear > 0 ? (gear - 1) % done.length : 0] && others.join() === done.filter((d) => d !== first).join());
      await leave();
    }
    check(wide.every(Boolean), `the gear picks the wide tile, the rest follow by last push (${wide})`);
    await dash({ gear: 4 });
    await enter();
    check(await page.evaluate(() => document.querySelector('.is-wide .f1-ghost').textContent) === '4', 'and shows the gear');
    await shot('start');
    {
    // Light and dark: the wheel's display is dark in both. In light mode the wall behind the tiles is pale, the dark goes
    // after the display has, and the logo changes its letters once it is light.
    const room = () => page.evaluate(() => {
      const [night, logo] = [document.querySelector('.f1-night'), document.getElementById('logo')];
      const { display, opacity } = getComputedStyle(night);
      return { wall: getComputedStyle(document.querySelector('.f1-wall i')).backgroundColor, dark: display === 'none' ? null : Number(opacity), tone: logo.dataset.tone };
    });
    const inMode = async (colorScheme) => {
      await page.evaluate((t) => window.__pw.settings.set('theme', t), colorScheme);
      await page.waitForFunction((m) => document.documentElement.dataset.theme === m, colorScheme);
      await page.waitForTimeout(750); // the empty blocks change slowly, as when the pointer leaves them
    };
    const rooms = {};
    for (const colorScheme of ['dark', 'light']) {
      await inMode(colorScheme);
      rooms[colorScheme] = [];
      for (const h of [0.3, 0.5, 0.7]) { await holdAt(h); rooms[colorScheme].push(await room()); }
      await enter();
      rooms[colorScheme].push(await room());
    }
    const say = (list) => list.map((r) => `${r.tone} letters${r.dark === null ? '' : `, ${r.dark.toFixed(2)} dark`}`).join('; ');
    check(rooms.dark.every((r) => r.wall === 'rgb(16, 20, 26)' && r.dark === null && r.tone === 'light'), `dark mode: the wall is as dark as the display (${say(rooms.dark)})`);
    const [early, middle, late, end] = rooms.light;
    check(end.wall === 'rgb(200, 228, 234)' && early.dark === 1 && middle.dark > 0.6 && late.dark < 0.1 && end.dark === null
      && [early, middle, late, end].map((r) => r.tone).join() === 'light,light,dark,dark', `light mode: the display is dark, then the light comes on over a pale wall (${say(rooms.light)})`);

    /** The weakest contrast of a kind of text on the ground it stands on, in both colours if that is a gradient */
    const weakest = (kinds) => page.evaluate((all) => {
      const g = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
      const read = (css) => { g.clearRect(0, 0, 1, 1); g.fillStyle = css; g.fillRect(0, 0, 1, 1); const [r, s, b, a] = g.getImageData(0, 0, 1, 1).data; return [r, s, b, a / 255]; };
      const light = (c) => c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const grounds = (el) => {
        for (let e = el; e; e = e.parentElement) {
          for (const part of [e, ...[...e.children].filter((k) => k.matches('.f1-head > .f1-plane, .f1-grid'))]) {
            const { backgroundColor, backgroundImage } = getComputedStyle(part);
            if (read(backgroundColor)[3] === 1) return [backgroundColor];
            if (backgroundImage.startsWith('linear-gradient(') && !part.matches('.f1-grid')) return backgroundImage.match(/rgba?\([^)]+\)/g);
          }
        }
        return [];
      };
      return Object.fromEntries(all.map((selector) => [selector, Math.min(...[...document.querySelectorAll(selector)].filter((el) => el.getClientRects().length).flatMap((el) => grounds(el).map((css) => {
        const [text, ground] = [read(getComputedStyle(el).color), read(css)];
        const [a, b] = [light(text.map((v, i) => v * text[3] + ground[i] * (1 - text[3]))), light(ground)];
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      })))]));
    }, kinds);
    const readable = async (least) => {
      const got = await weakest(Object.keys(least));
      const text = Object.entries(got).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
      return [Object.entries(least).every(([k, v]) => got[k] >= v && Number.isFinite(got[k])), text];
    };
    for (const colorScheme of ['dark', 'light']) {
      await inMode(colorScheme);
      const [ok, text] = await readable({ '.f1-list .f1-row .f1-title': 4.5, '.f1-list .f1-row em': 4.5, '.f1-box small': 3.5, '.f1-source': 3.5 });
      check(ok, `${colorScheme} mode: the list can be read (${text})`);
    }
    await press('.f1-tile.is-wide');
    await opened(done[3]);
    for (const colorScheme of ['dark', 'light']) {
      await inMode(colorScheme);
      const [ok, text] = await readable({ '.f1-project .f1-words p': 4.5, '.f1-project dd': 4.5, '.f1-project dt': 3.5, '.f1-project h1': 4 });
      check(ok, `${colorScheme} mode: a project's page can be read (${text})`);
    }
    await page.keyboard.press('Escape');
    await closed();
      await page.evaluate(() => window.__pw.settings.set('theme', 'light'));
    }
    const heights = await page.evaluate(() => [document.querySelector('.f1-more').getBoundingClientRect().bottom, document.getElementById('stage').clientHeight]);
    check(heights[0] <= heights[1], `the start screen fits the sheet (${heights.map(Math.round)})`);

    // Every tile has a colour of its own, and the text on it can be read (white on it as on Windows Phone, black where that is too weak).
    const paint = await page.evaluate(() => [...document.querySelectorAll('.f1-tile')].map((t) => {
      const light = (css) => css.match(/[\d.]+/g).slice(0, 3).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const ground = getComputedStyle(t.querySelector('.f1-plane')).backgroundColor;
      const [a, b] = [light(ground), light(getComputedStyle(t.querySelector('.f1-title, .f1-names')).color)];
      return { ground, contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    }));
    check(new Set(paint.map((p) => p.ground)).size === paint.length && paint.every((p) => p.contrast >= 4), `every tile has its colour, and its name stands out (${paint.map((p) => p.contrast.toFixed(1))} : 1)`);

    // An empty block sends a wave through the wall, which comes to rest again.
    const blank = await emptyBlock();
    if (mobile) await page.touchscreen.tap(...blank); else await page.mouse.click(...blank);
    await page.waitForTimeout(120);
    const wave = await moving();
    await page.waitForFunction(() => !document.querySelector('.f1-start').getAnimations({ subtree: true }).length);
    check(wave > 10 && !await page.locator('.f1-project').count(), `a press on an empty block sends a wave through the wall (${wave} blocks), and it comes to rest`);

    // The same seams on all pages
    const seams = await page.evaluate(() => {
      const [tile, ...others] = [...document.querySelectorAll('.f1-tile')].map((t) => t.getBoundingClientRect());
      const wall = document.querySelector('.f1-start').getBoundingClientRect();
      const [wide, cell] = ['--wide', '--cell'].map((k) => parseFloat(document.querySelector('.f1-list').style.getPropertyValue(k)));
      const off = (v, step) => { const r = ((v % step) + step) % step; return Math.min(r, step - r); };
      const boxes = [...document.querySelectorAll('#f1-pane-0 .f1-box')].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect());
      const x = [...others, ...boxes].map((r) => off(r.left - tile.left, wide));
      const y = [...others, ...boxes].map((r) => off(r.top - tile.top, cell));
      return { x: Math.max(...x), y: Math.max(...y), boxes: boxes.length, below: Math.abs(document.querySelector('.f1-list').getBoundingClientRect().top - wall.bottom) };
    });
    check(seams.boxes > 8 && Math.max(seams.x, seams.y, seams.below) < 0.6, `the list goes on with the grid of the wall (${seams.boxes} blocks, off by ${seams.x.toFixed(2)} and ${seams.y.toFixed(2)} px at most)`);

    // Live tiles turn now and then, only while they are seen
    await page.waitForTimeout(700);
    const frame = () => page.evaluate(() => window.__pw.rendererCtx.renderer.info.render.frame);
    const f0 = await frame();
    check(await moving() === 0, 'nothing moves on the start screen at rest');
    const turned = () => page.evaluate(() => document.querySelectorAll('.is-turned').length);
    const lively = await page.waitForFunction(() => document.querySelector('.is-turned'), null, { timeout: 6500 }).then(() => true, () => false);
    await page.waitForTimeout(1000);
    const f1 = await frame(); // a screenshot makes the browser draw everything again
    check(lively && await moving() === 0 && f1 === f0, `a tile turns over by itself, then all is still, and the wheel is not drawn again (${f1 - f0} frames)`);
    await shot('live');

    // Projects from the tiles: pointer or finger, closed by the round arrow
    for (const id of done) {
      await press(`.f1-tile[data-id="${id}"]`);
      const ok = await opened(id);
      const y = ok ? await top() : null;
      if (id === done[1]) await shot('project');
      const links = await page.evaluate(() => [...document.querySelectorAll('.f1-project a')].map((a) => [a.href, a.target, a.rel].join(' ')));
      const want = [repos[id].url, repos[id].release?.url].filter(Boolean).map((u) => `${u} _blank noopener noreferrer`);
      const facts = await page.evaluate(() => document.querySelector('.f1-project dl').innerText);
      const told = facts.includes(repos[id].language) && facts.includes(String(repos[id].stars)) && (!repos[id].release || facts.includes(repos[id].release.tag));
      const h1 = await page.evaluate(() => document.activeElement.tagName);
      await press('.f1-back');
      const shut = await closed();
      check(ok && y === 0 && h1 === 'H1' && links.join() === want.join() && told && shut && await page.evaluate(() => window.__pw.scroll.p) === 1, `${id}: opens from its tile, links and numbers are right, and closes (${links.length} links, top ${y})`);
    }
    // The list comes in as it is scrolled into view, leaves when it goes again, and does so every time.
    const listAt = (share) => page.evaluate(async (v) => {
      window.scrollTo({ top: document.querySelector('.f1-list').getBoundingClientRect().top + scrollY - innerHeight * (1 - v), behavior: 'instant' });
      await new Promise((ok) => setTimeout(ok, 1900));
      const lines = [...document.querySelectorAll('#f1-pane-0 li:has(.f1-row)')];
      // Every block of a row shows its front (1) or its empty side (0).
      const front = (cube) => new DOMMatrix(getComputedStyle(cube).transform).m11;
      const shown = (li) => { const all = [...li.querySelectorAll('.f1-cube')].filter((c) => c.offsetWidth).map(front); return all.every((v) => v > 0.999) ? '1' : all.every((v) => Math.abs(v) < 0.001) ? '0' : '?'; };
      return lines.map((li) => { const r = li.getBoundingClientRect(); return [r.top + r.height * 0.4 < innerHeight * 0.94 ? '1' : '0', shown(li)]; });
    }, share);
    const turns = [];
    for (const share of [0, 0.62, 1, 0.62, 0, 1]) turns.push(await listAt(share));
    const right = turns.every((lines) => lines.every(([want, is]) => want === is));
    const count = turns.map((lines) => lines.filter(([, is]) => is === '1').length);
    check(right && count[0] === 0 && count[1] > 0 && count[1] === count[3] && count[2] === done.length && count[5] === done.length, `the rows come in one by one, go again on the way back, and come in anew (${count} of ${done.length})`);
    await enter();
    // The tile of what is in progress leads to that section of the list.
    await press('.f1-tile[data-id=doing]');
    await page.waitForFunction(() => { const r = document.querySelector('.f1-list').getBoundingClientRect(); return r.bottom <= innerHeight + 1 || Math.abs(r.top) < 2; });
    await page.waitForTimeout(1400);
    check(await page.evaluate(() => document.querySelector('#f1-tab-1').getAttribute('aria-selected')) === 'true', 'the tile "in progress" leads to that section');
    await shot('doing');
    const still = await turned();
    await page.waitForTimeout(400);
    for (const id of doing) {
      const y = await page.evaluate(() => scrollY);
      await press(`.f1-row[data-id="${id}"]`);
      const ok = await opened(id);
      await shot(id);
      // Everything projects.json says is on the page, only the links that are given there, and the pictures whole
      const p = projects.find((x) => x.id === id);
      const got = await page.evaluate(async () => {
        const el = document.querySelector('.f1-project');
        const pictures = [...el.querySelectorAll('.f1-shot img')];
        await Promise.all(pictures.map((i) => i.decode().catch(() => {})));
        return { text: el.innerText, links: el.querySelectorAll('a').length, pictures: pictures.map((i) => {
          const [r, b] = [i.getBoundingClientRect(), i.closest('.f1-shot').getBoundingClientRect()];
          return { size: `${i.naturalWidth}x${i.naturalHeight}`, whole: r.width > 100 && Math.abs(r.width / r.height - i.naturalWidth / i.naturalHeight) < 0.02 && r.left >= b.left && r.right <= b.right && r.bottom <= b.bottom };
        }) };
      });
      const wanted = [p.name, p.line, p.text, typeof p.progress === 'number' ? `${p.progress}%` : p.progress, ...(p.images || []).map((i) => i.alt)].filter(Boolean).map(inZh);
      const missing = wanted.filter((t) => !got.text.includes(t));
      const sizes = (p.images || []).map((i) => `${i.width}x${i.height}`).join();
      const bare = !p.text && !p.stages?.length && !p.images?.length;
      const plain = !missing.length && got.text.includes('资料整理中') === bare && got.links === (p.links || []).length;
      check(got.pictures.map((i) => i.size).join() === sizes && got.pictures.every((i) => i.whole), `${id}: its pictures are shown whole, and are as large as the data says (${sizes || 'none'})`);
      await press('.f1-back');
      const shut = await closed();
      check(ok && plain && shut && Math.abs(await page.evaluate(() => scrollY) - y) < 1.5
        && await page.evaluate(() => document.querySelector('#f1-tab-1').getAttribute('aria-selected')) === 'true', `${id}: opens from the list with ${bare ? 'its empty state' : 'what is known of it'} and returns to the same place`);
    }
    const nothing = await page.evaluate(async () => {
      const [{ createProject }, { default: TEXT }] = await Promise.all([import('/src/content/f1/project.js'), import('/src/content/f1/text.js')]);
      const { el } = createProject({ id: 'x', name: 'X', line: '', text: '', paint: '', icon: 'camera', no: '', doing: true, progress: null, note: '', links: [], stages: [], images: [] },
        { text: TEXT.zh, lang: 'zh', onBack() {} });
      return el.textContent.includes(TEXT.zh.empty) && el.querySelectorAll('a, img').length === 0 && el.querySelectorAll('dd').length === 1;
    });
    check(nothing, 'a project without details says that they are to come');
    // The other section, by a pull of the finger or a click on its header
    if (mobile) {
      const { y } = await page.locator('.f1-panes').boundingBox();
      const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + 60 }] });
      await touch('touchStart', 90);
      for (let i = 1; i <= 10; i++) { await touch('touchMove', 90 + i * 26); await page.waitForTimeout(16); }
      await touch('touchEnd');
    } else await page.mouse.click(...await page.locator('.f1-strip > :last-child').boundingBox().then((b) => [b.x + b.width / 2, b.y + b.height / 2]));
    const swiped = await page.waitForFunction(() => document.querySelector('.f1-panes').scrollLeft < 1 && document.querySelector('#f1-tab-0').getAttribute('aria-selected') === 'true').then(() => true, () => false);
    check(swiped, `the sections change ${mobile ? 'with a sideways pull' : 'with a click on the header'}`);
    await shot('list');
    const rows = await page.evaluate(() => [...document.querySelectorAll('#f1-pane-0 .f1-row')].map((r) => r.dataset.id));
    check(rows.join() === done.join(), `the list is sorted by last push (${rows})`);
    for (const id of done) {
      await press(`.f1-row[data-id="${id}"]`);
      const ok = await opened(id) && await top() === 0;
      await page.keyboard.press('Escape');
      check(ok && await closed(), `${id}: opens from the list, closes with Escape`);
    }

    check(await page.evaluate(() => !document.querySelector('.f1-start .is-open, .f1-list .is-open')), 'nothing on the tiles and rows is left open');

    // Out of sight nothing moves, for longer than a live tile waits
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const hidden = await page.evaluate(() => { const r = document.querySelector('.f1-start').getBoundingClientRect(); return Math.max(0, r.bottom) / r.height; });
    if (hidden > 0.35) await page.evaluate(() => { document.querySelector('.f1-list').style.paddingBottom = '900px'; window.scrollTo(0, document.body.scrollHeight); });
    await page.waitForTimeout(1500);
    const before = await turned();
    let busy = 0;
    for (let i = 0; i < 11; i++) { await page.waitForTimeout(500); busy += await moving(); }
    check(busy === 0 && await turned() === before, `scrolled away, nothing moves (${busy}, ${still})`);
    await page.evaluate(() => { document.querySelector('.f1-list').style.paddingBottom = ''; });

    // Scrolling up out of an open project leads back to the wheel
    await enter();
    await press(`.f1-tile[data-id="${done[0]}"]`);
    await opened(done[0]);
    const dropped = await leave();
    const clean = await page.evaluate(() => !document.querySelector('.f1-project') && !document.querySelector('#content').classList.contains('is-open'));
    check(dropped && clean && await enter() && await page.evaluate(() => [...document.querySelectorAll('.f1-tile')].every((t) => getComputedStyle(t).opacity === '1')), 'scrolling up out of a project shows the display again, and the tiles after that');

    if (mobile) { // A drag that starts on a tile moves the page and opens nothing
      const y0 = await page.evaluate(() => scrollY);
      const at = await page.locator('.f1-tile.is-wide').boundingBox();
      const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: at.x + 80, y }] });
      await touch('touchStart', at.y + 60);
      for (let i = 1; i <= 10; i++) { await touch('touchMove', at.y + 60 - i * 14); await page.waitForTimeout(16); }
      await page.waitForTimeout(150);
      await touch('touchEnd');
      await page.waitForTimeout(400);
      const y1 = await page.evaluate(() => scrollY);
      check(y1 - y0 > 100 && !await page.locator('.f1-project').count(), `a drag on a tile scrolls (${Math.round(y1 - y0)} px) and opens nothing`);
      await enter();
    } else { // Keys only: into a project from a tile and from the list, and out again
      await page.evaluate(() => document.activeElement?.blur());
      await page.locator(`.f1-tile[data-id="${done[0]}"]`).focus();
      await page.keyboard.press('Enter');
      const a = await opened(done[0]);
      await page.keyboard.press('Shift+Tab');
      const arrow = await page.evaluate(() => document.activeElement.className);
      await page.keyboard.press('Enter');
      const b = await closed();
      const home = await page.evaluate(() => document.activeElement.dataset.id);
      check(a && /f1-back/.test(arrow) && b && home === done[0], `by keyboard: opens, closes, and the focus is back on the tile (${home})`);
      for (const id of [...done, ...doing]) {
        if (doing.includes(id)) { await page.locator('#f1-tab-0, #f1-tab-1').and(page.locator('[aria-selected=true]')).focus(); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(900); }
        await page.locator(`.f1-row[data-id="${id}"]`).focus();
        await page.keyboard.press('Enter');
        const ok = await opened(id);
        await page.keyboard.press('Escape');
        check(ok && await closed() && await page.evaluate(() => document.activeElement.dataset.id) === id, `${id}: by keyboard from the list`);
      }
      await enter();
    }

    // English: the page is built again where the visitor is, half way through the change as well
    const speak = async (lang, word) => {
      await page.evaluate((v) => window.__pw.settings.set('lang', v), lang);
      await page.waitForFunction((v) => document.querySelector('.f1-tile[data-id=doing] strong')?.textContent === v, word);
    };
    await holdAt(0.5);
    const big = () => page.evaluate(() => [...document.querySelectorAll('.f1-start :is(.f1-cell, .f1-lamp, .f1-line, .f1-wall i, .f1-tile)')].map((el) => { const c = getComputedStyle(el); return `${c.transform} ${c.opacity}`; }));
    const mid = await big();
    await speak('en', 'In progress');
    const same = (await big()).filter((v, i) => v === mid[i]).length;
    check(mid.length > 30 && same === mid.length && await page.evaluate(() => document.querySelector('.f1-start').matches('.is-on.is-moving')), `a change of language half way stays half way (${same} of ${mid.length} parts in the same place)`);
    await speak('zh', '进行中');
    await enter();
    await speak('en', 'In progress');
    check(await page.evaluate(() => document.querySelector('.f1-start').matches('.is-on:not(.is-moving)') && !document.querySelector('.f1-start').inert), 'a change of language keeps the tiles open');
    await shot('start-en');
    const chinese = [];
    const wideNow = async () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.f1-project')].every((e) => e.scrollWidth <= innerWidth));
    let fits = await wideNow();
    for (const id of done) {
      await press(`.f1-tile[data-id="${id}"]`);
      await opened(id);
      if (id === done[2]) await shot('project-en');
      if (/[\u4e00-\u9fff]/.test(await page.evaluate(() => document.querySelector('.f1-project').innerText))) chinese.push(id);
      fits &&= await wideNow();
      await page.keyboard.press('Escape');
      await closed();
    }
    if (/[\u4e00-\u9fff]/.test(await page.evaluate(() => document.querySelector('.f1-start').innerText + document.querySelector('.f1-list').innerText))) chinese.push('start or list');
    check(chinese.length === 0 && projects.filter((p) => p.repo).every((p) => p.line.zh && p.line.en && p.text.zh && p.text.en), `both languages are complete (${chinese.join() || 'no Chinese left in English'})`);
    check(fits, 'nothing is wider than the window');
    await speak('zh', '进行中');

    // A project's page that is taller than the window begins at its top as well, and its blocks fill whole cells.
    if (mobile) {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.waitForTimeout(500);
      await enter();
      for (const from of ['tile', 'row']) {
        await page.evaluate((k) => document.querySelector(`.f1-${k}[data-id="Undertale-3DS-CN"]`).scrollIntoView({ block: 'center', behavior: 'instant' }), from);
        await page.waitForTimeout(700);
        if (from === 'tile') await enter();
        await press(`.f1-${from}[data-id="Undertale-3DS-CN"]`);
        const ok = await opened('Undertale-3DS-CN');
        const page1 = await page.evaluate(() => {
          const view = document.querySelector('.f1-project');
          const cell = parseFloat(view.style.getPropertyValue('--cell'));
          const cut = [...view.querySelectorAll('.f1-block')].filter((b) => b.scrollHeight > b.clientHeight + 1 || Math.abs(b.offsetHeight / cell - Math.round(b.offsetHeight / cell)) > 0.02);
          return { tall: view.offsetHeight > innerHeight, cut: cut.length };
        });
        check(ok && page1.tall && page1.cut === 0 && await top() === 0, `a small window: a tall project opened from its ${from} begins at the top (${await top()}), no text is cut off (${page1.cut})`);
        await page.keyboard.press('Escape');
        await closed();
      }
      await page.setViewportSize({ width: 414, height: 896 });
      await page.waitForTimeout(500);
    }

    // Less motion: everything just changes over
    await leave();
    const high = () => page.evaluate(() => document.getElementById('spacer').offsetHeight);
    const [vh, tall] = [await page.evaluate(() => innerHeight / 100), await high()];
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction((was) => document.getElementById('spacer').offsetHeight < was, tall);
    check(Math.abs(tall - await high() - 130 * vh) < 2, 'with less motion the screen does not stand still any longer');
    await scrollTo(1);
    await arrive(1);
    const swap = await page.evaluate(() => [document.querySelector('.f1-start').classList.contains('is-on'), document.querySelectorAll('.f1-cell, .f1-lamp').length, document.getAnimations().filter((a) => a.playState === 'running' && a.effect.target.closest('#stage')).length, window.__pw.scroll.hold]);
    await press(`.f1-tile[data-id="${done[0]}"]`);
    const quick = await opened(done[0]);
    const clear = await page.evaluate(() => { const r = document.querySelector('.f1-back').getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.f1-back'); });
    await press('.f1-back');
    await page.waitForTimeout(5200);
    check(swap.join() === 'true,0,0,0' && quick && clear && await closed() && await turned() === 0 && await moving() === 0, `with less motion it only swaps, and no tile turns (${swap})`);
    if (mobile) { // and a page taller than the window begins at its top here too
      await page.setViewportSize({ width: 360, height: 640 });
      await page.waitForTimeout(500);
      await scrollTo(1);
      await arrive(1);
      await press(`.f1-tile[data-id="${done[1]}"]`);
      check(await opened(done[1]) && await top() === 0, `with less motion a tall project begins at the top (${await top()})`);
      await press('.f1-back');
      await closed();
      await page.setViewportSize({ width: 414, height: 896 });
      await page.waitForTimeout(500);
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    // To another device and back
    await page.evaluate(() => window.__pw.scroll.reset());
    await page.evaluate(() => window.__pw.app.switchTo('ndsl'));
    await page.waitForFunction(() => document.getElementById('content').dataset.device === 'ndsl' && !document.querySelector('.f1-start') && !document.querySelector('.f1-list'));
    await page.evaluate(() => window.__pw.app.switchTo('f1'));
    await page.waitForFunction(() => document.querySelector('.f1-start'));
    check(await enter(), 'works again after a visit to another device');
  } catch (e) {
    check(false, `run aborted: ${e.message.split('\n')[0]} ${e.stack.split('\n').find((l) => l.includes('f1.mjs')) || ''}`);
    await shot('aborted').catch(() => {});
  }
  check(problems.size === 0, `no console errors, warnings or requests to others${[...problems].map((p) => `\n        ${p}`).join('')}`);
  await context.close();
  return { name, out, failed };
}

const started = Date.now();
const results = await Promise.all(['desktop', 'mobile'].filter((n) => !opt('only') || opt('only') === n).map(run));
for (const { name, out, failed } of results) console.log(`\n== ${name}: ${failed ? `${failed} FAILED` : 'all passed'}\n${out.join('\n')}`);
console.log(`\n${((Date.now() - started) / 1000).toFixed(0)} s`);
await browser.close();
await server.close();
process.exit(results.some((r) => r.failed) ? 1 : 0);
