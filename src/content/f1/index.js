import './style.css';
import './pages.css';
import TEXT from './text.js';
import { projectsIn } from './data.js';
import { fade, fly, placesOf, recede, rise, roll } from './motion.js';
import { createPivot } from './pivot.js';
import { createProject } from './project.js';
import { createStart } from './start.js';
import { createUpshift, THERE } from './upshift.js';

/**
 * The wheel's page: while the picture stands still, its display changes into a start screen with the projects on it
 * (upshift.js, start.js), as far as the page is scrolled. Below follows the list of all of them (pivot.js). A project's
 * page (project.js) takes the place of both: while it is open the page below is pulled up over the display, so
 * everything still scrolls as one page.
 */
const [NEAR, LEFT] = [0.985, 0.97]; // progress of the push-in: the camera has all but arrived, it is on its way back
const SOON = 0.86; // of the change: to the eye the tiles are in their places, and a press can be taken
const OUT = 2; // pixels a project's page is scrolled down out of the window, until it goes

/** @param {import('../../ui/page.js').PageContext & { hold: () => number }} ctx */
export function mount(ctx) {
  const { stage, page, bus, lang, device, isStill } = ctx;
  const text = TEXT[lang];
  const projects = projectsIn(lang);

  let p = stage.inert ? 0 : 1;
  let at = 0; // how far the display has changed into tiles
  /** @type {{ view: ReturnType<typeof createProject>, from: HTMLElement, list: boolean, scroll: number, closing?: boolean } | null} */
  let shown = null;
  /** @type {ReturnType<typeof createProject> | null} a project's page flying back into its tile */
  let leaving = null;
  /** @type {{ on: Element, x: number, y: number } | null} pressed shortly before the end of the change */
  let early = null;
  let turn = 0; // counts page changes, so that an overtaken one stops
  let running = []; // movements of the page change
  let inView = true;

  const start = createStart({
    ctx, projects, text, onOpen: openProject,
    onDoing: () => { pivot.select(1, true); ctx.toPage(pivot.el); },
    onMore: () => { pivot.select(0, true); ctx.toPage(pivot.el); },
  });
  const pivot = createPivot({ projects, text, lang, isStill, onOpen: openProject });
  page.append(pivot.el);
  const upshift = createUpshift({ root: start.root, device, place: ctx.place,
    getWall: () => ({ tiles: start.tiles, blanks: [...start.wall.children], plan: start.plan }) });

  function updateLive() {
    start.root.inert = at < SOON || Boolean(shown);
    start.setLive(at === 1 && inView && !shown && !running.length && !document.hidden);
  }

  function arrange() {
    const plan = start.arrange();
    const [width, height] = [stage.clientWidth, stage.clientHeight];
    // The pages go on with the wall's own grid, unless its cells are too few and small to read a text in.
    const same = plan.width > 560 || plan.width > width * 0.85;
    const cols = same ? plan.cols : width < 700 ? 4 : 6;
    const wide = same ? plan.wide : (width - 40) / cols;
    const cell = same ? plan.cell : Math.round(wide * 0.75);
    const over = (v) => ((v % cell) + cell) % cell;
    const measures = {
      '--wide': wide, '--cell': cell, '--left': same ? plan.left : 20,
      '--first': same ? over(plan.top - height) : 0, // the first seam below the wheel's display
      '--top': same ? over(plan.top) : 0, // and the first on the wall, for a page that takes its place
    };
    for (const view of [pivot, shown?.view]) {
      if (!view) continue;
      for (const [k, v] of Object.entries(measures)) view.el.style.setProperty(k, `${v}px`);
      view.el.dataset.cols = String(cols);
      view.measure();
    }
  }

  /** Brings the start screen to where the visitor has scrolled. */
  function update() {
    const near = p >= (at ? LEFT : NEAR);
    const hold = ctx.hold();
    const next = isStill() ? Number(near) : hold >= THERE ? 1 : hold;
    if (!near) upshift.release();
    // Ahead of time: the camera is all but there, and nothing else has to be drawn now. Again if the display has changed.
    else if (!at && (next ? !upshift.fresh : !isStill() && !upshift.ready)) {
      start.faceUp();
      arrange();
      if (next < 1) upshift.prepare();
    }
    if (shown && !isStill() && page.getBoundingClientRect().top > OUT) dropProject();
    if (next === at) return;
    if (at === 1) {
      start.setLive(false);
      dropProject();
    }
    at = next;
    upshift.seek(at);
    updateLive();
    if (at < SOON) early = null;
    if (at < 1 || !early) return;
    const { on, x, y } = early;
    early = null;
    on.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }));
  }

  /**
   * A press in the last moment of the change counts once it is over: the page moves on to where the tiles stand still.
   * Of that only their last pixel is seen, as the display does not move with the page yet.
   */
  function finish(e) {
    if (at === 1) return;
    e.stopPropagation();
    const way = ctx.config.devices.f1.holdVh * 0.01 * stage.clientHeight;
    const left = (page.getBoundingClientRect().top - stage.clientHeight) / way; // to scroll, as a share of the way
    if (left > 1 - SOON + 0.01) return; // on the way back already
    early = { on: e.target, x: e.clientX, y: e.clientY };
    window.scrollBy({ top: Math.max(0, left - (1 - THERE) * 0.7) * way, behavior: 'instant' });
  }

  function stopRunning() {
    turn += 1;
    running.forEach((r) => r.cancel());
    running = [];
    leaving?.el.remove();
    leaving = null;
  }

  /** Runs movements together. @returns {Promise<boolean>} false when something else came in between */
  async function play(...moves) {
    const mine = turn;
    running = moves;
    updateLive();
    await Promise.all(moves.map((m) => m.done));
    if (mine !== turn) return false;
    running.forEach((r) => r.cancel());
    running = [];
    return true;
  }

  const scrollTo = (top) => window.scrollTo({ top, behavior: 'instant' });

  /** The other tiles or rows, those closest to the one in question first */
  function around(from, list) {
    const all = list ? pivot.parts : [...start.tiles.map((t) => t.el), start.root.querySelector('.f1-more')];
    const middle = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const [x, y] = middle(from);
    return all.filter((el) => el !== from).map((el) => { const [u, v] = middle(el); return [el, Math.hypot(u - x, v - y)]; })
      .sort((a, b) => a[1] - b[1]).map(([el]) => el);
  }
  /** What stays behind when the name, the bar and the panel leave a tile or a row */
  const rest = (el) => [...el.querySelectorAll(':scope .f1-face > *, :scope > *')]
    .filter((part) => !part.matches('.f1-body, .f1-name, .f1-plane, .f1-mark, .f1-what, .is-name'))
    .concat([...el.querySelectorAll('.f1-what em')]);

  /** The empty blocks or lines behind the tiles or the list */
  const ground = (list) => (list ? pivot.el.querySelector('.f1-grid') : start.wall);

  /** Put a project's page in place of the tiles and the list, its top at the top of the window. */
  function show(view) {
    pivot.keep(true);
    page.classList.add('is-open');
    page.append(view.el);
    start.faceUp();
    arrange(); // before scrolling, as this gives the page its height
    scrollTo(page.getBoundingClientRect().top + window.scrollY);
  }

  function hide() {
    shown.view.el.remove();
    page.classList.remove('is-open');
    pivot.keep(false);
    shown = null;
    updateLive();
  }

  async function openProject(id, from) {
    const project = projects.find((x) => x.id === id);
    if (shown || running.length || at < 1 || !project) return;
    const list = pivot.el.contains(from);
    stopRunning();
    const view = createProject(project, { text, lang, onBack: closeProject });
    const next = { view, from, list, scroll: window.scrollY };
    from.classList.add('is-open');
    if (!isStill() && !await play(recede(around(from, list), 'out', { step: 22, duration: 300 }), fade([...rest(from), ground(list)], 'out'))) {
      from.classList.remove('is-open');
      return;
    }
    const was = placesOf(from);
    shown = next;
    show(view);
    view.title.focus({ preventScroll: true });
    if (!isStill()) await play(fly(view.el, was, 'in'), rise(view.parts, 'in', { wait: 400, step: 42, duration: 640 }),
      fade([view.ground], 'in', { wait: 300, duration: 500 }), recede(view.blocks, 'in', { wait: 360, step: 60, duration: 1000 }), roll(view.counters, { wait: 640 }));
    updateLive();
  }

  /** The same way back: the words go, then the page's own panel, bar and name fly to the tile and hand over to it. */
  async function closeProject() {
    if (!shown || shown.closing) return;
    shown.closing = true;
    stopRunning();
    const { view, from, list, scroll } = shown;
    if (!isStill() && !await play(rise([...view.parts].reverse(), 'out', { step: 16, duration: 230 }),
      recede([...view.blocks].reverse(), 'out', { step: 18, duration: 260 }), fade([view.ground], 'out', { wait: 100, duration: 260 }))) return;
    const { top } = view.el.getBoundingClientRect();
    hide();
    scrollTo(scroll);
    from.focus({ preventScroll: true });
    if (isStill()) from.classList.remove('is-open');
    else {
      leaving = view;
      view.el.classList.add('is-leaving');
      page.append(view.el);
      view.el.style.top = `${top - page.getBoundingClientRect().top}px`;
      const back = fly(view.el, placesOf(from), 'out');
      from.classList.remove('is-open');
      const over = { wait: 600, duration: 180 };
      if (!await play(back, recede(around(from, list), 'in', { wait: 160, step: 36 }), fade([ground(list)], 'in', { wait: 160, duration: 500 }), fade([view.el], 'out', over), fade([from], 'in', over))) return;
      leaving = null;
      view.el.remove();
    }
    updateLive();
  }

  /** Scrolling up out of a project's page leads back to the wheel: the page dissolves over what happens below it. */
  function dropProject() {
    stopRunning();
    if (!shown) return;
    const { view, from } = shown;
    from.classList.remove('is-open');
    const { top } = view.el.getBoundingClientRect();
    if (view.el.contains(document.activeElement)) /** @type {HTMLElement} */ (document.activeElement).blur();
    hide();
    if (isStill()) return;
    leaving = view;
    view.el.classList.add('is-dropped');
    view.el.style.top = `${top}px`;
    stage.append(view.el);
    play(fade([view.el], 'out', { duration: 320 })).then((ended) => { if (ended) stopRunning(); });
  }

  const offs = [
    bus.on('enter:progress', (e) => { p = e.p; update(); }),
    bus.on('enter:hold', update),
  ];
  const listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    offs.push(() => target.removeEventListener(type, fn, opts));
  };
  listen(window, 'keydown', (e) => {
    if (e.key === 'Escape' && shown) closeProject();
  });
  listen(document, 'visibilitychange', updateLive);
  listen(start.root, 'click', finish, true);

  const seen = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updateLive();
  }, { threshold: 0.35 });
  seen.observe(start.root);
  // A phone's address bar does not change the sheet's size, so this is only a real change of the window.
  let size = '';
  const sized = new ResizeObserver(() => {
    const now = `${stage.clientWidth} ${stage.clientHeight}`;
    if (now === size) return;
    size = now;
    upshift.release();
    arrange();
    upshift.seek(at);
  });
  sized.observe(stage);
  offs.push(() => seen.disconnect(), () => sized.disconnect());

  let alive = true;
  arrange();
  update(); // the visitor was faster than this page, or has changed the language on it
  updateLive();
  document.fonts?.load('200 40px "PW Titillium"').then(() => { if (alive) pivot.measure(); }, () => {});

  return {
    dispose() {
      alive = false;
      stopRunning();
      offs.forEach((off) => off());
      upshift.dispose();
      start.dispose();
      pivot.dispose();
      page.classList.remove('is-open');
    },
  };
}
