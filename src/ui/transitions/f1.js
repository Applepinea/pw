import './f1.css';

const HINTS = {
  zh: '继续向下滚动进入内容',
  en: 'Keep scrolling to view content',
};

/** @type {HTMLElement | null} */
let rootEl = null;
/** @type {HTMLElement | null} */
let gearEl = null;
/** @type {HTMLElement | null} */
let modeEl = null;
/** @type {HTMLElement | null} */
let drsEl = null;
/** @type {HTMLElement | null} */
let hintEl = null;
let currentLang = 'zh';
let currentGear = '4';
let currentMode = 'STRAT 1';
let currentDrs = false;

function renderText() {
  if (gearEl) gearEl.textContent = currentGear;
  if (modeEl) modeEl.textContent = currentMode;
  if (drsEl) {
    drsEl.textContent = currentDrs ? 'DRS ON' : 'DEPLOY';
    drsEl.className = currentDrs ? 'f1-tr-drs is-on' : 'f1-tr-drs';
  }
  if (hintEl) hintEl.textContent = HINTS[currentLang] || HINTS.en;
}

function applyProgress(t) {
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  if (hintEl) hintEl.style.opacity = String(clamped * 0.78);
}

export default {
  mount(el, { lang = 'zh', t = 0, gear = '4', mode = 'STRAT 1', drs = false } = {}) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    currentGear = String(gear || '4');
    currentMode = String(mode || 'STRAT 1');
    currentDrs = Boolean(drs);
    el.textContent = '';
    el.className = 'transition-f1';

    const frame = document.createElement('div');
    frame.className = 'f1-tr-frame';

    const leds = document.createElement('div');
    leds.className = 'f1-tr-leds';
    leds.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 15; i += 1) {
      const seg = document.createElement('span');
      if (i < 11) {
        seg.className = i < 6 ? 'f1-led is-g' : 'f1-led is-a';
      } else {
        seg.className = 'f1-led is-b';
      }
      leds.appendChild(seg);
    }

    const body = document.createElement('div');
    body.className = 'f1-tr-body';
    const box = document.createElement('div');
    box.className = 'f1-tr-gearbox';
    const label = document.createElement('span');
    label.className = 'f1-tr-label';
    label.textContent = 'GEAR';
    gearEl = document.createElement('span');
    gearEl.className = 'f1-tr-gear';
    box.append(label, gearEl);
    body.appendChild(box);

    const footer = document.createElement('div');
    footer.className = 'f1-tr-footer';
    modeEl = document.createElement('span');
    modeEl.className = 'f1-tr-mode';
    drsEl = document.createElement('span');
    footer.append(modeEl, drsEl);

    hintEl = document.createElement('p');
    hintEl.className = 'f1-tr-hint';

    frame.append(leds, body, footer, hintEl);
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

  setState({ gear, mode, drs } = {}) {
    if (gear !== undefined) currentGear = String(gear);
    if (mode !== undefined) currentMode = String(mode);
    if (typeof drs === 'boolean') currentDrs = drs;
    renderText();
  },

  unmount() {
    if (rootEl?.parentElement) {
      rootEl.parentElement.className = '';
      rootEl.parentElement.textContent = '';
    }
    rootEl = null;
    gearEl = null;
    modeEl = null;
    drsEl = null;
    hintEl = null;
  },
};
