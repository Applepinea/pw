import { owner, projects } from './projects.json';
import { fetched, repos } from './github.json';

/** The colours of the wheel's buttons and thumbwheels, as they glow on its dark display. Only for bars and lines. */
const COLORS = { orange: '#ff8000', red: '#f0474f', green: '#3fc46b', blue: '#4b8dff', purple: '#a07cf2' };

/**
 * @typedef {{
 *   id: string, name: string, line: string, text: string, color: string, icon: string, tile: 'small' | 'medium' | 'wide',
 *   no: string, place in the list, for those that are done
 *   url: string, language: string, stars: number | null, pushed: Date | null, release: { tag: string, url: string } | null,
 *   doing: boolean, progress: number | null, links: { label: string, url: string }[],
 *   stages: { name: string, done: boolean }[], images: { src: string, alt: string }[],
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
      color: COLORS[p.color] || p.color || COLORS.orange,
      icon: p.icon,
      tile: p.tile || 'medium',
      url: p.repo ? hub?.url || `https://github.com/${owner}/${p.repo}` : '',
      language: hub?.language || '',
      stars: hub?.stars ?? null,
      pushed: hub ? new Date(hub.pushed) : null,
      release: hub?.release || null,
      doing: !p.repo,
      progress: Number.isFinite(p.progress) ? Math.min(100, Math.max(0, p.progress)) : null,
      links: (p.links || []).map((l) => ({ label: say(l.label), url: l.url })),
      stages: (p.stages || []).map((s) => ({ name: say(s.name), done: Boolean(s.done) })),
      images: (p.images || []).map((i) => ({ src: i.src, alt: say(i.alt) })),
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
