import { owner, projects } from './projects.json';
import { fetched, repos } from './github.json';

/** The colours of the tiles: the hues of the wheel's buttons, lively, but short of glowing. */
const COLORS = { orange: '#eb8e28', red: '#d44e4b', green: '#179060', blue: '#337ed3', purple: '#8a64ce' };

/** A tile's colour, and white or black for what is on it, whichever can be read better. @param {string} hex */
function paint(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
  return `--tile:${hex};--on:${0.2126 * r + 0.7152 * g + 0.0722 * b > 0.27 ? '12 15 20' : '255 255 255'}`;
}

/**
 * @typedef {{
 *   id: string, name: string, line: string, text: string, paint: string, icon: string, tile: 'small' | 'medium' | 'wide',
 *   no: string, place in the list, for those that are done
 *   url: string, language: string, stars: number | null, pushed: Date | null, release: { tag: string, url: string } | null,
 *   doing: boolean, progress: number | null, in percent, note: string, or in words, links: { label: string, url: string }[],
 *   stages: { name: string, done: boolean }[], images: { src: string, alt: string, width: number, height: number }[],
 * }} Project doing: still being worked on, without a repository. Whatever is missing is not shown.
 */

/** @param {'zh' | 'en'} lang @returns {Project[]} most recently updated first, then those in progress */
export function projectsIn(lang) {
  const say = (v) => (v && typeof v === 'object' ? v[lang] ?? v.en ?? v.zh : v) || '';
  return projects.map((p) => {
    const hub = repos[p.repo];
    return {
      id: p.repo || p.id,
      name: say(p.name) || p.repo || p.id,
      line: say(p.line),
      text: say(p.text),
      paint: paint(COLORS[p.color] || p.color || COLORS.orange),
      icon: p.icon,
      tile: p.tile || 'medium',
      url: p.repo ? hub?.url || `https://github.com/${owner}/${p.repo}` : '',
      language: hub?.language || '',
      stars: hub?.stars ?? null,
      pushed: hub ? new Date(hub.pushed) : null,
      release: hub?.release || null,
      doing: !p.repo,
      progress: Number.isFinite(p.progress) ? Math.min(100, Math.max(0, p.progress)) : null,
      note: Number.isFinite(p.progress) ? '' : say(p.progress),
      links: (p.links || []).map((l) => ({ label: say(l.label), url: l.url })),
      stages: (p.stages || []).map((s) => ({ name: say(s.name), done: Boolean(s.done) })),
      images: (p.images || []).map((i) => ({ ...i, alt: say(i.alt) })),
    };
  }).sort((a, b) => a.doing - b.doing || (b.pushed ?? 0) - (a.pushed ?? 0)) // keeps the written order otherwise
    .map((p, i) => ({ ...p, no: p.doing ? '' : String(i + 1).padStart(2, '0') }));
}

/** When the numbers were fetched (tools/content/projects.mjs) */
export const fetchedOn = new Date(fetched);

/** For texts put into HTML */
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** 2026.12.24 in Chinese, 24 Dec 2026 in English. @param {Date} date @param {boolean} [short] without the year */
export function dayIn(lang, date, short) {
  if (lang === 'en') return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: short ? undefined : 'numeric' }).format(date);
  const day = [date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0'));
  return [...(short ? [] : [date.getFullYear()]), ...day].join('.');
}
