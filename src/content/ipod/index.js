import './style.css';
import TEXT from './text.js';
import { creditsHtml } from './credits.js';

const CHOICES = { lang: ['zh', 'en'], theme: ['system', 'light', 'dark'], backlight: [true, false], muted: [false, true] };

/** @param {import('../../ui/page.js').PageContext} ctx */
export function mount({ page, lang, settings, config }) {
  const text = TEXT[lang];
  const wrap = document.createElement('div');
  wrap.className = 'ipod-list';
  page.append(wrap);

  function render() {
    const say = (v) => (typeof v === 'boolean' ? (v ? text.on : text.off) : text[v]);
    const row = (key, name, shown) => `<button type="button" data-key="${key}"><span>${text[name]}</span><span>${say(shown)}</span></button>`;
    wrap.innerHTML = row('lang', 'lang', settings.get('lang')) + row('theme', 'theme', settings.get('theme'))
      + row('backlight', 'backlight', settings.get('backlight')) + row('muted', 'sound', !settings.get('muted'))
      + `<h2>${text.about}</h2><ul>${creditsHtml(config, text)}</ul>`;
  }

  wrap.addEventListener('click', (e) => {
    const key = e.target.closest('button')?.dataset.key;
    if (!key) return;
    const list = CHOICES[key];
    settings.set(key, list[(list.indexOf(settings.get(key)) + 1) % list.length]);
    if (key !== 'lang') render();
  });
  render();
}
