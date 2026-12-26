import { captionHtml, escape, pictureHtml, standIn } from './picture.js';
import { FRAME_INSET } from '../../devices/hasselblad-glass.js';

/**
 * The first picture: from the ground glass into the page. It hangs in a sticky sheet that begins above the page, over
 * the glass, so the browser itself holds it still while the glass scrolls away under it. A little way down it leaves
 * the glass in one timed movement: it turns over, which puts it the right way round, opens from the square to its own
 * shape and grows. Scrolling back plays the same movement the other way. Nothing here follows the scroll position frame
 * by frame: iPhones report that too rarely while a finger is down (core/pan.js).
 */
const SHOWN = [0.972, 0.992]; // progress; the photo fades in over the glass once the camera has all but arrived
const LEAVE = 0.025; // share of the window scrolled on from there
const RETURN = 0.1; // on the way up: a little early, to be home when the glass is
const HEIGHT = 0.85; // of the window, at the most

/**
 * @param {{ ctx: import('../../ui/page.js').PageContext, photo: import('./picture.js').Photo, text: Record<string, string>,
 *   glass: ReturnType<typeof import('./glass.js').createGlass> }} opts
 */
export function createLead({ ctx, photo, text, glass }) {
  const { stage, page, device, bus } = ctx;
  const el = document.createElement('div');
  el.className = 'hb-track';
  el.innerHTML = `<div class="hb-lead"><figure><button type="button" class="hb-shot" data-photo="${photo.index}" aria-label="${escape(`${text.look} ${photo.label}`)}">
    <span class="hb-turn"><span class="hb-cut"><span class="hb-cut"><span class="hb-cut" data-frame style="${standIn(photo)}"></span></span></span></span>
    </button><figcaption>${captionHtml(photo)}</figcaption></figure></div><canvas class="hb-lines" aria-hidden="true"></canvas>`;
  const button = el.querySelector('.hb-shot');
  const lines = el.querySelector('canvas');
  const frame = el.querySelector('[data-frame]');
  let light = [];
  let p = 0;
  let start = 0;
  let height = 1;
  let away = null;
  let before = 0;
  let up = false;
  let shown = -1;
  let engraved = false;
  let size = '';

  function layout() {
    const at = ctx.place();
    const [w, h] = [stage.clientWidth, stage.clientHeight];
    const margin = Math.max(16, w * 0.04);
    const width = Math.min(w - margin * 2, at.safeHeight * HEIGHT * photo.ratio);
    const short = Math.min(width, width / photo.ratio);
    start = page.offsetTop - stage.offsetHeight;
    height = h;
    const set = { w: width, h: width / photo.ratio, x: (width - short) / 2, y: (width / photo.ratio - short) / 2 };
    for (const [k, v] of Object.entries(set)) el.style.setProperty(`--${k}`, `${v}px`);
    el.style.setProperty('--glass', ((at.w - FRAME_INSET * 2) * at.k) / short);
    engraved = false;
    return width;
  }

  /** The lines of the glass once more, over the photo. They scroll away with the glass. */
  function engrave() {
    if (engraved) return;
    engraved = true;
    const { left, top, k, w } = ctx.place();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const [x, y] = [Math.floor(left), Math.floor(top)];
    const side = Math.ceil(w * k) + 1;
    lines.style.cssText = `left:${x}px;top:${y}px;width:${side}px;height:${side}px`;
    lines.width = side * dpr;
    lines.height = side * dpr;
    const g = lines.getContext('2d');
    g.setTransform(k * dpr, 0, 0, k * dpr, (left - x) * dpr, (top - y) * dpr);
    device.engrave?.(g, light);
  }

  function update() {
    const over = window.scrollY - start;
    if (over !== before) up = over < before;
    before = over;
    const out = over > height * LEAVE && (away ? !up || over > height * RETURN : !up || away === null);
    const t = Math.min(1, Math.max(0, (p - SHOWN[0]) / (SHOWN[1] - SHOWN[0])));
    const alpha = out ? 1 : t;
    if (alpha !== shown) {
      if (alpha > 0) engrave();
      el.style.visibility = alpha > 0 ? 'visible' : 'hidden';
      el.style.opacity = String(alpha);
      shown = alpha;
      glass.lift(alpha === 1);
    }
    if (out !== away) {
      away = out;
      el.classList.toggle('is-away', out);
      button.tabIndex = out ? 0 : -1;
    }
  }

  function onResize() {
    // A phone's address bar moving is a resize too, but leaves the space as it is.
    const now = `${stage.clientWidth} ${stage.clientHeight} ${ctx.place().safeHeight}`;
    if (now === size) return;
    size = now;
    layout();
    update();
  }

  const off = bus.on('enter:progress', (e) => {
    p = e.p;
    if (p < 0.9) engraved = false; // the settings may change on the camera
    if (p > 0.9 || shown > 0) update();
  });
  const onScroll = () => { if (p > 0.9) update(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);

  return {
    el,
    /** Once it is part of the page. */
    ready() {
      const width = layout();
      size = `${stage.clientWidth} ${stage.clientHeight} ${ctx.place().safeHeight}`;
      p = window.scrollY >= start - 1 ? 1 : 0;
      const sizes = `${Math.ceil(width)}px`;
      frame.innerHTML = pictureHtml(photo, sizes);
      frame.querySelector('img').decode().then(() => frame.classList.add('is-loaded'), () => {});
      update();
      glass.show(photo, sizes).then((dark) => {
        light = dark;
        engraved = false;
        if (shown > 0) engrave();
      }, () => {});
    },
    dispose() {
      off();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    },
  };
}
