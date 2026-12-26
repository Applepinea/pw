import './style.css';
import TEXT from './text.js';
import { projectsIn } from './data.js';
import { createFlip } from './flip.js';
import { fade, fly, turnstile } from './motion.js';
import { createPivot } from './pivot.js';
import { createProject } from './project.js';
import { createStart } from './start.js';

/**
 * The wheel's page: its display turns into a Windows Phone start screen with the projects on it (flip.js, start.js),
 * below follows the list of all of them (pivot.js). A project's page (project.js) takes the place of both: while it is
 * open the page below is pulled up over the display, so everything still scrolls as one page.
 */
const OPEN = 0.985; // progress of the push-in: the display has arrived
const CLOSE = 0.975;
// Scrolling back quickly: a project's page has to be gone, then the display has to come back, all before the sheet is
// hidden (NEAR in ui/page.js). In this order, so that they are never seen on top of each other.
const LEFT = 0.955;
const [BACK, LATEST] = [0.935, 0.965];

let wasOpen = false; // when the page was last taken down: it is built again when the language changes

/** @param {import('../../ui/page.js').PageContext} ctx */
export function mount(ctx) {
  const { stage, page, bus, lang, device, isStill } = ctx;
  const text = TEXT[lang];
  const projects = projectsIn(lang);

  let isOpen = false; // the display has turned into tiles
  /** @type {{ view: ReturnType<typeof createProject>, from: HTMLElement, list: boolean, scroll: number, closing?: boolean } | null} */
  let shown = null;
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

  const flip = createFlip({
    root: start.root, screen: device.screen, getDash: () => device.dash, place: ctx.place,
    getTiles: () => start.tiles, isStill, onRest: updateLive,
  });

  function updateLive() {
    start.setLive(isOpen && inView && !shown && !flip.moving && !running.length && !document.hidden);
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

  function stopRunning() {
    turn += 1;
    running.forEach((r) => r.cancel());
    running = [];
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
  /** The coloured square and the icon on it, which a tile, a row of the list and a project's page have in common */
  const square = (el) => [el.querySelector('.f1-plane'), el.querySelector('.f1-icon')];
  const WORDS = 'b, strong, em, small, .f1-news, s';
  const places = (el) => square(el).map((part) => part?.getBoundingClientRect());
  const flight = (to, was) => fly(square(to).flatMap((part, i) => (part && was[i]?.width ? [[part, was[i]]] : [])));
  /** The other tiles or rows, those closest to the one in question last */
  function around(from, list) {
    const all = list ? pivot.parts : [...start.tiles.map((t) => t.el), start.root.querySelector('.f1-more')];
    return all.filter((el) => el !== from);
  }

  /** Put a project's page in place of the tiles and the list, its top at the top of the window. */
  function show(view) {
    page.classList.add('is-open');
    page.append(view.el);
    scrollTo(page.getBoundingClientRect().top + window.scrollY);
    start.root.inert = true;
  }

  function hide() {
    shown.view.el.remove();
    page.classList.remove('is-open');
    start.root.inert = false;
    shown = null;
  }

  async function openProject(id, from) {
    const project = projects.find((p) => p.id === id);
    if (shown || running.length || flip.moving || !project) return;
    const list = pivot.el.contains(from);
    stopRunning();
    const view = createProject(project, { text, lang, onBack: closeProject });
    const next = { view, from, list, scroll: window.scrollY };
    if (!isStill()) {
      from.classList.add('is-chosen');
      const free = await play(turnstile(around(from, list), 'out'));
      from.classList.remove('is-chosen');
      if (!free) return;
    }
    const was = places(from);
    shown = next;
    show(view);
    arrange();
    view.title.focus({ preventScroll: true });
    if (!isStill()) await play(turnstile(view.parts, 'in', { step: 45 }), flight(view.square, was));
    updateLive();
  }

  async function closeProject() {
    if (!shown || shown.closing) return;
    shown.closing = true;
    stopRunning();
    const { view, from, list, scroll } = shown;
    if (!isStill() && !await play(turnstile(view.parts, 'out', { step: 20 }))) return;
    const was = places(view.square);
    hide();
    scrollTo(scroll);
    from.focus({ preventScroll: true });
    if (!isStill()) await play(turnstile(around(from, list), 'in'), flight(from, was), fade([...from.querySelectorAll(WORDS)], 'in'));
    updateLive();
  }

  /** Scrolling up out of a project's page leads back to the wheel: the page is gone before the display returns. */
  function dropProject() {
    if (!shown) return stopRunning();
    stopRunning();
    const { view } = shown;
    const { top } = view.el.getBoundingClientRect();
    if (view.el.contains(document.activeElement)) /** @type {HTMLElement} */ (document.activeElement).blur();
    hide();
    start.root.classList.add('is-bare');
    if (isStill()) return undefined;
    stage.append(view.el);
    view.el.style.marginTop = `${top}px`;
    play(fade([view.el], 'out')).then(() => view.el.remove());
    return undefined;
  }

  const offs = [
    bus.on('enter:progress', ({ p }) => {
      if (!isOpen && p >= OPEN) {
        isOpen = true;
        start.root.classList.remove('is-bare');
        if (!flip.moving) {
          start.faceUp();
          arrange();
        }
        flip.turn(true);
        updateLive();
      } else if (isOpen && p < CLOSE) {
        isOpen = false;
        start.setLive(false);
        dropProject();
        start.faceUp();
        flip.turn(false);
      }
      if (!isOpen && p < LEFT && running.length) stopRunning();
      if (!isOpen) flip.limit(Math.max(0, (p - BACK) / (LATEST - BACK)));
    }),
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
    flip.finish();
    arrange();
  });
  sized.observe(stage);
  offs.push(() => seen.disconnect(), () => sized.disconnect());

  arrange();
  if (!stage.inert) { // the visitor was faster than this page, or has changed the language on it
    isOpen = true;
    flip.turn(true, wasOpen);
  }

  return {
    dispose() {
      wasOpen = isOpen;
      stopRunning();
      offs.forEach((off) => off());
      flip.dispose();
      start.dispose();
      pivot.dispose();
      page.classList.remove('is-open');
    },
  };
}
