import zh from './zh.js';
import en from './en.js';

const STORAGE_KEY = 'pw.lang';
const DICTS = { zh, en };
const HTML_LANG = { zh: 'zh-CN', en: 'en' };

/**
 * Resolve a flat or dot-path key from a dictionary object.
 * @param {Record<string, any> | undefined} dict
 * @param {string} key
 * @returns {string | undefined}
 */
function lookup(dict, key) {
  if (!dict || typeof key !== 'string') return undefined;
  if (Object.prototype.hasOwnProperty.call(dict, key) && typeof dict[key] === 'string') {
    return dict[key];
  }
  const parts = key.split('.');
  let cur = dict;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object' || !(part in cur)) return undefined;
    cur = cur[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

/**
 * Read persisted language preference safely.
 * @returns {'zh' | 'en' | null}
 */
function readStoredLang() {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'zh' || val === 'en' ? val : null;
  } catch {
    return null;
  }
}

/**
 * Detect default language from storage or navigator.
 * @returns {'zh' | 'en'}
 */
function detectLang() {
  const stored = readStoredLang();
  if (stored) return stored;
  const nav = typeof navigator !== 'undefined' ? (navigator.language || '') : '';
  return nav.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

/**
 * @typedef {{
 *   t: (key: string, vars?: Record<string, string | number>) => string,
 *   setLang: (lang: 'zh' | 'en') => void,
 *   getLang: () => 'zh' | 'en',
 *   toggleLang: () => void,
 * }} I18n
 */

/**
 * Create the i18n helper bound to the global event bus.
 * @param {{ bus?: { emit: (type: string, detail?: any) => void } }} options
 * @returns {I18n}
 */
export function createI18n({ bus } = {}) {
  /** @type {'zh' | 'en'} */
  let current = detectLang();

  function applyDocumentLang(lang) {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = HTML_LANG[lang] || 'en';
    }
  }

  applyDocumentLang(current);

  function t(key, vars) {
    const raw = lookup(DICTS[current], key);
    if (raw === undefined) return key;
    if (!vars) return raw;
    return raw.replace(/\{(\w+)\}/g, (_, name) =>
      Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : `{${name}}`
    );
  }

  function setLang(lang) {
    if (lang !== 'zh' && lang !== 'en') return;
    current = lang;
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures in private browsing or restricted contexts.
    }
    applyDocumentLang(lang);
    bus?.emit('lang:change', { lang });
  }

  function getLang() {
    return current;
  }

  function toggleLang() {
    setLang(current === 'zh' ? 'en' : 'zh');
  }

  return { t, setLang, getLang, toggleLang };
}
