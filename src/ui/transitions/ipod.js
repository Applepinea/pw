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
let isPlaying = false;

function renderText() {
  const dict = LABELS[currentLang] || LABELS.en;
  if (titleEl) titleEl.textContent = isPlaying ? `▶ ${dict.title}` : dict.title;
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
  // Pure opacity handoff with matching layout proportions avoids double-image ghosting
  if (hintEl) {
    hintEl.style.opacity = String(clamped * 0.72);
  }
}

export default {
  /**
   * @param {HTMLElement} el
   * @param {{ lang?: 'zh' | 'en', t?: number, selected?: number, playing?: boolean }} opts
   */
  mount(el, { lang = 'zh', t = 0, selected = 0, playing = false } = {}) {
    currentLang = lang === 'en' ? 'en' : 'zh';
    selectedIndex = Number.isInteger(selected) ? selected : 0;
    isPlaying = Boolean(playing);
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

  /**
   * Sync selected item and play glyph from devices/ipod.js.
   * @param {{ selected?: number, playing?: boolean }} state
   */
  setState({ selected, playing } = {}) {
    if (Number.isInteger(selected)) selectedIndex = selected;
    if (typeof playing === 'boolean') isPlaying = playing;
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
