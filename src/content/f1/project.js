import './project.css';
import { dayIn, esc } from './data.js';
import { icon } from './icons.js';
import { digits } from './motion.js';

const link = (url, label) => `<a class="f1-link f1-block" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}${icon('out')}</a>`;
const fact = (name, value) => (value === '' || value === null || value === undefined ? '' : `<div class="f1-block"><dt>${name}</dt><dd>${digits(String(value))}</dd></div>`);

/** A thin bar, for projects that say how far they are */
const bar = (percent) => `<div class="f1-bar" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div>`;

/**
 * A project's page. Shows what the data has and leaves out the rest.
 * @param {import('./data.js').Project} p
 */
export function createProject(p, { text, lang, onBack }) {
  const el = document.createElement('article');
  el.className = 'f1-project';
  el.dataset.id = p.id;
  el.style.cssText = p.paint;
  const facts = p.doing
    ? fact(text.status, text.doing) + (p.note ? `<div class="f1-block f1-note"><dt>${text.progress}</dt><dd>${esc(p.note)}</dd></div>` : fact(text.progress, p.progress === null ? '' : `${p.progress}%`))
    : fact(text.language, esc(p.language)) + fact(text.stars, p.stars)
      + fact(text.updated, p.pushed && dayIn(lang, p.pushed)) + fact(text.release, p.release && esc(p.release.tag));
  const links = [
    p.url && link(p.url, text.repo),
    p.release && link(p.release.url, text.releasePage),
    ...p.links.map((l) => link(l.url, l.label)),
  ].filter(Boolean).join('');
  const bare = p.doing && !p.text && !p.stages.length && !p.images.length;
  el.innerHTML = `<i class="f1-grid"></i><header class="f1-head"><i class="f1-plane"></i>
      <button type="button" class="f1-back">${icon('back')}${text.back}</button>
      <div class="f1-name"><i class="f1-mark"></i><h1 class="f1-title" tabindex="-1">${esc(p.name)}</h1></div>
      ${p.line ? `<p class="f1-line-of">${esc(p.line)}</p>` : ''}${icon(p.icon)}${p.no && `<span class="f1-ghost" aria-hidden="true">${p.no}</span>`}</header>
    <div class="f1-blocks"><dl>${facts}</dl>
      <div class="f1-words f1-block">${p.text ? `<p>${esc(p.text)}</p>` : ''}${bare ? `<p class="f1-empty">${text.empty}</p>` : ''}${p.progress === null ? '' : bar(p.progress)}</div>
      ${links}
      ${p.stages.length ? `<ol class="f1-stages f1-block">${p.stages.map((s) => `<li${s.done ? ' class="is-done"' : ''}>${esc(s.name)}</li>`).join('')}</ol>` : ''}
      ${p.images.map((i) => `<figure class="f1-shot f1-block" style="--ratio:${i.width / i.height}"><img src="${esc(i.src)}" width="${i.width}" height="${i.height}" alt="${esc(i.alt)}" decoding="async" /><figcaption>${esc(i.alt)}</figcaption></figure>`).join('')}</div>`;
  el.querySelector('.f1-back').addEventListener('click', onBack);
  /** The header and the text end on a seam. The grid's measures are in the element's style (index.js). */
  function measure() {
    const [cell, top] = ['--cell', '--top'].map((k) => parseFloat(el.style.getPropertyValue(k)));
    const head = /** @type {HTMLElement} */ (el.querySelector('.f1-head'));
    head.style.height = '';
    head.style.height = `${top + Math.ceil((head.offsetHeight - top) / cell) * cell}px`;
    for (const block of /** @type {NodeListOf<HTMLElement>} */ (el.querySelectorAll('.f1-words, .f1-stages, .f1-shot'))) {
      Object.assign(block.style, { alignSelf: 'start', gridRowEnd: '' });
      const rows = Math.ceil(block.offsetHeight / cell);
      Object.assign(block.style, { alignSelf: '', gridRowEnd: `span ${rows}` });
    }
  }

  return {
    el,
    title: /** @type {HTMLElement} */ (el.querySelector('h1')),
    /** What comes and goes by itself, in order. The panel, the bar and the name do not: they come from the tile. */
    parts: /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.f1-back, .f1-line-of, .f1-head > .f1-icon, .f1-ghost')]),
    blocks: /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.f1-block')]),
    ground: /** @type {HTMLElement} */ (el.querySelector('.f1-grid')),
    measure,
    /** Digits that roll into place */
    counters: /** @type {HTMLElement[]} */ ([...el.querySelectorAll('.f1-d i')]),
  };
}
