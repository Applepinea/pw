// Usage: node tools/test/ipod.mjs [--only desktop,mobile] [--shots <dir>]
// The iPod's menu, settings and games: with wheel and buttons on the device, by touch and keyboard on its page.
// Runs in the installed Chrome with the real model, computer and emulated phone side by side. Exit code 1 when a check fails.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const shots = opt('shots', '.tmp/shots-ipod');
mkdirSync(shots, { recursive: true });
const runs = ['desktop', 'mobile'].filter((r) => !opt('only') || opt('only').split(',').includes(r));

const server = await createServer({
  server: { port: 5311, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [{
    name: 'pw-test-hooks',
    transform(code, id) {
      if (id.endsWith('/src/main.js')) {
        return `${code}\nwindow.__pw = { app, scroll, bus, camera, rendererCtx, config, carousel, screenLayer, settings, page, glide, THREE: await import('three') };`;
      }
      if (id.endsWith('/src/config.js')) return `${code}\nconfig.usePlaceholder = !new URLSearchParams(location.search).has('real');`;
    },
  }],
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

async function run(form) {
  const mobile = form === 'mobile';
  const out = [];
  let failed = 0;
  const check = (ok, msg) => { if (!ok) failed++; out.push(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
  const context = await browser.newContext(mobile
    ? { viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'zh-CN' }
    : { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const problems = new Set();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && problems.add(`${m.type()}: ${m.text().slice(0, 220)}`));
  page.on('pageerror', (e) => problems.add(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.add(`HTTP ${r.status()} ${r.url()}`));
  await page.addInitScript(() => {
    localStorage.setItem('pw.guide', 'sd');
    // Everything that keeps a page busy: animation frames and timers
    window.__raf = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => { window.__raf += 1; return raf(fn); };
    const every = window.setInterval.bind(window);
    window.__timers = 0;
    window.setInterval = (...a) => { window.__timers += 1; return every(...a); };
  });
  const cdp = await context.newCDPSession(page);
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (label) => page.screenshot({ path: `${shots}/${form}-${label}.png` });

  // --- What the iPod is doing ---
  const os = () => page.evaluate(() => {
    const { os: o } = window.__pw.app.getCurrent().instance;
    return { list: o.list, at: o.at, app: Boolean(o.app), state: o.app?.state, score: o.app?.game?.score, line: o.app?.at };
  });
  const until = (fn, arg, ms = 3000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
  const inState = (s) => until((want) => window.__pw.app.getCurrent().instance.os.app?.state === want, s);
  const setting = (key) => page.evaluate((k) => window.__pw.settings.get(k), key);
  /** The bare LCD: its colours, and a number that changes with the picture. */
  const lcd = (onPage = false) => page.evaluate((open) => {
    const g = new OffscreenCanvas(160, 130).getContext('2d', { willReadFrequently: true });
    window.__pw.app.getCurrent().instance.screen.paint(g, { unitPx: 1, open });
    const px = new Uint32Array(g.getImageData(0, 0, 160, 130).data.buffer);
    const edge = [...px.slice(0, 160 * 3), ...px.slice(160 * 127)].every((v) => v === px[0]);
    return { colors: new Set(px).size, edge, hash: px.reduce((h, v) => (h * 31 + v) | 0, 7) };
  }, Number(onPage));
  const idle = async (label) => {
    await wait(450); // a busy computer draws one more frame 220 ms after a movement, sharp again (core/pace.js)
    const n = await page.evaluate(() => [window.__raf, window.__pw.rendererCtx.renderer.info.render.frame]);
    await wait(400);
    const m = await page.evaluate(() => [window.__raf, window.__pw.rendererCtx.renderer.info.render.frame]);
    check(m[0] === n[0] && m[1] === n[1], `nothing runs ${label} (${m[0] - n[0]} frames asked for, ${m[1] - n[1]} drawn)`);
  };
  const scrollP = async (p) => {
    await page.evaluate((v) => window.scrollTo(0, v < 1 ? window.__pw.scroll.distance * v : document.getElementById('spacer').offsetHeight - innerHeight), p);
    await until((v) => window.__pw.scroll.p === v && window.__pw.scroll.target === v, p);
    await wait(100);
  };

  // --- Hands ---
  const point = async (type, x, y) => {
    if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] });
    else if (type === 'move') await page.mouse.move(x, y);
    else { await page.mouse.move(x, y); await page.mouse[type](); }
  };
  const tap = async (x, y) => { await point('down', x, y); await wait(20); await point('up', x, y); await wait(120); };
  const drag = async (x, y, dx, dy, { n = 6, ms = 16, hold = 0 } = {}) => {
    await point('down', x, y);
    for (let i = 1; i <= n; i++) { await point('move', x + (dx * i) / n, y + (dy * i) / n); await wait(ms); }
    await wait(hold);
    await point('up', x + dx, y + dy);
    await wait(60);
  };
  /** A point on a button of the model, or on the wheel at an angle. */
  const spots = await (async () => {
    await page.goto(`${base}?real${mobile ? '&pan=1' : ''}`);
    check(await until(() => window.__pw?.app.getCurrentId() === 'ipod' && document.getElementById('loading').hidden, null, 20000), 'loads');
    await until(() => document.querySelector('.ipod-rows button'), null, 5000);
    await until(() => window.__pw.app.isPrepared(), null, 20000);
    return page.evaluate(() => {
      const { app, camera, THREE } = window.__pw;
      const px = (v) => { v.project(camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; };
      const wheel = app.getRoot().getObjectByName('wheel_center');
      const { radiusInner: a, radiusOuter: b } = wheel.userData;
      const at = (r, turn) => px(wheel.localToWorld(new THREE.Vector3(Math.cos(turn) * r, Math.sin(turn) * r, 0)));
      const ring = b * 1.12; // the four buttons lie around the wheel
      return {
        btn_select: at(0, 0), btn_menu: at(ring, Math.PI / 2), btn_prev: at(ring, Math.PI), btn_next: at(ring, 0), btn_play: at(ring, -Math.PI / 2),
        center: at(0, 0), r: Math.hypot(...at((a + b) / 2, 0).map((v, i) => v - at(0, 0)[i])),
      };
    });
  })();
  const button = async (name) => { await tap(...spots[`btn_${name}`]); await wait(60); };
  const rim = (turn) => [spots.center[0] + Math.cos(turn) * spots.r, spots.center[1] + Math.sin(turn) * spots.r];
  /** Clicks of the wheel, clockwise positive. */
  const wheel = async (clicks) => {
    const n = Math.max(4, Math.abs(clicks) * 2);
    const turn = Math.sign(clicks) * (Math.abs(clicks) + 0.3) * (Math.PI / 12);
    await point('down', ...rim(-2.2));
    for (let i = 1; i <= n; i++) await point('move', ...rim(-2.2 + (turn * i) / n));
    await point('up', ...rim(-2.2 + turn));
    await wait(80);
  };
  /** Middle of row i on the page, or any point of the LCD in its own pixels. */
  const onLcd = (x, y) => page.evaluate(([px, py]) => {
    const { app, screenLayer } = window.__pw;
    const { left, top, k } = screenLayer.place(app.getCurrent().instance.screen);
    return [left + px * k, top + py * k];
  }, [x, y]);
  const rowTap = async (i) => tap(...await onLcd(70, 30 + i * 18));
  const names = () => page.locator('.ipod-rows button').evaluateAll((list) => list.map((b) => b.getAttribute('aria-label')).join(' | '));

  try {
    // --- The device: wheel and buttons ---
    const first = await lcd();
    check(first.colors === 2 && first.edge, `the LCD has two colours and a clear edge (${first.colors})`);
    await idle('while the menu is shown');
    await wheel(3);
    const a = (await os()).at;
    await wheel(-1);
    const b = (await os()).at;
    await wheel(9);
    check(a === 3 && b === 2 && (await os()).at === 5, `the wheel moves the selection and stops at the end (${a}, ${b}, ${(await os()).at})`);
    await button('prev');
    const c = (await os()).at;
    await button('next');
    check(c === 4 && (await os()).at === 5, `so do the side buttons (${c}, ${(await os()).at})`);
    check((await lcd()).hash !== first.hash, 'and the picture follows');

    await wheel(-3);
    const bg = () => page.evaluate(() => window.__pw.app.getCurrent().instance.screen.bg);
    const lit = await bg();
    await button('select');
    check(lit === '#cdd1d4' && await bg() === '#a3ae8c' && await setting('backlight') === false && (await lcd()).colors === 2, `backlight off: green (${await bg()})`);
    await shot('device-green');
    await button('select');
    check(await bg() === lit, 'and on again: black and white');
    await wheel(1);
    await button('select');
    check(await setting('muted') === true, 'sound off');
    await button('select');
    check(await setting('muted') === false, 'sound on');
    await wheel(-2);
    await button('select');
    check((await os()).list === 'theme' && (await os()).at === 0, 'appearance opens its list, on the current choice');
    await wheel(2);
    await button('select');
    check(await setting('theme') === 'dark' && await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'dark appearance');
    await shot('device-dark');
    await wheel(-1);
    await button('select');
    check(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'light appearance');
    await wheel(-1);
    await button('select');
    await button('menu');
    check((await os()).list === 'main' && (await os()).at === 1 && await setting('theme') === 'system', 'follows the system again, MENU leads back to the same row');
    await wheel(-1);
    await button('select');
    await wheel(1);
    await button('select');
    await until(() => document.documentElement.lang === 'en' && document.querySelector('.ipod-about h2')?.textContent === 'This Site');
    check(await setting('lang') === 'en' && (await os()).list === 'lang', 'English, and the list stays where it was');
    await button('menu');
    await shot('device-en');
    await button('select');
    await wheel(-1);
    await button('select');
    await button('menu');
    check(await setting('lang') === 'zh', 'Chinese again');
    await wheel(5);
    await button('select');
    check((await os()).list === 'about' && (await os()).at === 0, 'About has a list of its own: the site, and the licences');
    await shot('device-about');
    await button('select');
    await until(() => window.__pw.app.getCurrent().instance.os.app);
    const text0 = await lcd();
    await wheel(2);
    check((await os()).line === 2 && (await lcd()).hash !== text0.hash, 'the text about the site scrolls with the wheel');
    await shot('device-site');
    await idle('while the text is shown');
    await button('menu');
    check(!(await os()).app && (await os()).list === 'about', 'MENU leaves the text');
    await wheel(1);
    await button('select');
    await until(() => window.__pw.app.getCurrent().instance.os.app);
    await wheel(4);
    const told = await page.evaluate(() => window.__pw.app.getCurrent().instance.os.app.lines.join(' '));
    check(['Antonio Gomez', 'Christopher Turner', 'dhimasdc9', 'DavidKlein'].every((n) => told.includes(n)), 'the licences name every author');
    await shot('device-licences');
    await button('menu');
    await button('menu');
    check((await os()).list === 'main' && (await os()).at === 5, 'and MENU goes back to the first list');

    // --- Games on the device ---
    await wheel(-1);
    await button('select');
    check((await os()).list === 'extras', 'extras');
    await button('select');
    check(await inState('ready'), 'brick explains itself first');
    await idle('before a game starts');
    await button('select');
    await inState('play');
    await button('select'); // serve
    // The finger follows the ball round the wheel.
    let turn = -2.2;
    await point('down', ...rim(turn));
    for (let i = 0; i < 500; i++) {
      const s = await page.evaluate(() => { const { game, state } = window.__pw.app.getCurrent().instance.os.app; return { state, score: game.score, off: game.ball.x + 1.5 - game.x }; });
      if (s.score >= 50 || s.state !== 'play') break;
      turn += Math.max(-0.5, Math.min(0.5, s.off / 25));
      await point('move', ...rim(turn));
      await wait(12);
    }
    await point('up', ...rim(turn));
    const brick = await os();
    check(brick.score >= 50 && brick.state === 'play', `brick is played with the wheel (${brick.score} points)`);
    check((await lcd()).colors === 2, 'a game is one bit too');
    await shot('device-brick');
    await button('play');
    check(await inState('pause'), 'the play button pauses');
    await idle('while a game is paused');
    await button('select');
    await inState('play');
    await scrollP(0.4);
    check(await inState('pause'), 'scrolling away pauses');
    await scrollP(0);
    await button('select');
    await inState('play');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    check(await inState('pause'), 'a hidden window pauses');
    await page.evaluate(() => { delete document.hidden; });
    await button('select');
    await inState('play');
    await page.evaluate(() => window.__pw.app.switchTo('ndsl'));
    await until(() => window.__pw.app.getCurrentId() === 'ndsl' && !window.__pw.carousel.active);
    await idle('while another device is shown');
    await page.evaluate(() => window.__pw.app.switchTo('ipod'));
    await until(() => window.__pw.app.getCurrentId() === 'ipod' && !window.__pw.carousel.active);
    check((await os()).state === 'pause', 'another device pauses');
    await button('menu');
    const gone = await os();
    check(!gone.app && gone.list === 'extras', 'MENU leaves the game');
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('pw.best')).brick) >= brick.score, 'the best score is kept');

    await wheel(1);
    await button('select');
    await inState('ready');
    await button('select');
    const board = () => page.evaluate(() => window.__pw.app.getCurrent().instance.os.app.game.board.join());
    const moved = [];
    for (const way of ['prev', 'up', 'next', 'down', 'prev', 'up', 'next', 'down', 'prev', 'up', 'next', 'down', 'prev', 'down', 'next', 'up']) {
      const was = await board();
      if (way === 'up' || way === 'down') await wheel(way === 'up' ? -4 : 4);
      else await button(way);
      if (await board() !== was) moved.push(way);
      if ((await os()).score >= 8 && new Set(moved).size === 4) break;
    }
    check((await os()).score >= 4 && new Set(moved).size === 4, `2048 is played with wheel and buttons in all four directions (${(await os()).score} points)`);
    await shot('device-2048');
    await idle('between two moves of 2048');
    await button('menu');

    await wheel(1);
    await button('select');
    await inState('ready');
    await button('select');
    await inState('play');
    const piece = () => page.evaluate(() => { const { piece: p } = window.__pw.app.getCurrent().instance.os.app.game; return { x: p.x, y: p.y, n: p.n, at: p.at.join(';') }; });
    const p0 = await piece();
    await wheel(2);
    const p1 = await piece();
    await wheel(-3);
    const p2 = await piece();
    check(p1.x === p0.x + 2 && p2.x === p1.x - 3, `the wheel moves the piece, one square per click (${p0.x}, ${p1.x}, ${p2.x})`);
    // A piece that looks different when turned
    for (let i = 0; i < 8 && (await piece()).n === 2; i++) await button('next');
    const p3 = await piece();
    await button('select');
    check((await piece()).at !== p3.at, 'the middle button turns it');
    /** Fill the lowest row except where the piece will land, so that dropping it completes the row. */
    const almost = () => page.evaluate(() => {
      const { game } = window.__pw.app.getCurrent().instance.os.app;
      for (const row of game.grid) row.fill(0);
      const low = Math.max(...game.piece.at.map(([, y]) => y));
      const cols = game.piece.at.filter(([, y]) => y === low).map(([x]) => x + game.piece.x);
      game.grid.at(-1).forEach((_, x, row) => { row[x] = cols.includes(x) ? 0 : 1; });
      return game.score;
    });
    const s0 = await almost();
    await button('next');
    await wait(300);
    const s1 = (await os()).score;
    // Of the 10 squares in the row and the rest of the piece, only what was above the row is left.
    const left = await page.evaluate(() => window.__pw.app.getCurrent().instance.os.app.game.grid.flat().filter(Boolean).length);
    check(s1 >= s0 + 100 && left < 4, `blocks: a full row counts and disappears (${s0} -> ${s1}, ${left} squares left)`);
    await shot('device-blocks');
    for (let i = 0; i < 40 && (await os()).state === 'play'; i++) await button('next');
    check((await os()).state === 'over', 'the game ends when there is no room left');
    await idle('after the end of a game');
    await shot('device-over');
    await wait(400);
    await button('select');
    check((await os()).state === 'play' && (await os()).score < 100, 'and can be played again');
    await button('menu');
    await button('menu');
    await idle('after leaving the games');

    // --- The page ---
    await scrollP(1);
    check(await names() === '语言：中文 | 外观：跟随系统 | 背光：开 | 音效：开 | 附加功能 | 关于', `every row is a button with a name (${await names()})`);
    await shot('page-menu');
    await rowTap(2);
    check(await bg() === '#a3ae8c' && await page.evaluate(() => document.getElementById('content').style.getPropertyValue('--bg')) === '#a3ae8c', 'a tap on backlight turns page and screen green');
    await shot('page-green');
    await rowTap(2);
    await rowTap(3);
    check(await setting('muted') === true && (await names()).includes('音效：关'), 'a tap on sound');
    await rowTap(3);
    await rowTap(1);
    await rowTap(2);
    check(await setting('theme') === 'dark' && await page.locator('.ipod-rows button').nth(2).getAttribute('aria-pressed') === 'true', 'a tap on dark');
    await shot('page-theme');
    await rowTap(0);
    await tap(...await onLcd(20, 10));
    check((await os()).list === 'main' && await page.locator('.ipod-back').isHidden(), 'MENU on the screen leads back');
    await rowTap(0);
    await rowTap(1);
    await until(() => document.querySelector('.ipod-rows button')?.getAttribute('aria-label') === '中文' && document.querySelector('.ipod-back').getAttribute('aria-label') === 'Back');
    await tap(...await onLcd(20, 10));
    check(await names() === 'Language: English | Appearance: System | Backlight: On | Sound: On | Extras | About', `English by touch (${await names()})`);
    await shot('page-en');
    await rowTap(0);
    await rowTap(0);
    await until(() => document.querySelector('.ipod-back')?.getAttribute('aria-label') === '返回');
    await tap(...await onLcd(20, 10));
    await idle('while the page shows the menu');
    const y1 = await page.evaluate(() => scrollY);
    if (mobile) {
      const before = await os();
      await drag(...await onLcd(70, 100), 0, -220, { hold: 200 });
      const y2 = await page.evaluate(() => scrollY);
      check(y2 > y1 + 150 && JSON.stringify(await os()) === JSON.stringify(before), `a swipe over the menu scrolls the page and chooses nothing (${Math.round(y2 - y1)} px)`);
      await scrollP(1);
    } else {
      await page.mouse.move(...await onLcd(70, 100));
      await page.mouse.wheel(0, 200);
      await wait(300);
      check(await page.evaluate(() => scrollY) > y1 + 150, 'the mouse wheel scrolls the page');
      await scrollP(1);
      // Keyboard
      await page.mouse.move(5, 5);
      await page.evaluate(() => { document.activeElement.blur(); while (window.__pw.app.getCurrent().instance.os.turn(-1)); });
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      check((await os()).list === 'theme', 'arrow and Enter open a list');
      await page.keyboard.press('Escape');
      check((await os()).list === 'main' && (await os()).at === 1, 'Escape goes back');
      await page.locator('.ipod-rows button').nth(2).focus();
      await page.keyboard.press('ArrowDown');
      check((await os()).at === 3 && await page.evaluate(() => document.activeElement.getAttribute('aria-label')) === '音效：开', 'the focus moves with the arrows');
      await page.keyboard.press('Space');
      check(await setting('muted') === true, 'and Space presses the button');
      await page.keyboard.press('Enter');
      check(await setting('muted') === false, 'so does Enter');
      await page.locator('.ipod-rows button').nth(0).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await until(() => document.querySelector('.ipod-back')?.getAttribute('aria-label') === 'Back');
      check(await page.evaluate(() => document.activeElement.getAttribute('aria-label')) === 'English', 'the focus survives a change of language');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await until(() => document.querySelector('.ipod-back')?.getAttribute('aria-label') === '返回');
      await page.keyboard.press('Escape');
    }

    // --- Games on the page ---
    const still = () => page.evaluate(() => scrollY);
    const y0 = await still();
    await rowTap(4);
    await rowTap(0);
    await inState('ready');
    await shot('page-brick-ready');
    await tap(...await onLcd(80, 112));
    await inState('play');
    await tap(...await onLcd(80, 112));
    const low = mobile ? 160 : 122; // a finger stays below the screen, a mouse in the window
    if (mobile) await point('down', ...await onLcd(80, low));
    for (let i = 0; i < 500; i++) {
      const s = await page.evaluate(() => { const { game, state } = window.__pw.app.getCurrent().instance.os.app; return { state, score: game.score, x: game.ball.x + 1.5 }; });
      if (s.score >= 50 || s.state !== 'play') break;
      await point('move', ...await onLcd(s.x, low));
      await wait(12);
    }
    if (mobile) await point('up', 0, 0);
    check((await os()).score >= 50, `brick by ${mobile ? 'finger, below the screen' : 'mouse'} (${(await os()).score} points)`);
    await shot('page-brick');
    if (mobile) {
      await drag(...await onLcd(80, 60), 0, -200);
      check(await still() === y0, 'a finger in the game does not scroll the page');
      await drag(200, 200, 0, 120, { hold: 200 }); // held still at the end, or the page rolls on
      check(await still() < y0 - 60 && (await os()).state === 'pause', 'above the screen it does, and the game pauses');
      await scrollP(1);
    } else {
      await page.mouse.wheel(0, 500);
      check(await inState('pause'), 'reading on pauses the game');
      await scrollP(1);
      await page.keyboard.press('Space');
      check(await inState('play'), 'Space goes on');
      const x0 = await page.evaluate(() => window.__pw.app.getCurrent().instance.os.app.game.x);
      await page.keyboard.down('ArrowLeft');
      await wait(200);
      await page.keyboard.up('ArrowLeft');
      const x1 = await page.evaluate(() => window.__pw.app.getCurrent().instance.os.app.game.x);
      await wait(150);
      check(x1 < x0 - 10 || x1 < 20, `the arrow keys move the paddle (${x0.toFixed(0)} -> ${x1.toFixed(0)})`);
      check(await page.evaluate(() => window.__pw.app.getCurrent().instance.os.app.game.x) === x1, 'as long as they are held');
    }
    await tap(...await onLcd(20, 10));
    check(!(await os()).app, 'MENU on the screen leaves the game');

    await rowTap(1);
    await inState('ready');
    await tap(...await onLcd(80, 112));
    const went = [];
    for (const way of ['left', 'up', 'right', 'down', 'left', 'up', 'right', 'down', 'left', 'up', 'right', 'down', 'left', 'down', 'right', 'up']) {
      const was = await board();
      const [dx, dy] = { left: [-60, 5], right: [60, 5], up: [5, -60], down: [5, 60] }[way];
      if (mobile) await drag(...await onLcd(80, 75), dx, dy);
      else await page.keyboard.press(`Arrow${way[0].toUpperCase()}${way.slice(1)}`);
      await wait(130);
      if (await board() !== was) went.push(way);
      if ((await os()).score >= 8 && new Set(went).size === 4) break;
    }
    check((await os()).score >= 4 && new Set(went).size === 4, `2048 by ${mobile ? 'swipes' : 'arrow keys'} (${(await os()).score} points)`);
    await page.evaluate(() => { const { board: tiles } = window.__pw.app.getCurrent().instance.os.app.game; [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 0, 0, 2, 0, 4].forEach((v, i) => { tiles[i] = v; }); });
    if (mobile) await drag(...await onLcd(80, 75), 0, 60); else await page.keyboard.press('ArrowDown');
    await wait(200);
    await shot('page-2048');
    await tap(...await onLcd(20, 10));

    await rowTap(2);
    await inState('ready');
    await shot('page-blocks-ready');
    await tap(...await onLcd(80, 112));
    await inState('play');
    const drop = async () => { if (mobile) await drag(...await onLcd(80, 40), 0, 110, { n: 4, ms: 8 }); else await page.keyboard.press('Space'); await wait(60); };
    for (let i = 0; i < 8 && (await piece()).n === 2; i++) await drop();
    const q0 = await piece();
    if (mobile) await drag(...await onLcd(60, 60), 70, 4, { hold: 60 }); // 29 LCD pixels: three squares
    else for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    const q1 = await piece();
    if (mobile) await tap(...await onLcd(80, 60)); else await page.keyboard.press('ArrowUp');
    const q2 = await piece();
    check(q1.x === q0.x + 3 && q2.at !== q1.at, `blocks: moved and turned by ${mobile ? 'finger' : 'keys'} (${q0.x} -> ${q1.x})`);
    const t0 = await almost();
    await drop();
    await wait(300);
    check((await os()).score >= t0 + 100, `blocks: dropped into a full row (${t0} -> ${(await os()).score})`);
    for (let i = 0; i < 5; i++) await drop();
    await shot('page-blocks');
    if (!mobile) await page.keyboard.press('Escape'); else await tap(...await onLcd(20, 10));
    check(!(await os()).app && (await os()).list === 'extras', `${mobile ? 'MENU, right after flicking,' : 'Escape'} leaves blocks`);
    await shot('page-extras');
    await tap(...await onLcd(20, 10));
    check(await still() === y0, 'the page has not moved');

    // --- About this site ---
    await rowTap(5);
    check((await os()).list === 'about', 'About opens its list on the page too');
    await rowTap(1);
    await wait(1100);
    const topOf = (q) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top, q);
    const lower = await topOf('.ipod-credits');
    await shot('page-licences');
    await page.evaluate(() => window.scrollTo(0, document.getElementById('spacer').offsetHeight - innerHeight));
    await wait(300);
    await rowTap(0);
    await wait(1100);
    const top = await topOf('.ipod-about');
    const apart = await topOf('.ipod-credits');
    check(Math.abs(lower) < 60 && Math.abs(top) < 3 && !(await os()).app, `both scroll down to their text (${lower.toFixed(1)}, ${top.toFixed(1)})`);
    check(apart >= page.viewportSize().height, `the licences are not on the same screen as the introduction (${apart.toFixed(0)})`);
    await shot('page-about');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await wait(200);
    await shot('page-end');
    const about = await page.evaluate(() => {
      const el = document.getElementById('content');
      return { text: el.innerText, links: el.querySelectorAll('a[href*="sketchfab"]').length, wide: document.documentElement.scrollWidth - innerWidth };
    });
    check(/个人网站/.test(about.text) && /Fusion Pixel/.test(about.text) && ['Antonio Gomez', 'Christopher Turner', 'dhimasdc9', 'DavidKlein'].every((n) => about.text.includes(n)) && about.links === 4, 'it says what the site is, and names the font and all authors, with links');
    check(!/TODO|待定|TBD/i.test(about.text) && about.wide <= 0, 'no placeholders, nothing sticks out');
    await idle('at the end of the page');
    await page.reload();
    await until(() => window.__pw?.app.getCurrentId() === 'ipod');
    check(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('pw.best'))).sort().join()) === 'blocks,brick,twenty', 'best scores survive a reload');
  } catch (e) {
    check(false, `run aborted: ${e.message.split('\n')[0]} ${e.stack.match(/ipod\.mjs:\d+/)?.[0] ?? ''}`);
    await shot('aborted').catch(() => {});
  }
  check(problems.size === 0, `no console errors${problems.size ? `:\n        ${[...problems].join('\n        ')}` : ''}`);
  await context.close();
  return { form, out, failed };
}

const started = Date.now();
const results = await Promise.all(runs.map(run));
await browser.close();
await server.close();
for (const { form, out, failed } of results) console.log(`\n== ${form}: ${failed ? `${failed} FAILED` : 'all ok'}\n${out.join('\n')}`);
console.log(`\n${((Date.now() - started) / 1000).toFixed(0)} s`);
process.exit(results.some((r) => r.failed) ? 1 : 0);
