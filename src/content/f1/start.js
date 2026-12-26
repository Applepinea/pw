import { dayIn, esc } from './data.js';
import { layout } from './grid.js';
import { icon } from './icons.js';
import { digits, ripple, tilt, turnBox } from './motion.js';

const EVERY_MS = 4600; // a tile turns over
const DAWN = [0.36, 0.74]; // of the change: in light mode the light comes on over the wall (light.css)
const DEEP = [9, 62, 78]; // on its way the dark turns into this deep cyan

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
 * The start screen on the wheel's display: tiles in a wall of blocks. The wide tile is the project whose number the gear has.
 * @param {{
 *   ctx: import('../../ui/page.js').PageContext, projects: import('./data.js').Project[], text: any,
 *   onOpen: (id: string, el: HTMLElement) => void, onDoing: () => void, onMore: () => void,
 * }} opts
 */
export function createStart({ ctx, projects, text, onOpen, onDoing, onMore }) {
  const { stage, page, bus, lang, device, isStill } = ctx;
  const root = document.createElement('div');
  root.className = 'f1-start';
  root.style.setProperty('--screen', device.screen.bg);
  stage.append(root);
  const night = document.createElement('i'); // the dark of the display over the empty blocks; the tiles have shadows of their own
  night.className = 'f1-night';
  const dark = [1, 3, 5].map((k) => parseInt(device.screen.bg.slice(k, k + 2), 16));

  const done = projects.filter((p) => !p.doing);
  const doing = projects.filter((p) => p.doing);
  /** @type {{ el: HTMLElement, rect: any, size: string, live: boolean }[]} */
  let tiles = [];
  let plan = null;
  let gear = null;
  let timer = 0;
  /** @type {import('./motion.js').Move | null} */
  let turning = null;
  /** @type {import('./motion.js').Move | null} */
  let wave = null;
  let next = 0;
  const wall = document.createElement('div'); // the empty blocks
  wall.className = 'f1-wall';

  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'f1-more';
  more.innerHTML = `${text.more}${icon('down')}`;
  more.addEventListener('click', onMore);

  function tile({ id, label, paint, size, front, back }) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `f1-tile is-${size}`;
    el.dataset.id = id;
    el.setAttribute('aria-label', label);
    el.style.cssText = paint;
    el.innerHTML = `<span class="f1-body"><i class="f1-plane"></i><span class="f1-face">${front}</span>${back ? `<span class="f1-face is-back">${back}</span>` : ''}<i class="f1-dusk"></i></span>`;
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
        el: tile({ id: p.id, label: p.name, paint: p.paint, size, front: size === 'wide' ? wide : front, back: live && back }),
      };
    };
    tiles = [];
    if (doing.length) {
      const names = doing.map((p) => `<i>${esc(p.name)}${p.progress === null ? '' : `<u>${p.progress}%</u>`}</i>`).join('');
      tiles.push({
        size: 'medium', live: false,
        el: tile({ id: 'doing', label: `${text.doing}: ${doing.map((p) => p.name).join(', ')}`, paint: doing[0].paint, size: 'medium',
          front: `<strong>${text.doing}</strong><span class="f1-no">${digits(String(doing.length))}</span><span class="f1-names">${names}</span>` }),
      });
    }
    if (chosen) tiles.push(projectTile(chosen));
    for (const p of done) if (p !== chosen) tiles.push(projectTile(p));
    root.replaceChildren(wall, night, ...tiles.map((t) => t.el), more);
  }

  /** How light it is on the sheet. Once it is, the page has [data-lit], by which the logo changes its colour. */
  function dawn() {
    const { classList } = root;
    const h = classList.contains('is-moving') ? ctx.hold() : Number(classList.contains('is-on'));
    const t = Math.min(1, Math.max(0, (h - DAWN[0]) / (DAWN[1] - DAWN[0])));
    const lit = t > 0.58;
    night.style.opacity = String(1 - t * t * (3 - 2 * t));
    night.style.backgroundColor = `rgb(${dark.map((v, i) => Math.round(v + (DEEP[i] - v) * Math.min(1, t * 2)))})`;
    if (lit === page.hasAttribute('data-lit')) return;
    page.toggleAttribute('data-lit', lit);
    bus.emit('sheet:change');
  }
  const soon = () => queueMicrotask(dawn); // after index.js has moved everything
  const offs = [bus.on('enter:progress', soon), bus.on('enter:hold', soon)];
  soon();

  /** @returns the grid's measures, for the pages below to line up with */
  function arrange() {
    if (gear !== device.dash.gear) fill();
    const { safeHeight } = ctx.place();
    plan = layout(tiles.map((t) => t.size), { width: stage.clientWidth, height: safeHeight, full: stage.clientHeight });
    root.style.setProperty('--cell', `${plan.cell}px`);
    const put = (el, rect) => { for (const [k, v] of Object.entries(rect)) el.style[k] = `${v}px`; return el; };
    tiles.forEach((t, i) => put(t.el, t.rect = plan.rects[i]));
    wall.replaceChildren(...plan.blanks.map((rect) => put(document.createElement('i'), rect)));
    Object.assign(more.style, { right: `${stage.clientWidth - plan.left - plan.width}px`, top: `${plan.top + plan.height}px` });
    return plan;
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('.f1-tile');
    if (!el && e.target.parentElement === wall && !isStill() && !wave) { // an empty block: only the wall answers
      wave = ripple([...tiles.map((t) => t.el), ...wall.children], (one) => {
        const r = one.getBoundingClientRect();
        return Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY);
      });
      wave.done.then(() => { wave = null; });
    }
    if (!el) return;
    if (el.dataset.id === 'doing') onDoing();
    else onOpen(el.dataset.id, el);
  });
  const untilt = tilt(root, '.f1-tile', isStill);

  /** Live tiles: now and then one turns over and shows what is new, later it turns back. */
  async function turnOne() {
    const live = tiles.filter((t) => t.live);
    if (live.length && !isStill() && !wave && !root.querySelector('.f1-tile:active')) {
      turning = turnBox(live[next % live.length].el);
      next += 1;
      await turning.done;
      turning = null;
    }
    if (timer) timer = window.setTimeout(turnOne, EVERY_MS);
  }

  function setLive(on) {
    if (on === Boolean(timer)) return;
    window.clearTimeout(timer);
    timer = on ? window.setTimeout(turnOne, EVERY_MS) : 0;
    if (on) return;
    turning?.cancel();
    wave?.cancel();
  }

  return {
    root, arrange, setLive,
    get tiles() { return tiles; },
    wall,
    get plan() { return plan; },
    find: (id) => tiles.find((t) => t.el.dataset.id === id)?.el,
    /** Every tile with its front up, as they come out of the display */
    faceUp: () => tiles.forEach((t) => t.el.classList.remove('is-turned')),
    dispose() {
      setLive(false);
      untilt();
      offs.forEach((off) => off());
      page.removeAttribute('data-lit');
    },
  };
}
