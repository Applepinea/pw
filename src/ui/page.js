/**
 * The page below each device. Every device has its own module in content/<id>/, loaded when there is time (PLAN 5.8).
 * A page has two places: `stage`, a transparent sheet that lies exactly on the device's screen once that fills the
 * window, and `page`, the ordinary page that follows below it.
 */
const PAGES = {
  ipod: () => import('../content/ipod/index.js'),
  ndsl: () => import('../content/ndsl/index.js'),
  f1: () => import('../content/f1/index.js'),
  hasselblad: () => import('../content/hasselblad/index.js'),
};
/**
 * What a page gets. It returns { dispose() } if there is anything to clean up; its elements are removed for it. When the
 * language changes the page is taken down and built again, so anything that has to survive that belongs in the device module.
 * @typedef {{
 *   id: string,
 *   stage: HTMLElement, sheet on the device's screen, one window large. Only touchable once the screen fills the window
 *   page: HTMLElement,
 *   place: (exact?: boolean) => { left: number, top: number, k: number, ky: number, w: number, h: number, safeHeight: number },
 *   hold: () => number, how far through the stretch where the screen stands still, 0 to 1 (`enter:hold`)
 *     where the screen's picture is on the sheet: its point (x, y) is at left + x * k, top + y * k pixels.
 *     safeHeight: the part of the window that phones never cover with their bars
 *   lang: 'zh' | 'en', t: (key: string) => string, for the texts in i18n/; a page's own are in its text.js
 *   settings: ReturnType<typeof import('../core/settings.js').createSettings>,
 *   bus: import('../core/bus.js').EventBus,
 *   config: typeof import('../config.js').config,
 *   device: any, what the device module's setup() returned
 *   isStill: () => boolean, the visitor wants less motion
 *   go: (id: string) => Promise<boolean>, to another device
 *   toTop: () => void, back to the device
 *   toPage: (el: Element) => void, scroll to something on the page
 * }} PageContext
 */
const NEAR = 0.93; // as TAKE_OVER in ui/screenlayer.js: the sheet may be seen from here on
const LIVE = 0.999; // and touched from here on

/**
 * @param {{
 *   stageEl: HTMLElement, pageEl: HTMLElement, bus: import('../core/bus.js').EventBus,
 *   getEntry: () => any, makeContext: () => object,
 * }} opts
 */
export function createPage({ stageEl, pageEl, bus, getEntry, makeContext }) {
  /** @type {string | null} */
  let shown = null;
  let mounted = null;
  let turn = 0;
  stageEl.inert = true;

  function clear() {
    try { mounted?.dispose?.(); } catch (err) { console.error('[page]', err); }
    mounted = null;
    stageEl.replaceChildren();
    pageEl.replaceChildren();
  }

  function paint() {
    const bg = getEntry()?.instance?.screen?.bg;
    if (bg) pageEl.style.setProperty('--bg', bg);
  }

  async function show(id) {
    const mine = ++turn;
    shown = id;
    clear();
    for (const el of [stageEl, pageEl]) el.dataset.device = id;
    paint();
    try {
      const mod = await PAGES[id]();
      if (mine !== turn) return;
      if (getEntry()?.def.id !== id) { // swiped on meanwhile: main.js asks for the right one in its next frame
        shown = null;
        return;
      }
      mounted = mod.mount({ ...makeContext(), id, stage: stageEl, page: pageEl }) || null;
      bus.emit('page:ready', { id });
    } catch (err) {
      console.error(`[page] ${id}:`, err);
    }
  }

  bus.on('enter:progress', ({ p }) => {
    stageEl.toggleAttribute('data-near', p >= NEAR);
    const live = p >= LIVE;
    if (live === stageEl.inert) stageEl.inert = !live;
  });
  bus.on('settings:change', paint);
  bus.on('lang:change', () => { if (shown) show(shown); });

  return {
    show,
    get id() { return shown; },
    /** Fetch the other pages ahead of time. */
    prefetch: () => Promise.all(Object.values(PAGES).map((load) => load().catch(() => {}))),
  };
}
