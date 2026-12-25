import './hasselblad.css';

const HINTS = {
  zh: '继续向下滚动进入影像',
  en: 'Keep scrolling to enter gallery',
};

/** @type {HTMLElement | null} */
let rootEl = null;
/** @type {HTMLElement | null} */
let focusEl = null;
/** @type {HTMLElement | null} */
let expEl = null;
/** @type {HTMLElement | null} */
let hintEl = null;
let currentLang = 'zh';
let currentFocus = '1.2m';
let currentExp = '1/250  f/5.6';

function renderText() {
  if (focusEl) focusEl.textContent = currentFocus;
  if (expEl) expEl.textContent = currentExp;
  if (hintEl) hintEl.textContent = HINTS[currentLang] || HINTS.en;
}

function applyProgress(t) {
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  if (hintEl) hintEl.style.opacity = String(clamped * 0.72);
}

export default {
  mount(el, { lang = 'zh', t = 0, focus = '1.2m', exposure = '1/250  f/5.6' } = {}) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    currentFocus = String(focus || '1.2m');
    currentExp = String(exposure || '1/250  f/5.6');
    el.textContent = '';
    el.className = 'transition-hasselblad';

    const frame = document.createElement('div');
    frame.className = 'hb-tr-frame';

    const top = document.createElement('div');
    top.className = 'hb-tr-top';
    const meta = document.createElement('span');
    meta.textContent = '6×6  80mm';
    focusEl = document.createElement('span');
    top.append(meta, focusEl);

    const grid = document.createElement('div');
    grid.className = 'hb-tr-grid';
    grid.setAttribute('aria-hidden', 'true');
    const ring = document.createElement('div');
    ring.className = 'hb-tr-ring';
    const split = document.createElement('div');
    split.className = 'hb-tr-split';
    ring.appendChild(split);
    grid.appendChild(ring);

    const bottom = document.createElement('div');
    bottom.className = 'hb-tr-bottom';
    expEl = document.createElement('span');
    hintEl = document.createElement('p');
    hintEl.className = 'hb-tr-hint';
    bottom.append(expEl, hintEl);

    frame.append(grid, top, bottom);
    el.appendChild(frame);
    rootEl = frame;

    renderText();
    applyProgress(t);
  },

  setProgress(t) {
    applyProgress(t);
  },

  setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    renderText();
  },

  setState({ focus, exposure } = {}) {
    if (focus !== undefined) currentFocus = String(focus);
    if (exposure !== undefined) currentExp = String(exposure);
    renderText();
  },

  unmount() {
    if (rootEl?.parentElement) {
      rootEl.parentElement.className = '';
      rootEl.parentElement.textContent = '';
    }
    rootEl = null;
    focusEl = null;
    expEl = null;
    hintEl = null;
  },
};
