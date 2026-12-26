import { dayIn, esc } from './data.js';
import { layout } from './grid.js';
import { icon } from './icons.js';
import { IN, OUT, tilt } from './motion.js';

const EVERY_MS = 4600; // a tile turns over

/** @param {import('./data.js').Project} p */
function projectFaces(p, lang) {
  const news = [p.release?.tag, p.pushed && dayIn(lang, p.pushed, true)].filter(Boolean);
  return {
    front: `${icon(p.icon)}<b>${esc(p.name)}</b>`,
    back: `<span class="f1-news">${news.map((s) => `<i>${esc(s)}</i>`).join('')}</span><b>${esc(p.name)}</b>`,
    wide: `<strong>${esc(p.name.toLowerCase())}</strong><em>${esc(p.line)}</em><b>${esc(news.join('  ·  '))}</b>${icon(p.icon)}`,
  };
}

/**
 * The start screen on the wheel's display. The wide tile is the project whose number the gear has.
 * @param {{
 *   ctx: import('../../ui/page.js').PageContext, projects: import('./data.js').Project[], text: any,
 *   onOpen: (id: string, el: HTMLElement) => void, onDoing: () => void, onMore: () => void,
 * }} opts
 */
export function createStart({ ctx, projects, text, onOpen, onDoing, onMore }) {
  const { stage, lang, device, isStill } = ctx;
  const root = document.createElement('div');
  root.className = 'f1-start';
  root.style.background = device.screen.bg;
  stage.append(root);

  const done = projects.filter((p) => !p.doing);
  const doing = projects.filter((p) => p.doing);
  /** @type {{ el: HTMLElement, rect: any, role: 'gear' | 'lap' | 'row', size: string, live: boolean }[]} */
  let tiles = [];
  let plan = null;
  let gear = null;
  let timer = 0;
  let turning = null;
  let next = 0;

  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'f1-round f1-more';
  more.setAttribute('aria-label', text.more);
  more.innerHTML = icon('down');
  more.addEventListener('click', onMore);

  function tile({ id, label, color, size, front, back }) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `f1-tile is-${size}`;
    el.dataset.id = id;
    el.setAttribute('aria-label', label);
    el.style.setProperty('--tile', color);
    el.innerHTML = `<span class="f1-body"><i class="f1-plane"></i><span class="f1-face">${front}</span>${back ? `<span class="f1-face is-back">${back}</span>` : ''}</span>`;
    return el;
  }

  /** The tiles in their order, for the gear the wheel is in: 1 is the project updated last. */
  function fill() {
    gear = device.dash.gear;
    const chosen = done[Math.max(0, gear - 1) % done.length];
    const projectTile = (p) => {
      const size = p === chosen ? 'wide' : p.tile;
      const { front, back, wide } = projectFaces(p, lang);
      const live = size === 'medium' && (p.release || p.pushed);
      return {
        size, live, role: p === chosen ? 'gear' : 'row',
        el: tile({ id: p.id, label: p.name, color: p.color, size, front: size === 'wide' ? wide : front, back: live && back }),
      };
    };
    tiles = [];
    if (doing.length) {
      const lines = doing.map((p) => `<i>${esc(p.name)}${p.progress === null ? '' : `<u>${p.progress}%</u>`}</i>`).join('');
      tiles.push({
        size: 'medium', live: false, role: 'lap',
        el: tile({ id: 'doing', label: `${text.doing}: ${doing.map((p) => p.name).join(', ')}`, color: doing[0].color, size: 'medium',
          front: `<span class="f1-news">${lines}</span><b>${text.doing}</b><s>${doing.length}</s>` }),
      });
    }
    if (chosen) tiles.push(projectTile(chosen));
    for (const p of done) if (p !== chosen) tiles.push(projectTile(p));
    root.replaceChildren(...tiles.map((t) => t.el), more);
  }

  /** @returns the grid's measures, for the pages below to line up with */
  function arrange() {
    if (gear !== device.dash.gear) fill();
    const { safeHeight } = ctx.place();
    plan = layout(tiles.map((t) => t.size), { width: stage.clientWidth, height: safeHeight, full: stage.clientHeight });
    root.style.setProperty('--cell', `${plan.cell}px`);
    tiles.forEach((t, i) => {
      t.rect = plan.rects[i];
      for (const [k, v] of Object.entries(t.rect)) t.el.style[k] = `${v}px`;
    });
    Object.assign(more.style, { left: `${plan.left + plan.width - 40}px`, top: `${plan.top + plan.height + 16}px` });
    return plan;
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('.f1-tile');
    if (!el) return;
    if (el.dataset.id === 'doing') onDoing();
    else onOpen(el.dataset.id, el);
  });
  const untilt = tilt(root, '.f1-tile', isStill);

  /** Live tiles: now and then one turns over and shows what is new, later it turns back. */
  async function turnOne() {
    const live = tiles.filter((t) => t.live);
    if (live.length && !isStill() && !root.querySelector('.f1-tile:active')) {
      const { el } = live[next % live.length];
      next += 1;
      const body = el.querySelector('.f1-body');
      const run = (from, to, duration, easing) => {
        turning = body.animate([{ transform: `perspective(900px) rotateX(${from}deg)` }, { transform: `perspective(900px) rotateX(${to}deg)` }], { duration, easing, fill: 'both' });
        return turning.finished.then(() => true, () => false);
      };
      const half = await run(0, 90, 190, IN);
      const edge = turning;
      if (half) {
        el.classList.toggle('is-turned');
        await run(-90, 0, 420, OUT);
      }
      edge?.cancel();
      turning?.cancel();
      turning = null;
    }
    if (timer) timer = window.setTimeout(turnOne, EVERY_MS);
  }

  function setLive(on) {
    if (on === Boolean(timer)) return;
    window.clearTimeout(timer);
    timer = on ? window.setTimeout(turnOne, EVERY_MS) : 0;
    if (!on) turning?.finish();
  }

  return {
    root, arrange, setLive,
    get tiles() { return tiles; },
    find: (id) => tiles.find((t) => t.el.dataset.id === id)?.el,
    /** Every tile with its front up, as the display turns into them */
    faceUp: () => tiles.forEach((t) => t.el.classList.remove('is-turned')),
    dispose() {
      setLive(false);
      untilt();
    },
  };
}
