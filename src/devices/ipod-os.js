import TEXT from './ipod-text.js';

/**
 * What the iPod is doing: which list is open, which row is selected, which game is running. The device and its page
 * are two ways to operate the same thing, so this lives here and survives a change of language.
 * Games and the texts under About come from content/ipod/games/ once they are opened.
 */
const MAIN = ['lang', 'theme', 'backlight', 'muted', 'extras', 'about'];
const LISTS = {
  main: MAIN,
  lang: ['zh', 'en'],
  theme: ['system', 'light', 'dark'],
  extras: ['brick', 'twenty', 'blocks'],
  about: ['site', 'credits'],
};

const load = () => import('../content/ipod/games/index.js');

/** Best scores, by game. */
export function readBest() {
  try { return JSON.parse(window.localStorage.getItem('pw.best')) || {}; } catch { return {}; }
}

/**
 * @param {{
 *   settings: ReturnType<typeof import('../core/settings.js').createSettings>,
 *   bus: import('../core/bus.js').EventBus,
 *   changed: () => void, the picture is out of date
 * }} opts
 */
export function createOs({ settings, bus, changed }) {
  let list = 'main';
  let at = 0;
  let playing = false;
  /** @type {any} The open game or text (content/ipod/games/index.js) */
  let app = null;
  let request = 0;

  const say = (key) => TEXT[settings.get('lang')][key];

  function row(id) {
    const label = say(id);
    if (list === 'extras') return { id, label, value: String(readBest()[id] || ''), more: true };
    if (list === 'about') return { id, label, more: true };
    if (list !== 'main') return { id, label, checked: settings.get(list) === id };
    if (id === 'extras' || id === 'about') return { id, label, more: true };
    const value = settings.get(id);
    // `muted` is stored, "sound on" is shown
    return { id, label, value: say(typeof value === 'boolean' ? (value === (id !== 'muted') ? 'on' : 'off') : value) };
  }

  /** @returns {boolean} whether there was a row to go to */
  function select(i) {
    if (app || i === at || !LISTS[list][i]) return false;
    at = i;
    changed();
    return true;
  }

  function show(next, i) {
    list = next;
    at = i;
    changed();
    if (list === 'extras' || list === 'about') load().catch(() => {}); // ahead of time, so that they open at once
  }

  async function open(id) {
    const mine = ++request;
    try {
      const { openApp } = await load();
      if (mine !== request) return;
      app = openApp(id, { bus, changed, lang: () => settings.get('lang'), title: () => say(id) });
      changed();
    } catch (err) {
      console.warn('[ipod]', err); // offline: the menu just stays
    }
  }

  /** Do what row i stands for. */
  function choose(i = at) {
    if (app) return;
    select(i);
    const id = LISTS[list][at];
    if (list === 'extras' || list === 'about') open(id);
    else if (list !== 'main') settings.set(list, id);
    else if (id === 'backlight' || id === 'muted') settings.set(id, !settings.get(id));
    else show(id, Math.max(0, LISTS[id].indexOf(settings.get(id))));
  }

  function back() {
    request += 1;
    if (app) {
      app.close();
      app = null;
      changed();
    } else if (list !== 'main') show('main', MAIN.indexOf(list));
  }

  return {
    select, choose, back,
    /** One click of the wheel. The lists end at their ends, as on the real one. */
    turn(dir) { return app ? app.turn(dir) : select(at + dir); },
    /** The wheel between the clicks, for games. @param {number} rad Clockwise */
    spin(rad) { app?.spin?.(rad); },
    /** @param {'menu' | 'select' | 'prev' | 'next' | 'play'} name @param {boolean} down */
    press(name, down) {
      if (name === 'menu') {
        if (down) back();
      } else if (app) app.press(name, down);
      else if (!down) return;
      else if (name === 'select') choose();
      else if (name === 'play') {
        playing = !playing;
        changed();
      } else select(at + (name === 'next' ? 1 : -1));
    },
    get app() { return app; },
    get list() { return list; },
    get at() { return at; },
    /** Play or pause, in the title bar */
    get playing() { return playing; },
    get title() { return list === 'main' ? 'iPod' : say(list); },
    /** @returns {{ id: string, label: string, value?: string, more?: boolean, checked?: boolean }[]} */
    get rows() { return LISTS[list].map(row); },
  };
}
