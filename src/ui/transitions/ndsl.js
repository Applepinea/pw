import './ndsl.css';

const LABELS = {
  zh: {
    brand: 'NINTENDO DS LITE',
    slots: ['掌机记录', '开源汉化', '像素工具', '试玩笔记'],
    hint: '继续向下滚动进入内容',
  },
  en: {
    brand: 'NINTENDO DS LITE',
    slots: ['Handhelds', 'Localization', 'Pixel Tools', 'Play Notes'],
    hint: 'Keep scrolling to view content',
  },
};

/** @type {HTMLElement | null} */
let rootEl = null;
/** @type {HTMLElement | null} */
let brandEl = null;
/** @type {HTMLElement | null} */
let badgeEl = null;
/** @type {HTMLElement | null} */
let slotTagEl = null;
/** @type {HTMLElement | null} */
let slotTitleEl = null;
/** @type {HTMLElement | null} */
let hintEl = null;
let currentLang = 'zh';
let selectedIndex = 0;
let badge = 'READY';

function renderText() {
  const dict = LABELS[currentLang] || LABELS.en;
  if (brandEl) brandEl.textContent = dict.brand;
  if (badgeEl) badgeEl.textContent = badge;
  if (slotTagEl) slotTagEl.textContent = `SLOT 0${selectedIndex + 1}`;
  if (slotTitleEl) slotTitleEl.textContent = dict.slots[selectedIndex] || dict.slots[0];
  if (hintEl) hintEl.textContent = dict.hint;
}

function applyProgress(t) {
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  if (hintEl) hintEl.style.opacity = String(clamped * 0.78);
}

export default {
  mount(el, { lang = 'zh', t = 0, selected = 0, badge: initialBadge = 'READY' } = {}) {
    badge = initialBadge;
    currentLang = lang === 'en' ? 'en' : 'zh';
    selectedIndex = Number.isInteger(selected) ? selected % 4 : 0;
    el.textContent = '';
    el.className = 'transition-ndsl';

    const frame = document.createElement('div');
    frame.className = 'ndsl-tr-frame';

    const bar = document.createElement('div');
    bar.className = 'ndsl-tr-bar';
    brandEl = document.createElement('span');
    badgeEl = document.createElement('span');
    badgeEl.className = 'ndsl-tr-badge';
    bar.append(brandEl, badgeEl);

    const card = document.createElement('div');
    card.className = 'ndsl-tr-card';
    slotTagEl = document.createElement('span');
    slotTagEl.className = 'ndsl-tr-tag';
    slotTitleEl = document.createElement('h2');
    slotTitleEl.className = 'ndsl-tr-title';
    card.append(slotTagEl, slotTitleEl);

    hintEl = document.createElement('p');
    hintEl.className = 'ndsl-tr-hint';

    frame.append(bar, card, hintEl);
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

  setState({ selected, badge: nextBadge } = {}) {
    if (Number.isInteger(selected)) selectedIndex = ((selected % 4) + 4) % 4;
    if (nextBadge) badge = nextBadge;
    renderText();
  },

  unmount() {
    if (rootEl?.parentElement) {
      rootEl.parentElement.className = '';
      rootEl.parentElement.textContent = '';
    }
    rootEl = null;
    brandEl = null;
    badgeEl = null;
    slotTagEl = null;
    slotTitleEl = null;
    hintEl = null;
  },
};
