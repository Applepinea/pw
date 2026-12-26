import './style.css';
import data from './photos.json';
import TEXT from './text.js';
import { createCursor } from './cursor.js';
import { createGlass } from './glass.js';
import { createLead } from './lead.js';
import { rowsHtml, watch } from './list.js';
import { escape, readPhotos } from './picture.js';
import { createViewer } from './viewer.js';

/** A line of large type that rises from behind an edge. */
const type = (tag, words, count) => `<${tag} class="hb-type" data-cursor="type"><span><span>${escape(words)}${count ? `<sup>${count}</sup>` : ''}</span></span></${tag}>`;

/**
 * The Hasselblad's page: photographs. The first one is the photo on the ground glass, chosen with the crank; it comes
 * out of the camera into the page (lead.js). The others follow in their order, by series if there are any.
 * @param {import('../../ui/page.js').PageContext} ctx
 */
export function mount(ctx) {
  const { page, lang, device, bus } = ctx;
  const text = TEXT[lang];
  const { photos, series } = readPhotos(data, lang, text);
  const root = document.createElement('div');
  root.className = 'hb';
  page.append(root);

  const glass = createGlass(device);
  const cursor = createCursor({ root, text });
  const viewer = createViewer({ root, photos, text, isStill: ctx.isStill, cursor });
  let lead = null;
  let unwatch = null;

  function group(list, title) {
    return `<section>${title ? type('h2', title.title, title.count) : ''}${rowsHtml(list, text)}</section>`;
  }

  function build() {
    lead?.dispose();
    unwatch?.();
    const first = photos[(device.shots ?? 0) % photos.length];
    const rest = photos.filter((p) => p !== first);
    const loose = rest.filter((p) => p.series === undefined);
    lead = createLead({ ctx, photo: first, text, glass });
    root.innerHTML = `<div class="hb-opening"></div>
      <header class="hb-head">${type('h1', text.title, photos.length)}${series.length > 1 ? `<ul>${series.map((s, i) => `<li><button type="button" data-series="${i}"><span>${escape(s.title)}</span> <i>${s.count}</i></button></li>`).join('')}</ul>` : ''}</header>
      <div class="hb-photos">${loose.length ? group(loose) : ''}${series.map((s, i) => group(rest.filter((p) => p.series === i), s)).join('')}
        ${rest.length ? `<p class="hb-count" aria-hidden="true"><span><i>${photos.map((p) => `<b>${p.number}</b>`).join('')}</i></span> / ${photos.at(-1).number}</p>` : ''}</div>
      <footer class="hb-end"><button type="button" class="hb-back" data-cursor="type"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V4M5 11l7-7 7 7"/></svg><span>${text.back}</span></button></footer>`;
    root.prepend(lead.el);
    lead.ready();
    unwatch = watch(root, photos.length, first.index);
  }
  build();

  root.addEventListener('click', (e) => {
    const shot = e.target.closest('.hb-shot');
    if (shot) viewer.open(Number(shot.dataset.photo), shot);
    else if (e.target.closest('.hb-back')) ctx.toTop();
    else {
      const to = e.target.closest('[data-series]');
      if (to) ctx.toPage(root.querySelectorAll('.hb-photos h2')[to.dataset.series]);
    }
  });

  // The next frame on the film is the next photo.
  let later = 0;
  const off = bus.on('control:step', (e) => {
    if (e.device !== 'hasselblad' || e.name !== 'crank') return;
    clearTimeout(later);
    // Not while the crank turns: a tap reports the new frame at once, and building the page would hold up the movement.
    const wait = () => { later = setTimeout(() => (device.motion?.moving ? wait() : build()), 60); };
    wait();
  });

  return {
    dispose() {
      off();
      clearTimeout(later);
      lead.dispose();
      unwatch();
      viewer.dispose();
      cursor.dispose();
    },
  };
}
