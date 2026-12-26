/**
 * What visitors can choose, kept in localStorage. The iPod's menu is where it is changed.
 *   palette '1' | '2' (the DS and its page),  lang 'zh' | 'en',  theme 'light' (at first) | 'dark' | 'system',  backlight true | false (the iPod's screen),  muted true | false
 * Every change goes out as `settings:change` { key, value }; lang, theme and sound also as their own events (PLAN 5.3).
 */
const STORE = { theme: 'pw.theme', backlight: 'pw.backlight', muted: 'pw.muted', palette: 'pw.palette' }; // the language is kept by i18n

function read(key) {
  try { return window.localStorage.getItem(STORE[key]); } catch { return null; }
}

/** @param {{ bus: import('./bus.js').EventBus, i18n: import('../i18n/index.js').I18n }} opts */
export function createSettings({ bus, i18n }) {
  const theme = read('theme');
  const values = {
    theme: theme === 'dark' || theme === 'system' ? theme : 'light',
    backlight: read('backlight') !== 'false',
    muted: read('muted') === 'true',
    palette: read('palette') === '2' ? '2' : '1',
  };

  return {
    /** @param {'lang' | 'theme' | 'backlight' | 'muted' | 'palette'} key */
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
