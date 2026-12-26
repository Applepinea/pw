import './style.css';
import './pages.css';
import TEXT from './text.js';
import { projectsIn } from './data.js';
import { fade, fly, placesOf, recede, rise, roll } from './motion.js';
import { createPivot } from './pivot.js';
import { createProject } from './project.js';
import { createStart } from './start.js';
import { createUpshift } from './upshift.js';

/**
 * The wheel's page: while the picture stands still, its display changes into a start screen with the projects on it
 * (upshift.js, start.js), as far as the page is scrolled. Below follows the list of all of them (pivot.js). A project's
 * page (project.js) takes the place of both: while it is open the page below is pulled up over the display, so
 * everything still scrolls as one page.
 */
const [NEAR, LEFT] = [0.985, 0.97]; // progress of the push-in: the camera has all but arrived, it is on its way back
const THERE = 0.998; // of the change: the rest is less than a pixel of scrolling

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
  const upshift = createUpshift({ root: start.root, device, place: ctx.place, getTiles: () => start.tiles });

  function updateLive() {
    start.root.inert = at < 1 || Boolean(shown);
    start.setLive(at === 1 && inView && !shown && !running.length && !document.hidden);
  }

  function arrange() {
    const plan = start.arrange();
    // In line with the tiles, unless those are too few across to read a text between.
    const side = plan.width > 560 ? plan.left : Math.min(plan.left, Math.max(20, Math.round((stage.clientWidth - 640) / 2)));
    for (const [k, v] of [['--x', side], ['--cell', plan.cell]]) {
      for (const el of [pivot.el, shown?.view.el]) el?.style.setProperty(k, `${v}px`);
    }
    pivot.measure();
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
    if (next === at) return;
    if (at === 1) {
      start.setLive(false);
      dropProject();
    }
    at = next;
    upshift.seek(at);
    updateLive();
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
    .filter((part) => !part.matches('.f1-body, .f1-name, .f1-plane, .f1-mark, .f1-what'))
    .concat([...el.querySelectorAll('.f1-what em')]);

  /** Put a project's page in place of the tiles and the list, its top at the top of the window. */
  function show(view) {
    pivot.keep(true);
    page.classList.add('is-open');
    page.append(view.el);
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
    if (!isStill() && !await play(recede(around(from, list), 'out', { step: 22, duration: 300 }), fade(rest(from), 'out'))) return;
    const was = placesOf(from);
    shown = next;
    show(view);
    start.faceUp();
    arrange();
    view.title.focus({ preventScroll: true });
    if (!isStill()) await play(fly(view.el, was, 'in'), rise(view.parts, 'in', { wait: 400, step: 42, duration: 640 }), roll(view.counters, { wait: 640 }));
    updateLive();
  }

  /** The same way back: the words go, then the page's own panel, bar and name fly to the tile and hand over to it. */
  async function closeProject() {
    if (!shown || shown.closing) return;
    shown.closing = true;
    stopRunning();
    const { view, from, list, scroll } = shown;
    if (!isStill() && !await play(rise([...view.parts].reverse(), 'out', { step: 16, duration: 230 }))) return;
    const { top } = view.el.getBoundingClientRect();
    hide();
    scrollTo(scroll);
    from.focus({ preventScroll: true });
    if (!isStill()) {
      leaving = view;
      view.el.classList.add('is-leaving');
      page.append(view.el);
      view.el.style.top = `${top - page.getBoundingClientRect().top}px`;
      const back = fly(view.el, placesOf(from), 'out');
      const over = { wait: 600, duration: 180 };
      if (!await play(back, recede(around(from, list), 'in', { wait: 160, step: 36, duration: 620 }), fade([view.el], 'out', over), fade([from], 'in', over))) return;
      leaving = null;
      view.el.remove();
    }
    updateLive();
  }

  /** Scrolling up out of a project's page leads back to the wheel: the page dissolves over what happens below it. */
  function dropProject() {
    stopRunning();
    if (!shown) return;
    const { view } = shown;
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
