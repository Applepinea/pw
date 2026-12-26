import './viewer.css';
import { escape, pictureHtml, standIn } from './picture.js';
import { createTouch } from './viewer-touch.js';

/**
 * One photo as large as the window. It grows out of its place on the page and goes back there in one movement; from
 * one photo to the next they slide. Swipe, arrow keys or the sides of the window; tap, click or pinch to enlarge; pull
 * it away, Escape or a click beside it to close. A <dialog>, so the browser keeps the focus inside and gives it back.
 */
const GROW = { duration: 760, easing: 'cubic-bezier(.7,0,.15,1)' };
const SLIDE = 'transform .62s cubic-bezier(.3,.75,.15,1)';
const ZOOM = 'transform .5s cubic-bezier(.3,.75,.15,1)';
const GAP = 48; // px between two photos
const MOST = 5; // largest enlargement by pinching

/**
 * @param {{ root: HTMLElement, photos: import('./picture.js').Photo[], text: Record<string, string>, isStill: () => boolean,
 *   cursor: ReturnType<typeof import('./cursor.js').createCursor> }} opts
 */
export function createViewer({ root, photos, text, isStill, cursor }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'hb-viewer';
  dialog.setAttribute('aria-label', text.viewer);
  const side = (dir, sign) => `<button type="button" class="hb-side is-${dir}" data-cursor="${sign}" aria-label="${text[dir]}"></button>`;
  dialog.innerHTML = `<div class="hb-paper"></div><div class="hb-slides" data-cursor="${text.close}"><div class="hb-strip"></div></div>
    ${side('prev', '←')}${side('next', '→')}
    <div class="hb-info"><p aria-live="polite"></p><span></span></div>
    <button type="button" class="hb-close" data-magnet aria-label="${text.close}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>`;
  const [paper, slides, prev, next, info, close] = dialog.children;
  const strip = slides.firstElementChild;
  /** @type {Map<number, { el: HTMLElement, pic: HTMLElement, box: { x: number, y: number, w: number, h: number } }>} */
  const open3 = new Map(); // the one shown and its neighbours
  let index = -1;
  let from = null; // where it came from
  let zoom = { s: 1, x: 0, y: 0 };
  let busy = false;
  const setBusy = (on) => {
    busy = on;
    dialog.toggleAttribute('data-busy', on);
    cursor.refresh();
  };

  const step = () => dialog.clientWidth + GAP;
  const thumbOf = (i) => root.querySelector(`.hb-shot[data-photo="${i}"]`);

  /** The largest size that fits between the bars. */
  function fit(photo) {
    const [w, h] = [dialog.clientWidth, dialog.clientHeight];
    const wide = w >= 800;
    const [mx, top, bottom] = wide ? [w * 0.06, h * 0.045, 84] : [0, 64, 96];
    const pw = Math.min(w - mx * 2, (h - top - bottom) * photo.ratio);
    const ph = pw / photo.ratio;
    return { x: (w - pw) / 2, y: top + (h - top - bottom - ph) / 2, w: pw, h: ph };
  }

  function lay(i, slide) {
    slide.box = fit(photos[i]);
    const { x, y, w, h } = slide.box;
    slide.el.style.transform = `translateX(${i * step()}px)`;
    slide.pic.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;${standIn(photos[i])}`;
  }

  /** Have this photo and its neighbours ready, and nothing else. */
  function fill(src) {
    for (const [i, { el }] of open3) {
      if (Math.abs(i - index) < 2) continue;
      el.remove();
      open3.delete(i);
    }
    for (const i of [index, index + 1, index - 1]) {
      if (!photos[i] || open3.has(i)) continue;
      const el = document.createElement('div');
      el.className = 'hb-slide';
      el.innerHTML = '<div class="hb-pic"></div>';
      const slide = { el, pic: el.firstElementChild, box: null };
      open3.set(i, slide);
      lay(i, slide);
      strip.append(el);
      if (i === index && src) slide.pic.style.backgroundImage = `url("${src}")`;
      else load(i);
    }
  }

  function load(i) {
    const slide = open3.get(i);
    if (!slide || slide.pic.firstChild) return;
    slide.pic.innerHTML = pictureHtml(photos[i], `${Math.ceil(slide.box.w)}px`);
    slide.pic.querySelector('img').decode().then(() => slide.pic.classList.add('is-loaded'), () => {});
  }

  function move(dx = 0, smooth = false) {
    strip.style.transition = smooth && !isStill() ? SLIDE : 'none';
    strip.style.transform = `translateX(${dx - index * step()}px)`;
  }

  function say() {
    const photo = photos[index];
    info.firstElementChild.innerHTML = `<b>${photo.number}</b><span>${[photo.name, photo.where, photo.gear].filter(Boolean).map((s) => `<span>${escape(s)}</span>`).join('')}</span>`;
    info.lastElementChild.textContent = `${photo.number} / ${photos.at(-1).number}`;
    prev.disabled = index === 0;
    next.disabled = index === photos.length - 1;
    for (const [i, { pic }] of open3) {
      if (i === index) pic.dataset.cursor = text[zoom.s > 1 ? 'zoomOut' : 'zoomIn'];
      else delete pic.dataset.cursor;
    }
    cursor.refresh();
  }

  function setZoom(z, smooth) {
    const { pic, box } = open3.get(index);
    const [w, h] = [dialog.clientWidth, dialog.clientHeight];
    // Larger than the window: no gap at the edges. Smaller: around its own middle.
    const keep = (at, size, room, middle) => (size > room ? Math.min(0, Math.max(room - size, at)) : Math.min(room - size, Math.max(0, middle - size / 2)));
    if (z.s <= 1) zoom = { s: z.s, x: ((1 - z.s) * box.w) / 2, y: ((1 - z.s) * box.h) / 2 };
    else {
      const left = keep(box.x + z.x, box.w * z.s, w, box.x + box.w / 2);
      const top = keep(box.y + z.y, box.h * z.s, h, box.y + box.h / 2);
      zoom = { s: z.s, x: left - box.x, y: top - box.y };
    }
    if (zoom.s > 1) for (const n of pic.querySelectorAll('[sizes]')) n.sizes = `${Math.ceil(box.w * zoom.s)}px`;
    pic.style.transition = smooth && !isStill() ? ZOOM : 'none';
    pic.style.transform = zoom.s === 1 ? '' : `translate(${zoom.x}px,${zoom.y}px) scale(${zoom.s})`;
    const large = zoom.s > 1.01;
    if (large === dialog.classList.contains('is-large')) return;
    dialog.classList.toggle('is-large', large);
    say();
  }

  /** Enlarge around a point of the window, which stays where it is. */
  function zoomAt(x, y, s, smooth) {
    const { box } = open3.get(index);
    const k = s / zoom.s;
    setZoom({ s, x: x - box.x - (x - box.x - zoom.x) * k, y: y - box.y - (y - box.y - zoom.y) * k }, smooth);
  }

  function go(by) {
    if (busy) return;
    if (zoom.s !== 1) setZoom({ s: 1, x: 0, y: 0 }, true);
    if (photos[index + by]) index += by;
    fill();
    load(index);
    move(0, true);
    say();
  }

  /** The photo exactly as it is seen on the page, in terms of its box here: moved, scaled and cut to its frame. */
  function seat(thumb, { x, y, w }) {
    const img = (thumb.querySelector('.hb-drift') || thumb).getBoundingClientRect();
    const frame = thumb.getBoundingClientRect();
    const s = img.width / w;
    const cut = [frame.top - img.top, img.right - frame.right, img.bottom - frame.bottom, frame.left - img.left].map((v) => `${Math.max(0, v / s).toFixed(1)}px`);
    return { transform: `translate(${img.left - x}px,${img.top - y}px) scale(${s})`, clipPath: `inset(${cut.join(' ')})` };
  }

  const fade = (el, to) => el.animate([{ opacity: 1 - to }, { opacity: to }], { duration: isStill() ? 160 : GROW.duration * 0.8, easing: 'ease', fill: 'both' });

  async function open(i, thumb) {
    if (busy || dialog.open) return;
    index = i;
    from = thumb;
    zoom = { s: 1, x: 0, y: 0 };
    dialog.showModal();
    cursor.moveTo(dialog);
    setBusy(true);
    fill(thumb.querySelector('img')?.currentSrc);
    move();
    say();
    const { pic, box } = open3.get(i);
    fade(paper, 1);
    dialog.classList.add('is-open');
    if (!isStill()) {
      const grow = pic.animate([seat(thumb, box), { transform: 'none', clipPath: 'inset(0)' }], GROW);
      thumb.classList.add('is-out');
      await grow.finished.catch(() => {});
    }
    setBusy(false);
    load(i); // not while it moves: decoding a large photo takes time
  }

  async function shut() {
    if (busy || !dialog.open) return;
    setBusy(true);
    const thumb = thumbOf(index) || from;
    const { pic, box } = open3.get(index);
    from?.classList.remove('is-out');
    thumb.closest('.hb-item')?.classList.add('is-in', 'is-set');
    const r = thumb.getBoundingClientRect();
    if (r.bottom < r.height * 0.4 || r.top > window.innerHeight - r.height * 0.4) thumb.scrollIntoView({ block: 'center', behavior: 'instant' });
    dialog.classList.remove('is-open');
    const gone = fade(paper, 0);
    if (!isStill()) {
      thumb.classList.add('is-out');
      const start = { transform: getComputedStyle(pic).transform, clipPath: 'inset(0)' };
      await pic.animate([start, seat(thumb, box)], { ...GROW, duration: 640, fill: 'forwards' }).finished.catch(() => {});
    } else await gone.finished.catch(() => {});
    thumb.classList.remove('is-out');
    cursor.moveTo(root);
    dialog.close();
    dialog.classList.remove('is-large');
    strip.replaceChildren();
    open3.clear();
    thumb.focus({ preventScroll: true });
    setBusy(false);
  }

  const touch = createTouch(slides, {
    isLarge: () => zoom.s > 1.01,
    ready: () => !busy,
    slide(dx) {
      const end = (dx > 0 && index === 0) || (dx < 0 && index === photos.length - 1);
      move(end ? dx * 0.3 : dx);
    },
    slideEnd(dx, speed) {
      const by = Math.abs(dx) > dialog.clientWidth * 0.22 || Math.abs(speed) > 0.4 ? -Math.sign(dx) : 0;
      if (Math.sign(speed) === -Math.sign(dx) && Math.abs(speed) > 0.2) go(0); // taken back
      else go(by);
    },
    pull(dx, dy) {
      const { pic, box } = open3.get(index);
      const s = 1 - Math.min(0.3, Math.abs(dy) / dialog.clientHeight / 1.6);
      pic.style.transition = 'none';
      pic.style.transform = `translate(${dx + ((1 - s) * box.w) / 2}px,${dy + ((1 - s) * box.h) / 2}px) scale(${s})`;
      paper.style.opacity = String(1 - Math.min(0.6, Math.abs(dy) / 500));
    },
    pullEnd(dy, speed) {
      paper.style.opacity = '';
      if (Math.abs(dy) > 90 || Math.abs(speed) > 0.5) shut();
      else setZoom({ s: 1, x: 0, y: 0 }, true);
    },
    pan: (dx, dy) => setZoom({ s: zoom.s, x: zoom.x + dx, y: zoom.y + dy }),
    pinch: (x, y, k) => zoomAt(x, y, Math.min(MOST, Math.max(0.7, zoom.s * k))),
    pinchEnd() { if (zoom.s < 1.05) setZoom({ s: 1, x: 0, y: 0 }, true); },
    tap(x, y, target) {
      if (zoom.s > 1.01) setZoom({ s: 1, x: 0, y: 0 }, true);
      else if (target.closest('.hb-pic')) {
        const { box } = open3.get(index);
        zoomAt(x, y, Math.min(3, Math.max(2, photos[index].width / box.w / 2)), true);
      } else shut();
    },
  });

  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  close.addEventListener('click', shut);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the devices listen for arrow keys too
    if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'Escape') shut();
    else if (!/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End)$/.test(e.key)) return;
    e.preventDefault(); // nor may the page behind scroll
  });
  dialog.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey && !busy) zoomAt(e.clientX, e.clientY, Math.min(MOST, Math.max(1, zoom.s * Math.exp(-e.deltaY / 100))));
  }, { passive: false });

  function onResize() {
    if (!dialog.open || busy) return;
    for (const [i, slide] of open3) lay(i, slide);
    zoom = { s: 1, x: 0, y: 0 };
    dialog.classList.remove('is-large');
    move();
  }
  window.addEventListener('resize', onResize);
  // After the page is built, which replaces everything in it.
  const mount = () => { if (!dialog.isConnected) root.append(dialog); };

  return {
    open(i, thumb) {
      mount();
      open(i, thumb);
    },
    dispose() {
      window.removeEventListener('resize', onResize);
      touch.dispose();
      if (dialog.open) dialog.close();
      dialog.remove();
    },
  };
}
