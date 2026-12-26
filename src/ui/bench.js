/**
 * Comparison for phones: open the site with ?bench. Loaded only then. Not translated.
 * Draws the same push-in in several ways, each once by itself and once with a finger dragging, and ends with a table.
 * It answers one question: what makes frames slow while a finger is down, and would pre-rendered pictures help?
 */
const FRAMES = 40;
const ALONE_MS = 1800;
const DRAG_MS = 4000;
const MODES = [
  ['empty', '空页面', '什么都不画'],
  ['pictures', '预渲染图片', '苹果官网的做法'],
  ['clear', '3D 空画布', '只清屏，不画设备'],
  ['quarter', '3D 1/4 像素', '像素少四分之三'],
  ['full', '3D 原样', '不带网站的触摸和导航栏'],
  ['site', '网站原样', '全部照常'],
];

const css = `
.bench{position:fixed;inset:0;z-index:80;touch-action:none;-webkit-user-select:none;user-select:none;color:#111;font:500 15px/1.5 system-ui,sans-serif}
.bench.through{pointer-events:none}
.bench .card{position:absolute;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top));padding:14px;border-radius:14px;background:#111;color:#fff}
.bench h2{margin:0;font-size:20px}.bench p{margin:4px 0 0}.bench .bar{height:6px;margin-top:10px;border-radius:3px;background:#444;overflow:hidden}
.bench .bar i{display:block;height:100%;width:100%;background:#4fd68a;transform:scaleX(0);transform-origin:left}
.bench button{margin-top:12px;padding:12px 20px;border:0;border-radius:10px;background:#4fd68a;color:#000;font:600 17px system-ui;pointer-events:auto}
.bench table{width:100%;margin-top:8px;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.bench th{color:#9aa;font-weight:500}
.bench td,.bench th{padding:3px 0;text-align:right}.bench td:first-child,.bench th:first-child{text-align:left}.bench .bad{color:#ff8a7a}
.bench .dot{position:absolute;left:50%;bottom:20%;width:60px;height:60px;margin-left:-30px;border-radius:30px;background:#7aa7ff}
.bench canvas{position:absolute;inset:0;width:100%;height:100lvh;z-index:-1}
.benching #nav,.benching #logo,.benching #screen-layer{display:none!important}`;

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** @param {{ rendererCtx: any, app: any, bus: any }} opts */
export async function runBench({ rendererCtx, app, bus }) {
  const { renderer, canvas: scene } = rendererCtx;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  const el = document.createElement('div');
  el.className = 'bench';
  el.innerHTML = '<canvas></canvas><div class="dot"></div><div class="card"></div>';
  document.body.append(el);
  document.documentElement.classList.add('benching');
  const [flat, dot, card] = ['canvas', '.dot', '.card'].map((s) => el.querySelector(s));
  const say = (title, text, extra = '') => { card.innerHTML = `<h2>${title}</h2><p>${text}</p>${extra}`; };

  say('正在准备…', '载入设备和图片');
  await wait(2500);
  await app.switchTo('hasselblad');
  const pictures = await Promise.all(Array.from({ length: FRAMES }, async (_, i) => {
    const r = await fetch(`${import.meta.env.BASE_URL}bench/hasselblad-${String(i).padStart(2, '0')}.webp`);
    return createImageBitmap(await r.blob());
  }));
  flat.width = scene.width;
  flat.height = scene.height;
  const g = flat.getContext('2d', { alpha: false });
  await wait(1500);

  const fullRatio = renderer.getPixelRatio();
  const [w, h] = [scene.clientWidth, scene.clientHeight];

  // --- One finger: how far it has dragged, how many events came and how late ---
  let down = false;
  let p = 0;
  let touch = { y: 0, moves: 0, late: 0 };
  window.addEventListener('touchstart', (e) => { down = true; touch.y = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    const y = e.touches[0].clientY;
    p = Math.min(0.9, Math.max(0, p + (touch.y - y) / 500));
    touch = { y, moves: touch.moves + 1, late: touch.late + performance.now() - e.timeStamp };
  }, { passive: true });
  for (const type of ['touchend', 'touchcancel']) window.addEventListener(type, (e) => { down = e.touches.length > 0; }, { passive: true });

  function enter(mode) {
    const three = !['empty', 'pictures'].includes(mode);
    scene.style.visibility = three ? '' : 'hidden';
    flat.style.display = mode === 'pictures' ? '' : 'none';
    dot.style.display = ['empty', 'clear'].includes(mode) ? '' : 'none';
    rendererCtx.setRenderOverride(mode === 'clear' ? () => renderer.clear() : null);
    renderer.setPixelRatio(mode === 'quarter' ? fullRatio / 2 : fullRatio);
    renderer.setSize(w, h, false);
    document.documentElement.classList.toggle('benching', mode !== 'site');
    el.classList.toggle('through', mode === 'site');
    p = 0;
  }

  function draw(mode) {
    if (mode === 'pictures') g.drawImage(pictures[Math.round((p / 0.9) * (FRAMES - 1))], 0, 0, flat.width, flat.height);
    else if (mode === 'clear') rendererCtx.requestRender();
    else if (mode !== 'empty' && mode !== 'site') bus.emit('enter:progress', { p });
    else if (mode === 'site') rendererCtx.requestRender();
    dot.style.transform = `translateY(${-p * 300}px)`;
  }

  /** Runs one mode; with a finger it starts over when the finger is lifted. @returns {Promise<number[] | null>} frame times */
  const run = (mode, ms, finger, bar) => new Promise((done) => {
    const start = performance.now();
    let last = start;
    const times = [];
    const frame = () => {
      const now = performance.now();
      times.push([now - start, now - last]);
      last = now;
      if (finger && !down) return done(null);
      if (now - start > ms) return done(times);
      if (!finger) p = 0.45 - 0.45 * Math.cos(((now - start) / ms) * Math.PI * 2);
      draw(mode);
      if (bar) bar.style.transform = `scaleX(${(now - start) / ms})`;
      return requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const fps = (times, from) => {
    const part = times.filter(([t]) => t > from);
    return (part.length * 1000) / part.reduce((a, [, d]) => a + d, 0);
  };

  const go = (title, text, label) => new Promise((r) => {
    say(title, text, `<button>${label}</button>`);
    card.querySelector('button').addEventListener('click', r, { once: true });
  });
  await go('对比测试，约 1 分钟', '请先关掉录屏和低电量模式。前 11 秒不用碰屏幕，之后按提示操作 6 次，最后截一张图就行。', '开始');

  const rows = [];
  for (const [mode, name] of MODES) {
    enter(mode);
    say('先别碰屏幕', name);
    await wait(250);
    rows.push({ mode, name, alone: fps(await run(mode, ALONE_MS, false), 300) });
  }
  for (const [i, row] of rows.entries()) {
    enter(row.mode);
    for (;;) {
      say(`${i + 1} / ${rows.length}　${row.name}`, '<b>按住屏幕中间，上下来回拖，别松手</b>，直到进度条走满。', '<div class="bar"><i></i></div>');
      while (!down) await wait(16);
      touch.moves = 0;
      touch.late = 0;
      const times = await run(row.mode, DRAG_MS, true, card.querySelector('i'));
      if (times) {
        Object.assign(row, {
          early: fps(times.filter(([t]) => t < 1000), 0), late: fps(times, 2000), worst: Math.max(...times.filter(([t]) => t > 300).map(([, d]) => d)),
          moves: touch.moves / (DRAG_MS / 1000), delay: touch.late / (touch.moves || 1),
        });
        break;
      }
    }
    say('好了，松手', '');
    while (down) await wait(16);
    await wait(500);
  }

  enter('empty');
  dot.style.display = 'none';
  const n = (v) => `<td class="${v < 45 ? 'bad' : ''}">${v.toFixed(0)}</td>`;
  say('测完了，请截图发给我', '数字是每秒帧数，60 为满。', `<table><tr><th></th><th>不碰</th><th>刚按</th><th>按久</th><th>最慢</th><th>触摸/秒</th><th>延迟</th></tr>${
    rows.map((r) => `<tr><td>${r.name}</td>${n(r.alone)}${n(r.early)}${n(r.late)}<td>${r.worst.toFixed(0)}ms</td><td>${r.moves.toFixed(0)}</td><td>${r.delay.toFixed(0)}ms</td></tr>`).join('')
  }</table><p>${scene.width}×${scene.height}　DPR ${window.devicePixelRatio}　版本 ${__BUILD__}</p>`);
  return rows;
}
