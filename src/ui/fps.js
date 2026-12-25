/**
 * Frame rate panel for screen recordings: open the site with ?fps. Loaded only then.
 * Measures the time between frames while something moves, says what was going on, and keeps a table per device, so one
 * look at the end of a recording tells where it stutters. Text is plain and large on purpose. Not translated.
 * ?dpr=2 (pixels per point) and ?aa=0 (no edge smoothing) try other settings; main.js reads them.
 */
const BARS = 120;
const SLOW = 1.6; // times the screen's own rhythm that counts as a dropped frame
const LABEL = { still: '静止操作', slide: '左右切换', scroll: '上下惯性', finger: '手指上下拖' };

const css = `
.fps{position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom));z-index:60;width:min(344px,calc(100vw - 16px));padding:8px 10px;
border-radius:10px;background:rgba(0,0,0,.78);color:#fff;font:500 11px/1.45 ui-monospace,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums;pointer-events:none}
.fps b{font-size:26px;line-height:1;font-weight:700}.fps canvas{display:block;width:100%;height:44px;margin:5px 0}
.fps table{width:100%;border-collapse:collapse}.fps td,.fps th{padding:0 4px 0 0;text-align:right;font-weight:500}.fps td:first-child,.fps th:first-child{text-align:left}
.fps th{color:#9aa}.fps .bad{color:#ff8a7a}.fps nav{display:flex;gap:6px;margin-top:6px;pointer-events:auto}
.fps nav a,.fps nav button{flex:1;padding:7px 0;border:0;border-radius:6px;background:rgba(255,255,255,.16);color:#fff;font:inherit;text-align:center;text-decoration:none}
.fps nav .on{background:#fff;color:#000}.fps.min table,.fps.min .more{display:none}
/* The navigation is at the bottom on phones. */
@media (max-width:700px){.fps{bottom:auto;top:calc(8px + env(safe-area-inset-top))}}`;

/** @param {{ rendererCtx: any, app: any, getP: () => number, isSliding: () => boolean, params: URLSearchParams }} opts */
export function createFps({ rendererCtx, app, getP, isSliding, params }) {
  const { renderer, stats } = rendererCtx;
  const style = document.createElement('style');
  style.textContent = css;
  const el = document.createElement('div');
  el.className = 'fps';
  const link = (text, set) => {
    const q = new URLSearchParams(params);
    for (const k of ['dpr', 'aa', 'pan']) q.delete(k);
    for (const [k, v] of Object.entries(set)) q.set(k, v);
    const on = ['dpr', 'aa', 'pan'].every((k) => (params.get(k) ?? '') === (set[k] ?? ''));
    return `<a class="${on ? 'on' : ''}" href="?${q.toString().replace(/=(&|$)/g, '$1')}">${text}</a>`;
  };
  el.innerHTML = `<div class="now"></div><canvas></canvas><div class="more"></div><table></table>
<nav>${link('原样', {})}${link('2倍', { dpr: '2' })}${link('无抗锯齿', { aa: '0' })}${link('旧滑动', { pan: '0' })}<button data-do="reset">清零</button><button data-do="min">收起</button></nav>`;
  document.head.append(style);
  document.body.append(el);
  const [now, graph, more, table] = ['.now', 'canvas', '.more', 'table'].map((s) => el.querySelector(s));
  graph.width = BARS * 3;
  graph.height = 88;
  const g = graph.getContext('2d');

  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 44);

  /** The screen's own rhythm: the quickest frames seen, whether or not anything is drawn. */
  let beat = 1000 / 60;
  let gaps = [];
  /** @type {{ ms: number, js: number }[]} */
  let recent = [];
  /** @type {Map<string, { n: number, ms: number, slow: number, worst: number, js: number }>} */
  let rows = new Map();
  let hitches = [];
  let last = 0;
  let drawn = stats.frames;
  let repeats = 0; // most drawings within one frame; anything but 1 is a bug
  let moving = false;
  let drawnAt = 0;
  let drawnP = 0;
  /** Time between two calls by the browser, drawn or not: long ones mean it holds the page back. */
  let calls = [];
  let shownAt = 0;

  let scrolledAt = 0;
  let touching = false;
  const onTouch = (e) => { touching = e.touches.length > 0; };
  for (const type of ['touchstart', 'touchend', 'touchcancel']) window.addEventListener(type, onTouch, { passive: true });
  const action = () => {
    if (isSliding()) return 'slide';
    if (getP() <= 0.001 || performance.now() - scrolledAt > 200) return 'still';
    return touching ? 'finger' : 'scroll';
  };
  const onScroll = () => { scrolledAt = performance.now(); };
  window.addEventListener('scroll', onScroll, { passive: true });

  function record(ms) {
    const what = action();
    const key = `${app.getCurrentId()} ${what}`;
    const row = rows.get(key) ?? { n: 0, ms: 0, slow: 0, worst: 0, js: 0 };
    rows.set(key, row);
    row.n += 1;
    row.ms += ms;
    row.js += stats.ms;
    row.worst = Math.max(row.worst, ms);
    if (ms > beat * SLOW) row.slow += 1;
    if (ms > 45) hitches = [`${ms.toFixed(0)}ms ${app.getCurrentId()} ${LABEL[what]} p${getP().toFixed(2)}`, ...hitches].slice(0, 3);
    recent.push({ ms, js: stats.ms });
    if (recent.length > BARS) recent.shift();
  }

  function draw(time) {
    g.clearRect(0, 0, graph.width, graph.height);
    recent.forEach(({ ms, js }, i) => {
      const h = Math.min(86, ms * 1.7);
      g.fillStyle = ms > 45 ? '#ff5a45' : ms > beat * SLOW ? '#ffb340' : '#4fd68a';
      g.fillRect(i * 3, 88 - h, 2, h);
      g.fillStyle = 'rgba(0,0,0,.45)'; // the part spent in our own code
      g.fillRect(i * 3, 88 - Math.min(h, js * 1.7), 2, Math.min(h, js * 1.7));
    });
    if (time - shownAt < 400) return;
    shownAt = time;
    const part = recent.slice(-60);
    const sum = part.reduce((a, r) => a + r.ms, 0);
    const worst = Math.max(0, ...part.map((r) => r.ms));
    const js = part.reduce((a, r) => a + r.js, 0) / (part.length || 1);
    now.innerHTML = `<b>${sum ? (part.length * 1000 / sum).toFixed(0) : '--'}</b> fps${moving ? '' : '（静止）'} 最慢 ${worst.toFixed(0)}ms 代码 ${js.toFixed(1)}ms`;
    const { calls: draws, triangles } = stats;
    const beatNow = calls.reduce((a, v) => a + v, 0) / (calls.length || 1);
    more.innerHTML = `${app.getCurrentId()} p${getP().toFixed(2)} 屏幕 ${(1000 / beat).toFixed(0)}Hz DPR ${window.devicePixelRatio}<br>`
      + `${renderer.domElement.width}×${renderer.domElement.height} 清晰度 ${Math.round(stats.scale * 100)}% 绘制 ${draws} 次 ${(triangles / 1000).toFixed(0)}k 面 重建 ${stats.resizes} 每帧画 ${repeats} 遍<br>浏览器回调间隔 ${beatNow.toFixed(0)}ms ${touching ? '手指按着' : ''}<br>`
      + `${gpu}<br>版本 ${__BUILD__}<br><span class="bad">${hitches.join('<br>')}</span>`;
    table.innerHTML = `<tr><th>设备 动作</th><th>平均</th><th>掉帧</th><th>最慢</th><th>代码</th></tr>${[...rows].slice(-9).map(([k, r]) => {
      const [id, what] = k.split(' ');
      return `<tr><td>${id} ${LABEL[what]}</td><td>${(r.n * 1000 / r.ms).toFixed(0)}</td><td>${Math.round((r.slow / r.n) * 100)}%</td><td>${r.worst.toFixed(0)}</td><td>${(r.js / r.n).toFixed(1)}</td></tr>`;
    }).join('')}`;
  }

  function loop(time) {
    const ms = time - last;
    last = time;
    const fresh = stats.frames !== drawn;
    repeats = Math.max(repeats, stats.frames - drawn);
    drawn = stats.frames;
    if (ms < 1000) {
      gaps.push(ms);
      if (gaps.length === 90) {
        // Lower quartile: dropped frames do not hide the rhythm. A battery saver's 30 Hz shows up here as 30.
        beat = gaps.sort((a, b) => a - b)[22];
        gaps = [];
      }
      // The time since the last new picture, also when frames went by without one: a picture that only moves every
      // 100 ms looks like 10 fps, however often the page could have drawn. Longer than 200 ms: it was at rest.
      // Frames left out while the scene stands still do not count.
      if (fresh && time - drawnAt < 200 && (time - drawnAt < ms * 1.5 || getP() !== drawnP)) record(time - drawnAt);
      calls = [...calls.slice(-29), ms];
    }
    if (fresh) {
      drawnAt = time;
      drawnP = getP();
    }
    moving = time - drawnAt < 200;
    draw(time);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame((t) => { last = t; loop(t); });

  el.addEventListener('click', (e) => {
    const what = e.target.dataset?.do;
    if (what === 'min') e.target.textContent = el.classList.toggle('min') ? '展开' : '收起';
    if (what !== 'reset') return;
    recent = [];
    rows = new Map();
    hitches = [];
  });
}
