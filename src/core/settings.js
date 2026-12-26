/**
 * What visitors can choose, kept in localStorage. The iPod's menu is where it is changed.
 *   lang 'zh' | 'en',  theme 'system' | 'light' | 'dark',  backlight true | false (the iPod's screen),  muted true | false
 * Every change goes out as `settings:change` { key, value }; lang, theme and sound also as their own events (PLAN 5.3).
 */
const STORE = { theme: 'pw.theme', backlight: 'pw.backlight', muted: 'pw.muted' }; // the language is kept by i18n

function read(key) {
  try { return window.localStorage.getItem(STORE[key]); } catch { return null; }
}

/** @param {{ bus: import('./bus.js').EventBus, i18n: import('../i18n/index.js').I18n }} opts */
export function createSettings({ bus, i18n }) {
  const theme = read('theme');
  const values = {
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    backlight: read('backlight') !== 'false',
    muted: read('muted') === 'true',
  };

  return {
    /** @param {'lang' | 'theme' | 'backlight' | 'muted'} key */
    get: (key) => (key === 'lang' ? i18n.getLang() : values[key]),
    set(key, value) {
      if (key === 'lang') {
        if (value !== i18n.getLang()) i18n.setLang(value);
      } else {
        values[key] = value;
        try { window.localStorage.setItem(STORE[key], String(value)); } catch { /* private browsing */ }
        if (key === 'muted') bus.emit('sound:change', { muted: value });
      }
      bus.emit('settings:change', { key, value });
    },
  };
}
