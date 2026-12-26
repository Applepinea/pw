/**
 * Shows the way without a menu: four dots for the devices, arrows at the sides, and a line running down. Arrows and
 * line leave for good once the visitor has done what they stand for; the dots stay. The first time, the next device
 * also peeks in from the side (carousel.nudge).
 */
const STORE = 'pw.guide'; // letters of what the visitor has already done: s = sideways, d = down
const NUDGE_AFTER = 1400; // ms of quiet

const chevron = (d) => `<svg viewBox="0 0 12 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * @param {{
 *   el: HTMLElement, bus: import('../core/bus.js').EventBus, i18n: import('../i18n/index.js').I18n,
 *   order: string[], first: string,
 *   onSelect: (id: string) => void, onStep: (dir: number) => void, onEnter: () => void,
 *   canNudge: () => boolean, onNudge: () => void,
 * }} opts
 */
export function createGuide({ el, bus, i18n, order, first, onSelect, onStep, onEnter, canNudge, onNudge }) {
  let known = '';
  try { known = window.localStorage.getItem(STORE) || ''; } catch { /* private browsing */ }

  const button = (className, act, html = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.innerHTML = html;
    b.addEventListener('click', act);
    return b;
  };
  const prev = button('guide-side is-prev', () => onStep(-1), chevron('M10 2 2 12l8 10'));
  const next = button('guide-side is-next', () => onStep(1), chevron('M2 2l8 10-8 10'));
  const down = button('guide-down', onEnter, '<i></i>');
  const dots = document.createElement('div');
  dots.className = 'guide-dots';
  const dotOf = new Map(order.map((id) => {
    const b = button('guide-dot', () => onSelect(id));
    b.dataset.device = id;
    dots.append(b);
    return [id, b];
  }));
  el.append(prev, next, down, dots);

  function mark(active) {
    for (const [id, b] of dotOf) {
      if (id === active) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
  }

  function label() {
    el.setAttribute('aria-label', i18n.t('nav.label'));
    prev.setAttribute('aria-label', i18n.t('nav.prev'));
    next.setAttribute('aria-label', i18n.t('nav.next'));
    down.setAttribute('aria-label', i18n.t('nav.enter'));
    for (const [id, b] of dotOf) {
      b.setAttribute('aria-label', i18n.t(`nav.${id}`));
      b.title = i18n.t(`nav.${id}`);
    }
  }

  const show = () => { el.dataset.known = known; };
  function learn(what) {
    if (known.includes(what)) return;
    known += what;
    try { window.localStorage.setItem(STORE, known); } catch { /* shown again next time */ }
    show();
  }

  mark(first);
  label();
  show();
  bus.on('device:change', ({ from, to }) => {
    mark(to);
    if (from) learn('s');
  });
  bus.on('lang:change', label);
  bus.on('enter:done', () => learn('d'));
  bus.on('enter:progress', ({ p }) => {
    const away = p > 0.02;
    if (away !== el.classList.contains('is-away')) {
      el.classList.toggle('is-away', away);
      el.inert = away;
    }
  });

  // The peek: once, if nothing has been touched yet.
  if (known.includes('s')) return;
  let quietSince = 0;
  const watch = window.setInterval(() => {
    if (!canNudge()) {
      quietSince = 0;
      return;
    }
    quietSince ||= performance.now();
    if (performance.now() - quietSince < NUDGE_AFTER) return;
    stop();
    onNudge();
  }, 200);
  function stop() {
    window.clearInterval(watch);
    for (const type of ['pointerdown', 'wheel', 'keydown', 'scroll']) window.removeEventListener(type, stop);
  }
  for (const type of ['pointerdown', 'wheel', 'keydown', 'scroll']) window.addEventListener(type, stop, { passive: true });
}
