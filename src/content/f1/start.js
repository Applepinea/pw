import { dayIn, esc } from './data.js';
import { layout } from './grid.js';
import { icon } from './icons.js';
import { digits, IN, OUT, tilt } from './motion.js';

const EVERY_MS = 4600; // a tile turns over

const mark = '<i class="f1-mark"></i>';
const value = (name, v) => (v ? `<span class="f1-value"><small>${name}</small>${digits(esc(v))}</span>` : '');

/** @param {import('./data.js').Project} p @param {string} gear as the wheel shows it */
function projectFaces(p, { text, lang, gear }) {
  const name = `<b class="f1-name">${mark}<span class="f1-title">${esc(p.name)}</span></b>`;
  const day = p.pushed && dayIn(lang, p.pushed, true);
  return {
    front: `${icon(p.icon)}<span class="f1-no">${digits(p.no)}</span>${name}`,
    back: `<span class="f1-news">${value(text.version, p.release?.tag)}${value(text.updated, day)}</span>${name}`,
    wide: `<span class="f1-ghost">${gear}</span>${name}<em>${esc(p.line)}</em>
      <span class="f1-news">${value(text.language, p.language)}${value(text.version, p.release?.tag)}${value(text.updated, day)}</span>`,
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
  /** @type {{ el: HTMLElement, rect: any, size: string, live: boolean }[]} */
  let tiles = [];
  let plan = null;
  let gear = null;
  let timer = 0;
  let turning = null;
  let next = 0;

  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'f1-more';
  more.innerHTML = `${text.more}${icon('down')}`;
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
      const { front, back, wide } = projectFaces(p, { text, lang, gear: gear < 0 ? 'R' : gear || 'N' });
      const live = size === 'medium' && (p.release || p.pushed);
      return {
        size, live,
        el: tile({ id: p.id, label: p.name, color: p.color, size, front: size === 'wide' ? wide : front, back: live && back }),
      };
    };
    tiles = [];
    if (doing.length) {
      const names = doing.map((p) => `<i>${esc(p.name)}${p.progress === null ? '' : `<u>${p.progress}%</u>`}</i>`).join('');
      tiles.push({
        size: 'medium', live: false,
        el: tile({ id: 'doing', label: `${text.doing}: ${doing.map((p) => p.name).join(', ')}`, color: doing[0].color, size: 'medium',
          front: `<strong>${text.doing}</strong><span class="f1-no">${digits(String(doing.length))}</span><span class="f1-names">${names}</span>` }),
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
    Object.assign(more.style, { right: `${stage.clientWidth - plan.left - plan.width}px`, top: `${plan.top + plan.height + 12}px` });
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
      const half = await run(0, 90, 260, IN);
      const edge = turning;
      if (half) {
        el.classList.toggle('is-turned');
        await run(-90, 0, 620, OUT);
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
    /** Every tile with its front up, as they come out of the display */
    faceUp: () => tiles.forEach((t) => t.el.classList.remove('is-turned')),
    dispose() {
      setLive(false);
      untilt();
    },
  };
}
