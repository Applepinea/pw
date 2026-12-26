// Usage: node tools/test/e2e.mjs [--only desktop-real,mobile-placeholder,...] [--part home,devices,page] [--ids ipod,f1] [--shots <dir>]
// The parts do not depend on each other: run them side by side to save time (tools/test/all.mjs). --ids limits `devices`.
// Drives the site in the installed Chrome (desktop and emulated phone, placeholder and real models) and checks
// PLAN.md behaviour. All runs go in parallel against one dev server. Exit code 1 when a check fails.
// The page is served as is, except that main.js also exposes its internals as window.__pw.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const shots = opt('shots', '.tmp/shots');
mkdirSync(shots, { recursive: true });

const IDS = ['ipod', 'ndsl', 'f1', 'hasselblad'];
const part = (name) => opt('part', 'home,devices,page').split(',').includes(name);
const BUTTON = { ipod: 'btn_menu', ndsl: null, f1: 'btn_l2', hasselblad: 'btn_shutter' };
const runs = ['desktop-placeholder', 'desktop-real', 'mobile-placeholder', 'mobile-real']
  .filter((r) => !opt('only') || opt('only').split(',').includes(r));

const server = await createServer({
  server: { port: 5210, hmr: false, watch: null },
  logLevel: 'error',
  plugins: [{
    name: 'pw-test-hooks',
    transform(code, id) {
      if (id.endsWith('/src/main.js')) {
        return `${code}\nwindow.__pw = { app, scroll, bus, camera, rendererCtx, config, carousel, screenLayer, settings, page, glide, THREE: await import('three') };`;
      }
      if (id.endsWith('/src/config.js')) {
        return `${code}\nconfig.usePlaceholder = !new URLSearchParams(location.search).has('real');\nconfig.startLimitMs = Number(new URLSearchParams(location.search).get('limit')) || 15000;`;
      }
    },
  }],
});
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });

async function run(name) {
  const [form, kind] = name.split('-');
  const mobile = form === 'mobile';
  const out = [];
  let failed = 0;
  const check = (ok, msg) => { if (!ok) failed++; out.push(`${ok ? 'ok   ' : 'FAIL '} ${msg}`); };
  const context = await browser.newContext(mobile
    ? { viewport: { width: 414, height: 896 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'zh-CN' }
    : { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await context.newPage();
  // Phones are tested as an iPhone, which hides its memory and most cores.
  if (mobile) await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined });
    Object.defineProperty(Navigator.prototype, 'hardwareConcurrency', { get: () => 2 });
  });
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    window.__clicks = 0;
    AudioBufferSourceNode.prototype.start = function (...a) { window.__clicks++; return start.apply(this, a); };
  });
  // Someone who has been here before: the first-time hints have a check of their own at the end.
  await page.addInitScript(() => { if (!sessionStorage.newcomer) localStorage.setItem('pw.guide', 'sd'); });
  page.setDefaultTimeout(5000);
  const problems = new Set();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())
    && problems.add(`${m.type()}: ${m.text().slice(0, 220)}`));
  page.on('framenavigated', (f) => f === page.mainFrame() && out.push(`      navigated: ${f.url()}`));
  page.on('pageerror', (e) => problems.add(`pageerror: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.add(`HTTP ${r.status()} ${r.url()}`));

  const current = () => page.evaluate(() => window.__pw.app.getCurrentId());
  const settle = (id) => page.waitForFunction((want) => window.__pw?.app.getCurrentId() === want
    && document.getElementById('loading').hidden, id, { timeout: 15000 }).then(() => true, () => false);
  const still = () => page.waitForFunction(() => !window.__pw.carousel.active, null, { timeout: 3000 }).then(() => true, () => false);
  const goto = async (id) => {
    await page.evaluate((x) => { window.__pw.scroll.reset(); return window.__pw.app.switchTo(x); }, id);
    return (await settle(id)) && still();
  };
  const scrollP = async (p) => {
    await page.evaluate((v) => window.scrollTo(0, v < 1 ? window.__pw.scroll.distance * v : document.getElementById('spacer').offsetHeight - innerHeight), p);
    await page.waitForFunction((v) => Math.abs(window.__pw.scroll.p - v) < 0.005 && window.__pw.scroll.p === window.__pw.scroll.target, p, { timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(80);
  };
  const shot = (label) => page.screenshot({ path: `${shots}/${name}-${label}.jpg`, type: 'jpeg', quality: 80 });
  const cdp = await context.newCDPSession(page);
  // Starts in the empty area under the device: on the iPod wheel a drag turns the wheel instead.
  const swipe = async (dx, dy = 0) => {
    const [x, y] = mobile ? [207, 780] : [720, 450];
    const at = (t) => [{ x: x + dx * t, y: y + dy * t }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let i = 1; i <= 6; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 6) });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // iPod wheel: a clockwise half turn, starting between two buttons (the placeholder has them on the ring)
  const wheel = async () => {
    const pts = await page.evaluate(() => {
      const { app, camera, THREE, bus } = window.__pw;
      const o = app.getRoot().getObjectByName('wheel_center');
      const r = (o.userData.radiusInner + o.userData.radiusOuter) / 2;
      window.__steps = [];
      window.__offW?.();
      window.__offW = bus.on('wheel:step', (d) => window.__steps.push(d.dir));
      window.__clicks = 0;
      return Array.from({ length: 25 }, (_, i) => {
        const a = Math.PI / 4 - (i / 24) * (Math.PI + 0.05);
        const v = o.localToWorld(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)).project(camera);
        return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
      });
    });
    const drag = async (list) => {
      if (mobile) {
        for (const [i, [x, y]] of list.entries()) {
          await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y }] });
          await page.waitForTimeout(12);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.move(...list[0]);
        await page.mouse.down();
        for (const pt of list) await page.mouse.move(...pt);
        await page.mouse.up();
      }
      await page.waitForTimeout(120);
      return page.evaluate(() => {
        const r = [window.__steps.length, window.__steps.reduce((a, b) => a + b, 0), window.__clicks, scrollY];
        window.__steps = [];
        window.__clicks = 0;
        return r;
      });
    };
    const a = await drag(pts);
    check(a[0] === 12 && a[1] === 12, `wheel half turn clockwise gives 12 steps down (${a[0]}, sum ${a[1]})`);
    check(a[2] === 12, `every wheel step clicks (${a[2]})`);
    const b = await drag([...pts].reverse());
    check(b[1] === -12, `turning back gives 12 steps up (${b[1]})`);
    check(a[3] === 0 && b[3] === 0 && await current() === 'ipod', `turning the wheel neither scrolls (${a[3]}, ${b[3]}) nor switches`);
    await page.evaluate(() => window.__pw.bus.emit('sound:change', { muted: true }));
    const c = await drag(pts);
    check(c[0] === 12 && c[2] === 0, `muted wheel is silent (${c[2]} clicks)`);
    await page.evaluate(() => window.__pw.bus.emit('sound:change', { muted: false }));
    await shot('ipod-wheel');
  };
  const camState = () => page.evaluate(() => [...window.__pw.camera.position.toArray(), ...window.__pw.camera.quaternion.toArray()]);

  try {
    await page.goto(`${base}${kind === 'real' ? `?real${mobile ? '&pan=1' : ''}` : ''}`);
    check(await settle('ipod'), 'loads and shows ipod first');
    // Every device is loaded and warmed up behind the loading screen, so the first slide costs no more than others.
    const warm = kind === 'placeholder' || await page.evaluate(() => window.__pw.app.isPrepared());
    await page.waitForTimeout(400);

    if (kind === 'real') {
      const programs = () => page.evaluate(() => window.__pw.rendererCtx.renderer.info.programs.length);
      const n = await programs();
      check(warm, 'all devices are prepared when the loading screen goes');
      for (const id of [...IDS.slice(1), 'ipod']) await goto(id);
      check(await programs() === n, `no shader is compiled when a device first appears (${n})`);
      await page.waitForTimeout(300);
    }
    if (part('home')) {
      if (kind === 'real') {
        // A slow connection: the Hasselblad does not arrive. The site opens without it and takes it up later.
        const slow = await context.newPage();
        await slow.route('**/hasselblad.glb*', async (route) => { await new Promise((r) => { setTimeout(r, 6000); }); await route.continue().catch(() => {}); });
        await slow.goto(`${base}?real&limit=2500`);
        await slow.waitForFunction(() => window.__pw);
        const early = await slow.evaluate(async () => { const { app } = window.__pw; const busy = app.isStarting(); app.next(); return busy && app.getCurrentId() !== 'ndsl'; });
        await slow.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 12000 });
        const open = await slow.evaluate(async () => { const { app } = window.__pw; const some = !app.isPrepared() && app.getCurrentId() === 'ipod'; await app.next(); return some && app.getCurrentId() === 'ndsl'; });
        check(early && open, `on a slow connection the site opens without the last device (${early}, ${open})`);
        check(await slow.waitForFunction(() => window.__pw.app.isPrepared(), null, { timeout: 15000 }).then(() => true, () => false), 'and gets it ready later on');
        await slow.close();
        await page.bringToFront();
      }
      // On-demand rendering
      const frames = () => page.evaluate(() => window.__pw.rendererCtx.renderer.info.render.frame);
      const f0 = await frames();
      await page.waitForTimeout(700);
      check((await frames()) - f0 === 0, `idle page renders no frames (${(await frames()) - f0})`);

      if (mobile) {
        const dpr = await page.evaluate(() => {
          const { renderer } = window.__pw.rendererCtx;
          return [renderer.getPixelRatio(), renderer.getContext().getContextAttributes().antialias];
        });
        check(dpr[0] === 3 && dpr[1], `phone renders at full resolution, antialiased (${dpr})`);
        // Safari's address bar: innerHeight changes while scrolling, the canvas must keep its shape and the view.
        await goto('f1');
        const bar = await page.evaluate(async () => {
          const { app, camera, THREE } = window.__pw;
          const el = document.getElementById('scene');
          const state = () => [el.width / el.height, el.clientWidth / el.clientHeight, camera.aspect, camera.position.z];
          const full = innerHeight;
          const frame = () => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
          const a = state();
          const own = Object.getOwnPropertyDescriptor(window, 'innerHeight');
          Object.defineProperty(window, 'innerHeight', { value: full - 110, configurable: true });
          document.querySelector('.safe-probe').style.height = `${full - 110}px`;
          dispatchEvent(new Event('resize'));
          await frame();
          const b = state();
          const mid = new THREE.Box3().setFromObject(app.getRoot(), true).getCenter(new THREE.Vector3()).project(camera);
          const y = (1 - mid.y) / 2 * full;
          Object.defineProperty(window, 'innerHeight', own);
          document.querySelector('.safe-probe').style.height = '';
          dispatchEvent(new Event('resize'));
          await frame();
          return { a, b, y, want: (full - 110) / 2 };
        });
        check(Math.abs(bar.b[0] - bar.b[1]) < 0.002 && Math.abs(bar.b[2] - bar.b[1]) < 0.002 && Math.abs(bar.a[0] - bar.b[0]) < 0.002,
          `address bar does not stretch the picture (${bar.b.slice(0, 3).map((v) => v.toFixed(4))})`);
        check(Math.abs(bar.y - bar.want) < 6, `device is centred in the part always visible (${bar.y.toFixed(0)} of ${bar.want})`);
        await goto('ipod');
      }

      // Switching
      const press = (x) => (mobile ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 780 }] })
        : page.mouse.move(x, 780).then(() => page.mouse.down()));
      const moveTo = (x) => (mobile ? cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: 780 }] })
        : page.mouse.move(x, 780));
      const lift = () => (mobile ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up());
      await page.waitForTimeout(kind === 'real' ? 2500 : 300); // neighbours are loaded in the background
      // The page's own picture, column by column: how far the drag moved the device
      const middle = async () => {
        const { data, info } = await sharp(await page.screenshot({ scale: 'css' })).greyscale().raw().toBuffer({ resolveWithObject: true });
        const y = Math.round(info.height * 0.42);
        let [n, sum] = [0, 0];
        for (let x = 0; x < info.width; x++) {
          if (Math.abs(data[y * info.width + x] - data[2 * info.width + 2]) > 8) { n++; sum += x; }
        }
        return n ? sum / n : -1;
      };
      const w = mobile ? 414 : 1440;
      const m0 = await middle();
      await press(w * 0.4);
      for (const f of [0.45, 0.5, 0.55, 0.6]) { await moveTo(w * f); await page.waitForTimeout(30); }
      await page.waitForTimeout(120);
      const m1 = await middle();
      await shot('drag');
      await moveTo(w * 0.42);
      await page.waitForTimeout(150);
      await lift();
      check(m1 - m0 > w * 0.02, `the device follows the finger (${m0.toFixed(0)} -> ${m1.toFixed(0)} px)`);
      check(await still() && await current() === 'ipod', `a drag taken back stays on the device (${await current()})`);
      check(Math.abs(await middle() - m0) < 1.5, 'and it springs back to the middle');
      const slid = await page.evaluate(async () => {
        const { app, carousel } = window.__pw;
        await app.next();
        const a = carousel.active;
        await new Promise((r) => { setTimeout(r, 1100); });
        const f = window.__pw.rendererCtx.renderer.info.render.frame;
        await new Promise((r) => { setTimeout(r, 300); });
        const idle = window.__pw.rendererCtx.renderer.info.render.frame === f;
        const shown = app.getRoot().parent.children.filter((o) => o.visible && o.getObjectByName(app.getEnterTarget().name)).length;
        return [a, !carousel.active, idle, shown === 1];
      });
      check(slid.every(Boolean), `switching slides, then stops drawing with one device left (${slid})`);
      await goto('ipod');
      if (mobile) {
        await swipe(-180);
        check(await settle('ndsl'), `swipe left -> ndsl (${await current()})`);
        await swipe(180);
        check(await settle('ipod'), `swipe right -> ipod (${await current()})`);
        await swipe(-20, -300);
        await page.waitForTimeout(300);
        const [y, id] = [await page.evaluate(() => scrollY), await current()];
        check(y > 50 && id === 'ipod', `vertical swipe scrolls (${Math.round(y)} px) and does not switch`);
        await page.waitForTimeout(700);
        await page.evaluate(() => window.__pw.scroll.reset());
      } else {
        await page.keyboard.press('ArrowRight');
        check(await settle('ndsl'), `ArrowRight -> ndsl (${await current()})`);
        await page.keyboard.press('ArrowLeft');
        check(await settle('ipod'), `ArrowLeft -> ipod (${await current()})`);
        await page.mouse.move(1000, 820);
        await page.mouse.down();
        await page.mouse.move(700, 825, { steps: 5 });
        await page.mouse.up();
        check(await settle('ndsl'), `mouse drag left -> ndsl (${await current()})`);
        await page.mouse.wheel(-90, 0);
        check(await settle('ipod'), `horizontal wheel -> ipod (${await current()})`);
      }
      await page.evaluate(() => window.__pw.glide.to(0, 0.1)); // also stops the page rolling on
      await page.waitForFunction(() => window.__pw.scroll.p === 0 && scrollY === 0);
      await page.locator('#nav .guide-dot[data-device=f1]').click();
      check(await settle('f1'), `dot click -> f1 (${await current()})`);
      // Arrow keys must keep working after the nav was clicked.
      if (!mobile) {
        await page.keyboard.press('ArrowRight');
        check(await settle('hasselblad'), `ArrowRight right after a dot click -> hasselblad (${await current()})`);
      }
      // Quick change of mind while loading
      await goto('ipod');
      await page.evaluate(() => { window.__pw.app.switchTo('hasselblad'); window.__pw.app.switchTo('ipod'); });
      await page.waitForTimeout(kind === 'real' ? 2500 : 600);
      check(await current() === 'ipod' && await page.evaluate(() => document.getElementById('loading').hidden),
        `switching away and back while loading ends on ipod (${await current()})`);
      // Swiped on just as a page's code arrives: it must not be built for the device that is there by then.
      const late = await page.evaluate(async () => {
        const { createPage } = await import('/src/ui/page.js');
        const [stageEl, pageEl] = [document.createElement('div'), document.createElement('div')];
        const other = createPage({
          stageEl, pageEl, bus: { on() {}, emit() {} }, getEntry: () => ({ def: { id: 'ndsl' }, instance: {} }),
          makeContext: () => { throw new Error('built for the wrong device'); },
        });
        await other.show('f1');
        return other.id === null && !pageEl.childElementCount;
      });
      check(late, 'a page is not built once another device has taken its place');
    }

    if (part('devices')) {
      // Every device: framing, button, push-in, rewind
      for (const id of IDS.filter((x) => opt('ids', x).split(',').includes(x))) {
        check(await goto(id), `${id} ready`);
        await page.waitForTimeout(80);
        await shot(`${id}-0-home`);
        const home = await camState();
        const box = await page.evaluate(() => {
          const { app, camera, THREE } = window.__pw;
          const b = new THREE.Box3().setFromObject(app.getRoot(), true);
          let m = [0, 0];
          for (let i = 0; i < 8; i++) {
            const v = new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(camera);
            m = [Math.max(m[0], Math.abs(v.x)), Math.max(m[1], Math.abs(v.y))];
          }
          return m;
        });
        if (mobile) check(Math.max(...box) > 0.68 && Math.max(...box) < 0.86, `${id} has a good size on a phone (${box.map((v) => v.toFixed(2))})`);
        check(Math.max(...box) < 1, `${id} fits the view (${box.map((v) => v.toFixed(2))})`);

        const dir = await page.evaluate(() => {
          const { app, camera, THREE } = window.__pw;
          const v = camera.getWorldDirection(new THREE.Vector3()).negate();
          return v.applyQuaternion(app.getRoot().quaternion.clone().invert()).toArray();
        });
        const want = { ipod: 2, ndsl: 1, f1: 2, hasselblad: 0 }[id];
        check(Math.abs(dir[want]) > 0.98, `${id} home view is ${['the side', 'the closed lid', 'the front'][want]} (${dir.map((v) => v.toFixed(2))})`);

        if (id === 'ipod') await wheel();
        // The placeholder shutter is hidden in the side view; only the real model has it in reach.
        const btn = kind === 'placeholder' && id === 'hasselblad' ? null : BUTTON[id];
        if (btn) {
          const pt = await page.evaluate((n) => {
            const { app, camera, THREE, bus } = window.__pw;
            const o = app.getRoot().getObjectByName(n);
            if (!o) return null;
            window.__ev = [];
            window.__off?.forEach((f) => f());
            window.__off = ['button:down', 'button:up'].map((t) => bus.on(t, (d) => window.__ev.push(`${t} ${d.name}`)));
            window.__rest = o.position.clone();
            // A visible point of the button: the box centre of a ring segment is not on the button.
            const b = new THREE.Box3().setFromObject(o, true);
            const ray = new THREE.Raycaster();
            for (let i = 0; i < 400; i++) {
              const [fx, fy] = [((i % 20) + 0.5) / 20, (Math.floor(i / 20) + 0.5) / 20];
              const v = new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * fx, b.min.y + (b.max.y - b.min.y) * fy, b.max.z).project(camera);
              ray.setFromCamera(new THREE.Vector2(v.x, v.y), camera);
              let hit = ray.intersectObject(app.getRoot(), true).find((h) => !h.object.name.endsWith('_glass'))?.object;
              while (hit && hit !== o) hit = hit.parent;
              if (hit) return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
            }
            return [];
          }, btn);
          if (!pt?.length) check(false, `${id} ${btn} ${pt ? 'is visible from the home view' : 'exists'}`);
          else {
            const offset = () => page.evaluate((n) => window.__pw.app.getRoot().getObjectByName(n).position.distanceTo(window.__rest), btn);
            await page.mouse.move(...pt);
            await page.mouse.down();
            await page.waitForTimeout(180);
            const down = await offset();
            await page.mouse.up();
            await page.waitForTimeout(220);
            const up = await offset();
            const ev = await page.evaluate(() => window.__ev);
            check(down > 1e-4 && up < 1e-6 && ev.length === 2, `${id} ${btn} presses (${(down * 1000).toFixed(2)} mm) and returns [${ev}]`);
          }
        }

        if (kind === 'real' && (id === 'f1' || id === 'hasselblad')) {
          // Dials, levers and paddles, moved with a real mouse or finger.
          const middle = (n) => page.evaluate((name) => {
            const { app, camera, THREE } = window.__pw;
            const o = app.getRoot().getObjectByName(name);
            const px = (v) => { v.project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
            // The visible spot closest to its middle
            const b = new THREE.Box3().setFromObject(o, true);
            const xy = Array.from({ length: 8 }, (_, i) => px(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)));
            const [x0, x1, y0, y1] = [Math.min(...xy.map((p) => p[0])), Math.max(...xy.map((p) => p[0])), Math.min(...xy.map((p) => p[1])), Math.max(...xy.map((p) => p[1]))];
            const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
            const ray = new THREE.Raycaster();
            const spots = Array.from({ length: 81 }, (_, i) => [x0 + (x1 - x0) * ((i % 9) + 0.5) / 9, y0 + (y1 - y0) * (Math.floor(i / 9) + 0.5) / 9])
              .sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy));
            const hit = spots.find(([x, y]) => {
              ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
              let h = ray.intersectObject(app.getRoot(), true).find((k) => !k.object.name.endsWith('_glass'))?.object;
              while (h && h !== o) h = h.parent;
              return h;
            });
            return [hit ?? [cx, cy], px(o.getWorldPosition(new THREE.Vector3()))];
          }, n);
          const angle = (n) => page.evaluate((name) => {
            const o = window.__pw.app.getRoot().getObjectByName(name);
            return o.quaternion.angleTo(o.userData.restQuaternion) * 57.3;
          }, n);
          const point = async (type, x, y) => {
            if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x, y }] });
            else if (type === 'move') await page.mouse.move(x, y);
            else { await page.mouse.move(x, y); await page.mouse[type](); }
          };
          const drag = async (from, path) => {
            await point('down', ...from);
            for (const [dx, dy] of path) { await point('move', from[0] + dx, from[1] + dy); await page.waitForTimeout(16); }
            await page.waitForTimeout(250);
          };
          const line = (dx, dy) => Array.from({ length: 8 }, (_, i) => [dx * (i + 1) / 8, dy * (i + 1) / 8]);
          const scrolled = await page.evaluate(() => scrollY);
          const result = [];
          const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;
          if (id === 'f1') {
            const [wheel] = await middle('roller_l2');
            await drag(wheel, line(0, 24));
            await point('up', wheel[0], wheel[1] + 24);
            await page.waitForTimeout(500);
            const rolled = await angle('roller_l2');
            result.push([`roller stops at a click (${rolled.toFixed(1)})`, rolled > 30 && near(rolled % 40 > 20 ? 40 - (rolled % 40) : rolled % 40, 0)]);
            const [lever] = await middle('toggle_r');
            await drag(lever, line(0, 12));
            const tipped = await angle('toggle_r');
            await point('up', lever[0], lever[1] + 12);
            await page.waitForTimeout(500);
            result.push([`toggle tips and springs back (${tipped.toFixed(1)})`, tipped > 10 && near(await angle('toggle_r'), 0, 0.1)]);
            const [clutch] = await middle('clutch_l');
            await drag(clutch, []);
            const pulled = await angle('clutch_l');
            await drag2(clutch);
            const half = await angle('clutch_l');
            await point('up', clutch[0], clutch[1] - 40);
            await page.waitForTimeout(500);
            result.push([`clutch pulls, eases and lets go (${pulled.toFixed(1)}, ${half.toFixed(1)})`, pulled > 9 && half < 8 && half > 3 && near(await angle('clutch_l'), 0, 0.1)]);
            // The rotary switches end at 1 and 14: turned on and on, they stay there. Their pointer is 22.5 degrees per number.
            for (const name of ['knob_1', 'knob_2', 'knob_3']) {
              const [, hub] = await middle(name);
              const r = mobile ? 14 : 30;
              const round = (way) => Array.from({ length: 40 }, (_, i) => { const a = way * 8 * (i + 1) / 40; return [r * Math.cos(a) - r, r * Math.sin(a)]; });
              const ends = [];
              for (const way of [1, -1]) {
                await drag([hub[0] + r, hub[1]], round(way));
                await point('up', ...hub);
                await page.waitForTimeout(400);
                ends.push(await angle(name));
              }
              result.push([`${name} stops at 14 and at 1 (${ends.map((a) => a.toFixed(1))})`, near(ends[0], 112.5) && near(ends[1], 180)]);
            }
            // All nine at 4: the team radio message, heard once and gone again. From 1 (switches) and 2 (wheels).
            await page.evaluate(() => {
              window.__clips = [];
              const start = AudioBufferSourceNode.prototype.start;
              AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer?.duration > 1) window.__clips.push(this.buffer.duration); return start.apply(this, a); };
            });
            const colorAt = (x, y) => page.evaluate(([px, py]) => {
              const c = window.__pw.app.getRoot().getObjectByName('screen').material.map.image;
              const g = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
              g.drawImage(c, -px * 3, -py * 3);
              return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).join();
            }, [x, y]);
            let early = 0;
            for (const [name, clicks] of [['knob_1', 3], ['knob_2', 3], ['knob_3', 3], ['roller_l1', 2], ['roller_l3', 2], ['roller_r1', 2], ['roller_r2', 2], ['roller_r3', 2], ['roller_l2', (11 - Math.round(rolled / 40)) % 9]]) {
              for (let i = 0; i < clicks; i += 1) {
                if (await colorAt(28, 30) === '239,26,45') early += 1;
                const [at] = await middle(name);
                await point('down', ...at);
                await page.waitForTimeout(30);
                await point('up', ...at);
                await page.waitForTimeout(140);
              }
            }
            await page.waitForTimeout(900);
            const shown = await colorAt(28, 30) === '239,26,45';
            await page.waitForTimeout(4300);
            const heard = await page.evaluate(() => window.__clips);
            result.push([`all at 4 plays the team radio once (early ${early}, shown ${shown}, heard ${heard.map((d) => d.toFixed(2))})`,
              !early && shown && heard.length === 1 && heard[0] > 3 && await colorAt(28, 30) !== '239,26,45']);
            // Every control answers on the display, and the display is still again afterwards.
            const picture = () => page.evaluate(() => {
              const c = window.__pw.app.getRoot().getObjectByName('screen').material.map.image;
              const g = window.__spare ??= new OffscreenCanvas(c.width, c.height).getContext('2d', { willReadFrequently: true });
              g.drawImage(c, 0, 0);
              const d = g.getImageData(0, 0, c.width, c.height).data;
              let h = 0;
              for (let i = 0; i < d.length; i += 28) h = (h * 31 + d[i] + d[i + 1] * 7) | 0;
              return h;
            });
            const silent = [];
            for (const name of ['btn_l1', 'btn_l2', 'btn_l3', 'btn_l4', 'btn_l5', 'btn_r1', 'btn_r2', 'btn_r3', 'btn_r4', 'btn_r5', 'paddle_r', 'paddle_l',
              'paddle_top_l', 'paddle_top_r', 'clutch_l', 'clutch_r', 'knob_1', 'knob_2', 'knob_3', 'toggle_l', 'toggle_r',
              'roller_l1', 'roller_l2', 'roller_l3', 'roller_r1', 'roller_r2', 'roller_r3']) {
              const before = await picture();
              const [at] = await middle(name);
              await point('down', ...at);
              await page.waitForTimeout(110);
              const during = await picture();
              await point('up', ...at);
              await page.waitForTimeout(60);
              if (during === before && await picture() === before) silent.push(name);
            }
            result.push([`every control answers on the display (${silent.join() || 'all'})`, silent.length === 0]);
            await page.waitForTimeout(4300);
            const calm = await picture();
            await page.waitForTimeout(500);
            result.push(['the display comes to rest', await picture() === calm]);
            async function drag2([x, y]) { for (const k of [10, 20, 30, 40]) { await point('move', x, y - k); await page.waitForTimeout(16); } await page.waitForTimeout(250); }
          } else {
            const [, hub] = await middle('crank');
            const r = mobile ? 16 : 45;
            const arc = (from, to) => Array.from({ length: 24 }, (_, i) => { const a = from + (to - from) * (i + 1) / 24; return [r * Math.cos(a) - r, r * Math.sin(a)]; });
            await drag([hub[0] + r, hub[1]], arc(0, 7.5)); // more than a full turn
            await point('up', hub[0], hub[1]);
            await page.waitForTimeout(400);
            const one = await angle('crank');
            await drag([hub[0] + r, hub[1]], arc(0, 1));
            await point('up', hub[0], hub[1]);
            await page.waitForTimeout(400);
            result.push([`crank stops after one turn and locks (${one.toFixed(1)}, ${(await angle('crank')).toFixed(1)})`, near(one, 0) && near(await angle('crank'), 0)]);
            const [release] = await middle('btn_shutter');
            await drag(release, []);
            await point('up', ...release);
            await page.waitForTimeout(200);
            await drag([hub[0] + r, hub[1]], arc(0, 1.5));
            await point('up', hub[0], hub[1]);
            await page.waitForTimeout(300);
            result.push([`crank turns again after the release (${(await angle('crank')).toFixed(0)})`, near(await angle('crank'), 86, 12)]);
            const [ring] = await middle('ring_aperture');
            await drag(ring, line(0, mobile ? 12 : 40));
            await point('up', ring[0], ring[1] + (mobile ? 12 : 40));
            await page.waitForTimeout(400);
            const [a, s] = [await angle('ring_aperture'), await angle('ring_shutter')];
            const [catchAt] = await middle('lever_time');
            await point('down', ...catchAt);
            await point('up', ...catchAt);
            await page.waitForTimeout(400);
            const t = await angle('lever_time');
            const [again] = await middle('btn_shutter');
            const depth = () => page.evaluate(() => window.__pw.app.getRoot().getObjectByName('btn_shutter').position.z);
            const out = await depth();
            await drag(again, []);
            await point('up', ...again);
            await page.waitForTimeout(300);
            const stays = Math.abs(await depth() - out);
            const [back] = await middle('lever_time');
            await point('down', ...back);
            await point('up', ...back);
            await page.waitForTimeout(400);
            result.push([`T catch keeps the release in until it is pushed back (${t.toFixed(0)}, ${(stays * 1000).toFixed(1)} mm)`, near(t, 46) && stays > 0.001 && Math.abs(await depth() - out) < 1e-5]);
            result.push([`aperture ring turns alone (${a.toFixed(1)}, ${s.toFixed(1)})`, a > 5 && near(s, 0, 0.1)]);
          }
          result.push(['the page stays put', await page.evaluate(() => scrollY) === scrolled && await current() === id]);
          for (const [text, ok] of result) check(ok, `${id} ${text}`);
        }
        if (mobile && kind === 'real' && id === 'f1') {
          // Fingers: a near miss still presses the small button, a swipe that starts on it does not.
          const at = await page.evaluate(() => {
            const { app, camera, THREE, bus } = window.__pw;
            window.__taps = [];
            bus.on('button:down', (d) => window.__taps.push(d.name));
            const b = new THREE.Box3().setFromObject(app.getRoot().getObjectByName('btn_r3'), true);
            const v = b.getCenter(new THREE.Vector3()).project(camera);
            return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
          });
          await page.touchscreen.tap(at[0] - 11, at[1]);
          await page.waitForTimeout(200);
          const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: at[1] }] });
          await touch('touchStart', at[0]);
          for (const d of [12, 24, 36]) { await touch('touchMove', at[0] - d); await page.waitForTimeout(16); }
          await touch('touchMove', at[0] - 5);
          await page.waitForTimeout(120);
          await touch('touchEnd');
          await still();
          const taps = await page.evaluate(() => window.__taps);
          check(taps.join() === 'btn_r3' && await current() === 'f1', `f1 near miss presses, a swipe from a button does not (${taps})`);
        }
        for (const [i, p] of [0.3, 0.6, 0.85].entries()) {
          await scrollP(p);
          await shot(`${id}-${i + 1}-p${p * 100}`);
        }
        if (id === 'ndsl') {
          // The camera must tilt one way only and never back off.
          const path = [];
          for (let k = 0; k <= 20; k++) {
            await page.evaluate((v) => window.__pw.bus.emit('enter:progress', { p: v }), k / 20);
            path.push(await page.evaluate(() => {
              const { app, camera, THREE } = window.__pw;
              const s = app.getEnterTarget().getWorldPosition(new THREE.Vector3());
              return [Math.asin(-camera.getWorldDirection(new THREE.Vector3()).y), camera.position.distanceTo(s)];
            }));
          }
          const back = path.slice(1).map((v, k) => [v[0] - path[k][0], v[1] - path[k][1]]);
          check(back.every((v) => v[0] < 0.002), `ndsl camera tilts one way (${path.filter((_, k) => k % 5 === 0).map((v) => (v[0] * 57.3).toFixed(0))} deg)`);
          check(back.slice(10).every((v) => v[1] < 1e-4), 'ndsl camera only moves in once the lid is open');
        }
        if (id === 'ndsl' && kind === 'real') {
          // Open and still in full view: the buttons drive both screens.
          await scrollP(0.5);
          const tap = async (n, ax = 0, az = 0) => {
            const at = await page.evaluate(([name, dx, dz]) => {
              const { app, camera, THREE, bus } = window.__pw;
              window.__offS?.();
              window.__offS = bus.on('ndsl:state', (d) => { window.__nds = d; });
              const o = app.getRoot().getObjectByName(name);
              const b = new THREE.Box3().setFromObject(o, true);
              const v = b.getCenter(new THREE.Vector3());
              v.y = b.max.y;
              v.x += (dx * (b.max.x - b.min.x)) / 3;
              v.z += (dz * (b.max.z - b.min.z)) / 3;
              v.project(camera);
              return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
            }, [n, ax, az]);
            if (mobile) await page.touchscreen.tap(...at);
            else await page.mouse.click(...at);
            await page.waitForTimeout(150);
            return page.evaluate(() => window.__nds);
          };
          // The four arms of the d-pad: right, down, left, up, and up again at the edge
          const walk = [];
          for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1], [0, -1], [1, 0]]) walk.push((await tap('btn_dpad', x, z))?.selected);
          check(walk.join() === '1,3,2,0,0,1', `ndsl d-pad moves in the direction pressed (${walk})`);
          const s2 = await tap('btn_a');
          check(s2?.badge === 'OPEN', `ndsl buttons work with the lid open (${JSON.stringify(s2)})`);
          await shot('ndsl-open');
        }
        // One continuous shot: where the page takes over from the 3D screen, both must look the same.
        const at = await page.evaluate(async () => {
          const { bus, screenLayer, rendererCtx } = window.__pw;
          for (let p = 0.8; p <= 1; p += 0.01) {
            bus.emit('enter:progress', { p });
            rendererCtx.requestRender();
            await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
            if (screenLayer.alpha > 0.5) return p;
          }
          return null;
        });
        check(at !== null && at < 0.97, `${id} screen turns into the page at p ${at?.toFixed(2)}`);
        if (at) {
          await scrollP(at + 0.005);
          await page.evaluate(() => { document.getElementById('screen-layer').style.opacity = '1'; });
          const a = await page.screenshot({ scale: 'css' });
          await page.evaluate(() => { document.getElementById('screen-layer').style.visibility = 'hidden'; });
          await page.waitForTimeout(60);
          const b = await page.screenshot({ scale: 'css' });
          await page.evaluate(() => { document.getElementById('screen-layer').style.visibility = ''; });
          const [x, y] = await Promise.all([a, b].map((i) => sharp(i).blur(1.5).raw().toBuffer()));
          let [sum, max] = [0, 0];
          for (let k = 0; k < x.length; k++) { const d = Math.abs(x[k] - y[k]); sum += d; if (d > 60) max++; }
          const said = `mean ${(sum / x.length).toFixed(2)}, ${(100 * max / x.length).toFixed(2)}% differ`;
          if (id !== 'hasselblad') check(sum / x.length < 2.5 && max / x.length < 0.004, `${id} no jump where it takes over (${said})`);
          else {
            // Its vignette fades out here, which says little on a dark photo and much on a bright one. So look for the shift
            // at which the two pictures match best, in each quarter of the glass, without their broad light and shade.
            const box = await page.evaluate(() => {
              const { screenLayer, app } = window.__pw;
              const p = screenLayer.place(app.getCurrent().instance.screen);
              return { left: Math.round(p.left), top: Math.round(p.top), side: Math.floor(p.w * p.k) };
            });
            const half = Math.floor(box.side / 2);
            const shift = async (i, dx = 0) => {
              const quarter = { left: box.left + (i % 2) * half, top: box.top + (i >> 1) * half, width: half, height: half };
              const [p, q] = await Promise.all([a, b].map(async (shot, n) => {
                const cut = await sharp(shot).extract({ ...quarter, left: quarter.left + (n ? dx : 0) }).greyscale().raw().toBuffer();
                const raw = { raw: { width: half, height: half, channels: 1 } };
                const broad = await sharp(cut, raw).blur(10).greyscale().raw().toBuffer();
                return Float32Array.from(cut, (v, k) => v - broad[k]);
              }));
              let best = { like: -1 };
              for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
                let [pq, pp, qq] = [0, 0, 0];
                for (let r = 4; r < half - 4; r++) for (let c = 4; c < half - 4; c++) {
                  const [m, n] = [p[r * half + c], q[(r + v) * half + c + u]];
                  pq += m * n; pp += m * m; qq += n * n;
                }
                const like = pq / Math.sqrt(pp * qq || 1);
                if (like > best.like) best = { u, v, like };
              }
              return best;
            };
            const found = await Promise.all([0, 1, 2, 3].map((i) => shift(i)));
            const moved = await shift(0, 3);
            check(sum / x.length < 30 && found.every((m) => m.u === 0 && m.v === 0 && m.like > 0.8),
              `${id} no jump where it takes over (${found.map((m) => `${m.u} ${m.v} px, ${m.like.toFixed(3)} alike`).join('; ')}; ${said})`);
            check(moved.u === -3 && moved.v === 0, `${id} and a shift would be noticed (3 px: ${-moved.u} ${moved.v})`);
          }
        }
        // Half a screen past the end: one background from the device's screen down into the text
        await scrollP(1);
        // The F1 display changes on the way, so there it has to be over first.
        await page.evaluate((f1) => window.scrollBy(0, innerHeight * 0.5 + (f1 ? document.getElementById('spacer').offsetHeight - document.getElementById('stage').offsetHeight - scrollY : 0)), id === 'f1');
        await page.waitForTimeout(id === 'f1' ? 2200 : 150);
        await shot(`${id}-5-page`);
        await page.addStyleTag({ content: '.nds-tape, .nds-head { visibility: hidden } .nds-page { background-image: none !important }' }); // the tape and the pattern below it are meant to be seen there, the title bounces past the edge
        const { data: px, info: im } = await sharp(await page.screenshot({ scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        let off = 0;
        const from = (y, y0) => Math.max(...[0, 1, 2].map((c) => Math.abs(px[(y * im.width + 3) * 3 + c] - px[(y0 * im.width + 3) * 3 + c])));
        if (id === 'f1') { // Its page goes on with the wall of blocks: the same block above and below the edge, no other line than the wall's own,
          // which looks like the lines one block further up and down
          const edge = await page.evaluate(() => { document.querySelectorAll('.f1-heads').forEach((e) => { e.style.visibility = 'hidden'; }); return Math.round(document.querySelector('.f1-list').getBoundingClientRect().top); });
          const cell = await page.evaluate(() => parseFloat(document.querySelector('.f1-list').style.getPropertyValue('--cell')));
          const rows = (a, b) => Array.from({ length: Math.round(cell * (b - a)) }, (_, i) => edge + Math.round(cell * a) + i).filter((y) => y >= 0 && y < im.height);
          const lines = rows(-0.3, 0.3).filter((y) => from(y, edge + 3) > 2);
          const own = Math.max(...[...rows(-1.3, -0.3), ...rows(0.3, 1.3)].map((y) => from(y, edge + 3)));
          off = own > 60 ? own : Math.max(0, lines.length - 2, ...lines.map((y) => from(y, edge + 3) - own));
        } else for (let y = Math.round(im.height * 0.46); y < im.height * 0.9; y++) off = Math.max(off, from(y, Math.round(im.height * 0.7)));
        check(off <= 2, `${id} page continues the screen without a seam (${off})`);
        await scrollP(1);
        const cover = await page.evaluate(() => {
          const { app, camera, THREE } = window.__pw;
          const s = app.getEnterTarget();
          const g = s.geometry;
          g.computeBoundingBox();
          const { min, max } = g.boundingBox;
          camera.updateMatrixWorld();
          const c = [[min.x, min.y], [max.x, min.y], [min.x, max.y], [max.x, max.y]]
            .map(([x, y]) => new THREE.Vector3(x, y, (min.z + max.z) / 2).applyMatrix4(s.matrixWorld).project(camera));
          const facing = new THREE.Vector3(0, 0, 1).transformDirection(s.matrixWorld)
            .dot(camera.getWorldDirection(new THREE.Vector3()));
          const ray = new THREE.Raycaster();
          const first = new Set();
          for (const [x, y] of [[0, 0], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
            ray.setFromCamera(new THREE.Vector2(x, y), camera);
            first.add(ray.intersectObject(app.getRoot(), true).find((h) => {
              for (let o = h.object; o; o = o.parent) if (!o.visible) return false;
              return true;
            })?.object.name);
          }
          return { name: s.name, l: Math.max(c[0].x, c[2].x), r: Math.min(c[1].x, c[3].x), b: Math.max(c[0].y, c[1].y),
            t: Math.min(c[2].y, c[3].y), facing, first: [...first].join(', ') };
        });
        check(cover.l <= -1 && cover.r >= 1 && cover.b <= -1 && cover.t >= 1 && cover.facing < -0.99,
          `${id} ${cover.name} covers the view upright at p=1 (l ${cover.l.toFixed(2)} r ${cover.r.toFixed(2)} b ${cover.b.toFixed(2)} t ${cover.t.toFixed(2)})`);
        check(cover.first === cover.name, `${id} nothing in front of the screen at p=1 (first hit: ${cover.first})`);
        await page.evaluate(() => { document.getElementById('screen-layer').style.visibility = 'hidden'; });
        await shot(`${id}-4-p100`);
        await page.evaluate(() => { document.getElementById('screen-layer').style.visibility = ''; });
        check(await page.evaluate(() => window.__pw.screenLayer.alpha) === 1, `${id} screen layer shows at p=1`);
        const locked = await page.evaluate(() => window.__pw.app.next());
        check(locked === false && await current() === id, `${id} switching is locked while inside`);
        await scrollP(0);
        const back = await camState();
        const pivots = await page.evaluate(() => {
          let m = 0;
          window.__pw.app.getRoot().traverse((o) => { if (o.name.endsWith('_pivot')) m = Math.max(m, Math.abs(o.rotation.x)); });
          return m;
        });
        check(home.every((v, k) => Math.abs(v - back[k]) < 1e-4) && pivots < 1e-6, `${id} rewinds exactly`);
      }
    }

    if (part('page')) {
      // Content below the spacer
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(250);
      await shot('content');
      await page.waitForFunction(() => document.getElementById('content').firstElementChild);
      check(await page.evaluate(() => {
        const el = document.getElementById('content').firstElementChild;
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(innerWidth / 2, Math.max(r.top, 0) + Math.min(r.height, innerHeight) / 2);
        return document.getElementById('content').contains(top);
      }), 'content is readable and on top after the push-in');
      await page.waitForTimeout(250); // they fade
      check(await page.evaluate(() => document.getElementById('nav').inert && getComputedStyle(document.getElementById('nav')).opacity === '0'), 'the dots are gone inside a page');
      await page.evaluate(() => window.scrollBy(0, -30));
      await page.waitForTimeout(400);
      await page.locator('#logo').click();
      await page.waitForFunction(() => scrollY === 0 && window.__pw.scroll.p === 0, null, { timeout: 4000 }).catch(() => {});
      check(await page.evaluate(() => scrollY === 0 && window.__pw.scroll.p === 0), 'the logo leads back to the device');
      await goto('ipod');

      // Safari tells the page only every 100 ms where it is while a finger scrolls. The camera must not move in steps.
      const steps = await page.evaluate(async () => {
        const { scroll, rendererCtx: { stats } } = window.__pw;
        let [drawn, most] = [stats.frames, 0];
        const far = (document.getElementById('spacer').offsetHeight - innerHeight) * 0.6;
        const start = performance.now();
        let [last, before, moved, stuck] = [-1, scroll.p, 0, 0];
        await new Promise((done) => {
          const frame = () => {
            const t = performance.now() - start;
            if (Math.floor(t / 100) !== last) {
              last = Math.floor(t / 100);
              window.scrollTo(0, far * Math.min(1, last / 10));
            }
            if (t > 200 && t < 950) scroll.p > before ? moved++ : stuck++;
            before = scroll.p;
            most = Math.max(most, stats.frames - drawn);
            drawn = stats.frames;
            if (t < 1600) requestAnimationFrame(frame); else done();
          };
          requestAnimationFrame(frame);
        });
        const end = scroll.p - scroll.target;
        // A quick flick into the content: the picture has arrived when the page starts to move on.
        window.scrollTo(0, document.body.scrollHeight);
        await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))); });
        const flick = scroll.p;
        window.scrollTo(0, 0);
        await new Promise((r) => { setTimeout(r, 900); });
        return { moved, stuck, end, flick, most, home: scroll.p };
      });
      check(steps.moved > 20 && steps.stuck <= steps.moved * 0.05 && Math.abs(steps.end) < 1e-6 && steps.home === 0, `camera glides between sparse scroll reports (${steps.moved} frames moved, ${steps.stuck} did not)`);
      check(steps.most === 1, `each frame is drawn once (at most ${steps.most} times)`);
      check(steps.flick > 0.96 && steps.flick <= 1, `a flick into the content does not outrun the camera (p ${steps.flick.toFixed(3)})`);

      if (mobile) {
        // A finger scrolling the page from the picture: with core/pan.js (the "real" run) as well as by the browser.
        const own = await page.evaluate(() => getComputedStyle(document.getElementById('scene')).touchAction === 'none');
        check(own === (kind === 'real'), `the ${own ? 'page itself' : 'browser'} scrolls under the canvas`);
        const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        const at = () => page.evaluate(() => scrollY);
        const pull = async (dy, wait) => {
          await touch('touchStart', 200, 740);
          for (let i = 1; i <= 12; i++) { await touch('touchMove', 200, 740 + (dy * i) / 12); await page.waitForTimeout(16); }
          await page.waitForTimeout(wait);
          const y = await at();
          await touch('touchEnd');
          return y;
        };
        await goto('f1');
        const held = await pull(-300, 200);
        await page.waitForTimeout(400);
        const rest = await at();
        const thrown = await pull(-300, 0);
        await page.waitForTimeout(120);
        const early = await at();
        await page.waitForTimeout(1800);
        const late = await at();
        check(held > 270 && held <= 300 && Math.abs(rest - held) < 3, `a slow drag moves the page with the finger and stops there (${held.toFixed(0)}, ${rest.toFixed(0)})`);
  // The browser's own flick is not ours to test, and Chrome does not always start one from synthetic touches.
        if (own) check(early > thrown + 20 && late > early + 50, `a flick rolls on (${thrown.toFixed(0)}, ${early.toFixed(0)}, ${late.toFixed(0)})`);
        if (own) {
          await pull(-300, 0);
          await page.waitForTimeout(60);
          await touch('touchStart', 200, 740);
          await page.waitForTimeout(30);
          const caught = await at();
          await page.waitForTimeout(300);
          check(await at() === caught, `a finger put down stops it (${caught.toFixed(0)})`);
          await touch('touchEnd');
          for (let i = 0; i < 6; i++) { await pull(-500, 0); await page.waitForTimeout(500); }
          const deep = await page.evaluate(() => {
            const r = document.getElementById('content').getBoundingClientRect();
            return [r.top, innerHeight, window.__pw.scroll.p];
          });
          check(deep[0] < deep[1] * 0.6 && deep[2] === 1, `flicks reach the content (${deep.map((v) => v.toFixed(1))})`);
        }
        await goto('ipod');
        check(await page.evaluate(() => scrollY) === 0, 'back at the top');
      }

      // A phone's address bar moving is a resize event, but the canvas keeps its size: no rebuild, no cut-off slide.
      const bar = await page.evaluate(async () => {
        const { app, carousel, rendererCtx: { stats } } = window.__pw;
        const n = stats.resizes;
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        app.next();
        await wait(80);
        const sliding = [carousel.active];
        window.dispatchEvent(new Event('resize'));
        sliding.push(carousel.active);
        await wait(1500);
        app.prev();
        await wait(1500);
        return { sliding, rebuilt: stats.resizes - n };
      });
      check(bar.sliding.join() === 'true,true' && bar.rebuilt === 0, `address bar leaves canvas and slide alone (${bar.sliding}, rebuilt ${bar.rebuilt})`);

      // The sheet lies exactly on the device's screen.
      for (const id of IDS) {
        await goto(id);
        await scrollP(1);
        const off = await page.evaluate(() => {
          const { screenLayer, app, THREE, camera } = window.__pw;
          const { screen } = app.getCurrent().instance;
          const at = screenLayer.place(screen);
          const { min, max } = screen.mesh.geometry.boundingBox;
          const v = (x, y) => new THREE.Vector3(x, y, (min.z + max.z) / 2).applyMatrix4(screen.mesh.matrixWorld).project(camera);
          const [tl, br] = [v(min.x, max.y), v(max.x, min.y)];
          const [w, h] = [document.getElementById('scene').clientWidth, document.getElementById('scene').clientHeight];
          const middle = [((tl.x + br.x) / 4 + 0.5) * w - at.left - (at.w * at.k) / 2, (0.5 - (tl.y + br.y) / 4) * h - at.top - (at.h * at.k) / 2];
          const r = document.getElementById('stage').getBoundingClientRect();
          return { middle: Math.hypot(...middle), top: Math.abs(r.top), live: !document.getElementById('stage').inert && document.getElementById('stage').contains(document.elementFromPoint(w / 2, h / 2)) };
        });
        check(off.middle < 0.6 && off.top < 0.6 && off.live, `${id}: the sheet lies on the screen and can be touched (off by ${off.middle.toFixed(2)}, ${off.top.toFixed(2)} px)`);
        await scrollP(0);
      }

      // Settings: language, sound, backlight, theme. They live on the iPod's page.
      await goto('ipod');
      const set = (key, value) => page.evaluate(([k, v]) => window.__pw.settings.set(k, v), [key, value]);
      const words = () => page.evaluate(() => document.getElementById('content').innerText);
      await page.waitForFunction(() => document.getElementById('content').innerText.length > 20);
      const before = await words();
      await set('lang', 'en');
      await page.waitForFunction((was) => { const now = document.getElementById('content').innerText; return now.length > 20 && now !== was; }, before).catch(() => {});
      check(await words() !== before && await page.evaluate(() => document.documentElement.lang.startsWith('en')), 'language changes');
      await page.reload();
      await settle('ipod');
      check(await page.evaluate(() => document.documentElement.lang.startsWith('en')), 'language survives a reload');
      await set('muted', true);
      check(await page.evaluate(() => localStorage.getItem('pw.muted')) === 'true', 'mute is stored');
      const lcd = () => page.evaluate(() => [window.__pw.app.getCurrent().instance.screen.bg, document.getElementById('content').style.getPropertyValue('--bg')]);
      const lit = await lcd();
      await set('backlight', false);
      const dim = await lcd();
      check(lit[0] === '#cdd1d4' && dim[0] !== lit[0] && dim[0] === dim[1] && lit[0] === lit[1], `the iPod's page has the colour of its screen, lit (${lit[0]}) or not (${dim[0]})`);
      await set('backlight', true);
      await page.waitForFunction(() => /dhimasdc9/.test(document.getElementById('content').textContent), null, { timeout: 5000 }).catch(() => {});
      const text = await page.evaluate(() => document.getElementById('content').textContent);
      check(/Christopher Turner/.test(text) && /dhimasdc9/.test(text) && /DavidKlein/.test(text), 'credits list the CC authors');
      const links = await page.locator('#content a[href*="sketchfab"]').count();
      check(links >= 3, `credits link to the CC sources (${links} links)`);
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.evaluate(() => localStorage.removeItem('pw.theme'));
      await page.reload();
      const plain = await page.evaluate(() => [document.documentElement.dataset.theme, ...[...document.querySelectorAll('[name=theme-color]')].map((m) => m.content)]);
      await settle('ipod');
      check(plain.join() === 'light,#f2f2f0,#f2f2f0' && await page.evaluate(() => window.__pw.rendererCtx.scene.background.getHex()) === 0xf2f2f0, `light at first, even where the system is dark (${plain})`);
      await page.emulateMedia({ colorScheme: 'light' });
      await set('theme', 'dark');
      check(await page.evaluate(() => window.__pw.rendererCtx.scene.background.getHex()) === 0x121214, 'the chosen theme wins over the system');
      await page.reload();
      check(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'the theme survives a reload');
      await settle('ipod');
      check(await page.evaluate(() => window.__pw.rendererCtx.scene.background.getHex()) === 0x121214 && await page.evaluate(() => document.getElementById('logo').dataset.tone) === 'light', 'and is there from the start, logo included');
      await set('theme', 'system');
      check(await page.evaluate(() => window.__pw.rendererCtx.scene.background.getHex()) === 0xf2f2f0, 'back to the system theme');
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.waitForTimeout(250);
      check(await page.evaluate(() => window.__pw.rendererCtx.scene.background.getHex()) === 0x121214, 'dark theme reaches the scene');
      await shot('dark');
      check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no horizontal overflow');

      // A first visit: hints, and the next device peeking in
      await page.evaluate(() => { sessionStorage.newcomer = '1'; localStorage.removeItem('pw.guide'); });
      await page.reload();
      await settle('ipod');
      const hints = () => page.evaluate(() => ['.guide-side.is-next', '.guide-down'].map((q) => getComputedStyle(document.querySelector(q)).visibility === 'visible').join());
      check(await hints() === 'true,true', `arrows and line show the way (${await hints()})`);
      if (kind === 'real') { // placeholders are not loaded ahead of time
        const peek = await page.waitForFunction(() => window.__pw.carousel.active, null, { timeout: 25000 }).then(() => true, () => false);
        await page.waitForTimeout(650);
        await shot('peek');
        check(peek && await still() && await current() === 'ipod', 'the next device peeks in once and leaves again');
      }
      await page.locator('.guide-side.is-next').click();
      check(await settle('ndsl') && await still(), 'the arrow leads to the next device');
      await page.waitForTimeout(700);
      check(await hints() === 'false,true', `the arrows have done their job (${await hints()})`);
      await page.locator('.guide-down').click();
      // All the way: past the stretch where the screen stands still (holdVh), or the ride would go on under what follows.
      const inside = () => page.evaluate(() => window.__pw.scroll.p === 1 && Math.abs(scrollY - document.getElementById('spacer').offsetHeight + innerHeight) < 2);
      for (let k = 0; k < 60 && !await inside(); k++) await page.waitForTimeout(100);
      check(await inside(), 'the line leads into the device');
      await page.waitForTimeout(200);
      await scrollP(0);
      // The menu leaves before the camera goes back (holdVh)
      await page.waitForFunction(() => window.__pw.scroll.p === 0, null, { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(700);
      check(await hints() === 'false,false', `only the dots are left (${await hints()})`);

      // Reduced motion
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
      const h = await camState();
      await scrollP(1);
      const r = await camState();
      check(h.every((v, k) => Math.abs(v - r[k]) < 1e-4), 'reduced motion keeps the camera still');
      check(await page.evaluate(() => window.__pw.screenLayer.alpha) === 1, 'reduced motion fades into the page instead');
      await scrollP(0);
      const jump = await page.evaluate(async () => { await window.__pw.app.next(); return window.__pw.carousel.active; });
      check(!jump, 'reduced motion switches devices without a slide');
      check(await page.evaluate(() => document.fonts.check('12px "PW Pixel"', '语言')), 'pixel font is loaded');
    }

    const mem = await page.evaluate(() => ({ ...window.__pw.rendererCtx.renderer.info.memory }));
    out.push(`      memory: ${JSON.stringify(mem)}`);
  } catch (e) {
    check(false, `run aborted: ${e.message.split('\n')[0]}`);
    await shot('aborted').catch(() => {});
  }
  check(problems.size === 0, `no console errors or warnings${[...problems].map((p) => `\n        ${p}`).join('')}`);
  await context.close();
  return { name, out, failed };
}

const results = await Promise.all(runs.map(run));
await browser.close();
await server.close();
for (const r of results) console.log(`\n== ${r.name}: ${r.failed ? `${r.failed} FAILED` : 'passed'}\n${r.out.join('\n')}`);
process.exit(results.some((r) => r.failed) ? 1 : 0);
