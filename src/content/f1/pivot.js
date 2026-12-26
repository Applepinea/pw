import { dayIn, esc, fetchedOn } from './data.js';
import { digits } from './motion.js';

/**
 * All projects as on a Formula 1 timing tower: number, colour, name, and the figures to the right, a thin line between
 * the rows. Two sections side by side as in a Pivot: the finger pulls from one to the other, and the headers move along,
 * the current one always at the left edge. Rows come in when they are scrolled into view and leave when they go again.
 * @param {{ projects: import('./data.js').Project[], text: any, lang: 'zh' | 'en', isStill: () => boolean,
 *   onOpen: (id: string, el: HTMLElement) => void }} opts
 */
export function createPivot({ projects, text, lang, isStill, onOpen }) {
  const el = document.createElement('section');
  el.className = 'f1-list';
  const sections = [['projects', projects.filter((p) => !p.doing)], ['doing', projects.filter((p) => p.doing)]];
  const row = (p) => `<li><button type="button" class="f1-row" data-id="${esc(p.id)}" style="--tile:${p.color}">
    <i class="f1-plane"></i><span class="f1-no">${p.doing ? '<i class="f1-dot"></i>' : digits(p.no)}</span><i class="f1-mark"></i>
    <span class="f1-what"><strong class="f1-title">${esc(p.name)}</strong><em>${esc(p.line || (p.text ? text.doing : text.empty))}</em></span>
    <span class="f1-cell-1">${esc(p.language)}</span><span class="f1-cell-2">${p.release ? digits(esc(p.release.tag)) : p.doing ? '' : '–'}</span>
    <span class="f1-cell-3">${p.pushed ? digits(dayIn(lang, p.pushed, true)) : p.progress === null ? '' : digits(`${p.progress}%`)}</span></button></li>`;
  const columns = `<li class="f1-columns" aria-hidden="true"><span class="f1-cell-1">${text.language}</span><span class="f1-cell-2">${text.version}</span><span class="f1-cell-3">${text.updated}</span></li>`;
  const source = `<li class="f1-source">${text.source.replace('{date}', dayIn(lang, fetchedOn))}</li>`;
  // The first header stands once more behind the second, as the row of headers goes round.
  el.innerHTML = `<div class="f1-heads"><div class="f1-strip" role="tablist">
      ${sections.map(([key], i) => `<button type="button" role="tab" id="f1-tab-${i}" aria-controls="f1-pane-${i}" data-i="${i}">${text[key]}</button>`).join('')}
      <button type="button" data-i="0" tabindex="-1" aria-hidden="true">${text[sections[0][0]]}</button></div></div>
    <div class="f1-panes">${sections.map(([, list], i) => `<div class="f1-pane" role="tabpanel" id="f1-pane-${i}" aria-labelledby="f1-tab-${i}"><ul>${i ? '' : columns}${list.map(row).join('')}${i ? '' : source}</ul></div>`).join('')}</div>`;

  const strip = /** @type {HTMLElement} */ (el.querySelector('.f1-strip'));
  const panes = /** @type {HTMLElement} */ (el.querySelector('.f1-panes'));
  const heads = [...strip.querySelectorAll('button')];
  let current = -1;
  let [step, width] = [0, 1]; // from the first header to the second, and of one section

  function mark(i) {
    if (i === current) return;
    current = i;
    heads.forEach((h, k) => {
      h.classList.toggle('is-current', k === i);
      h.classList.toggle('is-double', k === (i ? 0 : 2));
      if (k < 2) {
        h.setAttribute('aria-selected', String(k === i));
        h.tabIndex = k === i ? 0 : -1;
      }
    });
  }

  function follow() {
    const share = Math.min(1, Math.max(0, panes.scrollLeft / width));
    strip.style.transform = `translateX(${-share * step}px)`;
    mark(share > 0.5 ? 1 : 0);
  }

  function measure() {
    width = panes.clientWidth || 1;
    step = heads[1].offsetLeft - heads[0].offsetLeft;
    follow();
  }

  /** @param {number} i @param {boolean} [now] */
  const select = (i, now) => panes.scrollTo({ left: i * width, behavior: now || isStill() ? 'instant' : 'smooth' });

  panes.addEventListener('scroll', follow, { passive: true });
  strip.addEventListener('click', (e) => {
    const i = e.target.closest('button')?.dataset.i;
    if (i) select(Number(i));
  });
  strip.addEventListener('keydown', (e) => {
    const i = { ArrowLeft: 0, ArrowRight: 1, Home: 0, End: 1 }[e.key];
    if (i === undefined) return;
    e.preventDefault();
    select(i);
    heads[i].focus({ preventScroll: true });
  });
  panes.addEventListener('click', (e) => {
    const b = e.target.closest('.f1-row');
    if (b) onOpen(b.dataset.id, b);
  });
  mark(0);

  // In a list longer than the window, rows above it stay as they are: only the lower edge brings them in and takes them out.
  let kept = false;
  const seen = new IntersectionObserver((entries) => {
    if (kept) return;
    for (const { target, isIntersecting, boundingClientRect: box, rootBounds } of entries) {
      const above = box.top < 0 && box.left < (rootBounds?.right ?? window.innerWidth) && box.right > 0;
      target.classList.toggle('is-in', isIntersecting || above);
    }
  }, { threshold: 0.4, rootMargin: '0px 0px -6% 0px' });
  for (const part of [el.querySelector('.f1-heads'), ...el.querySelectorAll('li')]) seen.observe(part);

  return {
    el, measure, select,
    /** What steps back when a project opens: the headers and the lines of the current section */
    get parts() { return [el.querySelector('.f1-heads'), ...panes.children[current].querySelectorAll('.f1-row, .f1-columns, .f1-source')]; },
    /** While a project covers the list, everything in it stays as it is. */
    keep(on) { kept = on; },
    dispose: () => seen.disconnect(),
  };
}
