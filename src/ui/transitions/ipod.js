import './ipod.css';

const LABELS = {
  zh: {
    title: 'iPod',
    items: ['音乐', '项目', '笔记', '关于', '设置'],
    hint: '继续向下滚动进入内容',
  },
  en: {
    title: 'iPod',
    items: ['Music', 'Projects', 'Notes', 'About', 'Settings'],
    hint: 'Keep scrolling to view content',
  },
};

/** @type {HTMLElement | null} */
let rootEl = null;
/** @type {HTMLElement | null} */
let listEl = null;
/** @type {HTMLElement | null} */
let titleEl = null;
/** @type {HTMLElement | null} */
let hintEl = null;
let currentLang = 'zh';
let selectedIndex = 0;

function renderText() {
  const dict = LABELS[currentLang] || LABELS.en;
  if (titleEl) titleEl.textContent = dict.title;
  if (hintEl) hintEl.textContent = dict.hint;
  if (!listEl) return;
  listEl.textContent = '';
  dict.items.forEach((label, idx) => {
    const li = document.createElement('li');
    li.className = idx === selectedIndex ? 'ipod-tr-item is-selected' : 'ipod-tr-item';
    const text = document.createElement('span');
    text.textContent = label;
    const arrow = document.createElement('span');
    arrow.className = 'ipod-tr-arrow';
    arrow.textContent = '›';
    li.append(text, arrow);
    listEl.appendChild(li);
  });
}

function applyProgress(t) {
  if (!rootEl) return;
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  const scale = 0.94 + 0.06 * clamped;
  rootEl.style.opacity = String(clamped);
  rootEl.style.transform = `scale(${scale.toFixed(4)})`;
}

export default {
  /**
   * @param {HTMLElement} el
   * @param {{ lang?: 'zh' | 'en', t?: number }} opts
   */
  mount(el, { lang = 'zh', t = 0 } = {}) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    el.textContent = '';
    el.className = 'transition-ipod';

    const frame = document.createElement('div');
    frame.className = 'ipod-tr-frame';

    const bar = document.createElement('div');
    bar.className = 'ipod-tr-bar';
    titleEl = document.createElement('span');
    titleEl.className = 'ipod-tr-title';
    const bat = document.createElement('span');
    bat.className = 'ipod-tr-battery';
    bat.setAttribute('aria-hidden', 'true');
    bar.append(titleEl, bat);

    listEl = document.createElement('ul');
    listEl.className = 'ipod-tr-list';

    hintEl = document.createElement('p');
    hintEl.className = 'ipod-tr-hint';

    frame.append(bar, listEl, hintEl);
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

  unmount() {
    if (rootEl?.parentElement) {
      rootEl.parentElement.className = '';
      rootEl.parentElement.textContent = '';
    }
    rootEl = null;
    listEl = null;
    titleEl = null;
    hintEl = null;
  },
};
