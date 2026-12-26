import { dayIn, esc } from './data.js';
import { icon } from './icons.js';

const link = (url, label) => `<a class="f1-button" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const fact = (name, value) => (value === '' || value === null || value === undefined ? '' : `<div><dt>${name}</dt><dd>${value}</dd></div>`);

/** A flat bar, for projects that say how far they are */
const bar = (percent) => `<div class="f1-bar" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div>`;

/**
 * A project's page. Shows what the data has and leaves out the rest.
 * @param {import('./data.js').Project} p
 */
export function createProject(p, { text, lang, onBack }) {
  const el = document.createElement('article');
  el.className = 'f1-project';
  el.dataset.id = p.id;
  el.style.setProperty('--tile', p.color);
  const facts = p.doing
    ? fact(text.status, text.doing) + fact(text.progress, p.progress === null ? '' : `${p.progress}%`)
    : fact(text.language, esc(p.language)) + fact(text.stars, p.stars)
      + fact(text.updated, p.pushed && dayIn(lang, p.pushed)) + fact(text.release, p.release && esc(p.release.tag));
  const links = [
    p.url && link(p.url, text.repo),
    p.release && link(p.release.url, text.releasePage),
    ...p.links.map((l) => link(l.url, l.label)),
  ].filter(Boolean).join('');
  const bare = p.doing && !p.text && !p.stages.length && !p.images.length;
  el.innerHTML = `<button type="button" class="f1-round f1-back" aria-label="${text.back}">${icon('back')}</button>
    <h1 tabindex="-1">${esc(p.name)}</h1>
    <div class="f1-sheet">
      <span class="f1-square"><i class="f1-plane"></i>${icon(p.icon)}</span>
      <dl>${facts}</dl>
      <div class="f1-words">${p.text ? `<p>${esc(p.text)}</p>` : ''}${bare ? `<p class="f1-empty">${text.empty}</p>` : ''}
        ${p.progress === null ? '' : bar(p.progress)}${links ? `<div class="f1-links">${links}</div>` : ''}</div>
    </div>
    ${p.stages.length ? `<ol class="f1-stages">${p.stages.map((s) => `<li${s.done ? ' class="is-done"' : ''}>${esc(s.name)}</li>`).join('')}</ol>` : ''}
    ${p.images.length ? `<div class="f1-images">${p.images.map((i) => `<img src="${esc(i.src)}" alt="${esc(i.alt)}" loading="lazy" decoding="async" />`).join('')}</div>` : ''}`;
  el.querySelector('.f1-back').addEventListener('click', onBack);
  return {
    el,
    title: /** @type {HTMLElement} */ (el.querySelector('h1')),
    square: /** @type {HTMLElement} */ (el.querySelector('.f1-square')),
    /** What swings in and out, in order; the square does not, it comes from the tile */
    parts: /** @type {HTMLElement[]} */ ([...el.querySelectorAll(':scope > :not(.f1-sheet), dl, .f1-words')]),
  };
}
