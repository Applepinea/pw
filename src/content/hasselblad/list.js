import { captionHtml, escape, fetchPicture, pictureHtml, standIn } from './picture.js';

/**
 * The photos in rows: a wide one alone, or two of different size and height, now this way round and now that. On
 * phones one after the other, large and small. Each is uncovered from below as it comes in; the mask is two boxes that
 * move against each other, which phones do without redrawing anything.
 */
const WIDE = 1.25; // width by height from which a photo gets a row of its own now and then
const AHEAD = '100% 0px'; // a photo is downloaded once it is less than a window away; browsers by themselves take up to three
const WAIT_MS = 500; // a photo that takes longer to load is uncovered with its stand-in

/** @param {import('./picture.js').Photo[]} photos */
export function rowsOf(photos) {
  const rows = [];
  let turn = 0; // rows since the last wide one
  let pairs = 0;
  for (let i = 0; i < photos.length;) {
    const [a, b] = [photos[i], photos[i + 1]];
    if (!b || (a.ratio >= WIDE && turn > 0)) {
      rows.push({ kind: a.ratio >= WIDE ? 'wide' : 'alone', items: [a] });
      turn = 0;
      i += 1;
      continue;
    }
    // The wider one is the large one; if they are much alike, take turns.
    const first = Math.abs(a.ratio - b.ratio) > 0.3 ? a.ratio > b.ratio : pairs % 2 === 0;
    pairs += 1;
    rows.push({ kind: first ? 'large-small' : 'small-large', items: [a, b] });
    turn += 1;
    i += 2;
  }
  return rows;
}

/** How wide it is shown, for the browser's choice of the file: as in style.css. */
const SIZES = {
  wide: '92vw', alone: '(max-width: 799px) 92vw, 50vw',
  large: '(max-width: 799px) 92vw, 54vw', small: '(max-width: 799px) 62vw, 31vw',
};

function itemHtml(photo, part, text) {
  return `<figure class="hb-item is-${part}" style="--ratio:${photo.ratio.toFixed(4)}"><button type="button" class="hb-shot" data-photo="${photo.index}" aria-label="${escape(`${text.look} ${photo.label}`)}" data-frame>
    <span class="hb-mask"><span class="hb-mask"><span class="hb-drift" style="${standIn(photo)}">${pictureHtml(photo, SIZES[part], true)}</span></span></span>
    </button><figcaption>${captionHtml(photo)}</figcaption></figure>`;
}

export function rowsHtml(photos, text) {
  return rowsOf(photos).map(({ kind, items }) => `<div class="hb-row is-${kind}">${
    items.map((photo, i) => itemHtml(photo, items.length === 1 ? kind : kind.split('-')[i], text)).join('')}</div>`).join('');
}

/** Uncovers photos and lines of type as they come in, and turns the counter. */
export function watch(root, total, first) {
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const reveal = (el) => el.classList.add('is-in');

  const near = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      near.unobserve(target);
      fetchPicture(target);
    }
  }, { rootMargin: AHEAD });
  for (const el of root.querySelectorAll('.hb-item')) near.observe(el);

  const coming = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      coming.unobserve(target);
      const img = target.querySelector('.hb-drift img');
      if (!img) {
        reveal(target);
        continue;
      }
      fetchPicture(target);
      const loaded = img.decode().then(() => img.classList.add('is-loaded'), () => {});
      Promise.race([loaded, wait(WAIT_MS)]).then(() => reveal(target));
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  for (const el of root.querySelectorAll('.hb-item, .hb-type')) coming.observe(el);

  // The counter shows the last photo that has come up to the middle of the window.
  const strip = root.querySelector('.hb-count i');
  const passed = new Set();
  const count = () => { strip.style.transform = `translateY(${(-100 * (passed.size ? Math.max(...passed) : first)) / total}%)`; };
  const passing = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) passed[isIntersecting ? 'add' : 'delete'](Number(target.dataset.photo));
    count();
  }, { rootMargin: '1000000px 0px -50% 0px' });
  if (strip) for (const el of root.querySelectorAll('.hb-photos .hb-shot')) passing.observe(el);

  return () => {
    near.disconnect();
    coming.disconnect();
    passing.disconnect();
  };
}
