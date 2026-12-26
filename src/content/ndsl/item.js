import { STYLE } from '../../devices/ndsl-style.js';
import { FORMATS } from './formats.js';
import { creditOf, escape, pick } from './cover.js';
import { burstHtml } from './letters.js';
import { objectHtml, openSize } from './object.js';
import { nameOf } from './platforms.js';
import { createPour } from './pour.js';

const FLY_MS = 680;
const OPEN_AFTER = 560; // the case opens while it is still coming to rest
const BACK_MS = 430; // it shuts on the way
const MOST_MM = 3.4; // px per millimetre, so small editions do not become giants
const TURN = 34; // degrees the hand can turn an object

const STAR = 'M12 0L15.4 8 24 8.6 17.4 14.2 19.6 22.6 12 18 4.4 22.6 6.6 14.2 0 8.6 8.6 8Z';
function starsHtml(rating, label) {
  const five = (cls) => `<g class="${cls}">${[0, 1, 2, 3, 4].map((i) => `<path style="--n:${i}" transform="translate(${i * 27 + 2} 2)" d="${STAR}"/>`).join('')}</g>`;
  return `<svg class="nds-rating" viewBox="0 0 136 27" role="img" aria-label="${label}">${five('is-off')}<svg width="${rating * 27 + 1}" height="27" viewBox="0 0 ${rating * 27 + 1} 27">${five('is-on')}</svg></svg>`;
}

/**
 * An item in the hand: it flies up from the shelf while ink pours down behind it, and opens.
 * @param {{
 *   item: any, button: HTMLElement, host: HTMLElement, lang: 'zh' | 'en', text: Record<string, string>,
 *   isStill: () => boolean, onClosed: () => void,
 * }} opts  button: what was pressed; it holds the object on the shelf and gets the focus back
 */
export function openItem({ item, button, host, lang, text, isStill, onClosed }) {
  const format = FORMATS[item.format];
  const title = pick(item.title, lang);
  const note = pick(item.note, lang);
  const [about, kind, maker, release] = [item.about, item.genre, item.by, item.release].map((v) => pick(v, lang));
  const [words, source, author] = creditOf(item) ?? [];
  // A digital edition that names its console says both.
  const facts = [nameOf(item, lang), item.platform && pick(format.name, lang), item.year, maker, release, kind, item.tracks && text[item.tracks === 1 ? 'track' : 'tracks'].replace('{n}', item.tracks)].filter(Boolean);
  const opens = Boolean(format.media);
  const still = isStill();

  const el = document.createElement('dialog');
  el.className = 'nds-item';
  // Above everything, but not modal where popovers exist: coming and going, a modal dialog has the browser work out the
  // styles of the whole page again, and hundreds of boxes held up the landing.
  const light = typeof el.showPopover === 'function';
  if (light) {
    el.popover = 'manual';
    el.tabIndex = -1; // a click on its empty parts keeps the focus inside
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
  }
  el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="nds-sheet"></div>
    <div class="nds-hand">${burstHtml()}<div class="nds-flight">
      <${opens ? 'button type="button"' : 'div'} class="nds-obj" style="--ow:${format.size[0]};--oh:${format.size[1]}">${objectHtml(item, { lang, whole: true })}</${opens ? 'button' : 'div'}>
    </div></div>
    <div class="nds-info">
      <h2><span>${escape(title).replaceAll('é', '<i class="nds-acute">e</i>')}</span></h2>
      <ul class="nds-facts">${facts.map((f, i) => `<li style="--n:${i}">${escape(f)}</li>`).join('')}${item.sample ? `<li class="is-sample" style="--n:${facts.length}">${text.sample}</li>` : ''}</ul>
      ${about ? `<p class="nds-about">${escape(about)}</p>` : ''}
      ${item.rating ? starsHtml(item.rating, text.rating.replace('{n}', item.rating)) : ''}
      ${note ? `<p class="nds-note">${escape(note)}</p>` : ''}
      ${words ? `<p class="nds-credit"><a href="${source}" target="_blank" rel="noopener">${escape(text[words].replace('{author}', author))}</a></p>` : ''}
      ${item.apple ? `<p class="nds-credit"><a href="https://music.apple.com/${item.apple.replace('/', '/album/')}" target="_blank" rel="noopener">${text.apple}</a></p>` : ''}
    </div>
    <button type="button" class="nds-back" autofocus><span>${text.back}</span></button>`;
  host.append(el);

  const [hand, flight, obj, sheet] = ['.nds-hand', '.nds-flight', '.nds-obj', '.nds-sheet'].map((q) => el.querySelector(q));
  const turn = obj.querySelector('.nds-turn');
  const onShelf = button.querySelector('.nds-obj');
  const pour = createPour(sheet, STYLE.sheet);
  let closing = false;
  let timer = 0;

  function fit() {
    const [w, h] = openSize(item);
    const { width, height } = hand.getBoundingClientRect();
    const mm = Math.min(MOST_MM, (width * 0.84) / w, (height * 0.8) / h);
    el.style.setProperty('--mm', `${mm.toFixed(3)}px`);
    el.style.setProperty('--bw', `${Math.min(width * (width < 600 ? 1.12 : 0.98), w * mm * 1.5)}px`);
    el.style.setProperty('--bh', `${Math.min(height * 1.06, h * mm * 1.6)}px`);
  }

  function setOpen(on) {
    el.classList.toggle('is-open', on);
    if (opens) obj.setAttribute('aria-label', on ? text.close : text.open);
    if (opens) obj.setAttribute('aria-expanded', String(on));
  }

  /** The way between its place on the shelf and the hand: through the air in a bow, tumbling a little. */
  function path() {
    const [a, b] = [onShelf.getBoundingClientRect(), obj.getBoundingClientRect()];
    const k = a.height / b.height;
    const [x, y] = [a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2];
    const lean = x < 0 ? -1 : 1;
    return [
      { transform: `translate3d(${x}px,${y}px,0) scale(${k}) rotateY(0deg) rotateZ(0deg)`, easing: 'cubic-bezier(.3,.1,.5,1)' },
      { transform: `translate3d(${x * 0.3}px,${y * 0.3 - window.innerHeight * 0.05}px,0) scale(${0.35 * k + 0.75}) rotateY(${lean * 50}deg) rotateZ(${lean * 13}deg)`, offset: 0.55, easing: 'cubic-bezier(.4,0,.3,1.35)' },
      { transform: 'translate3d(0,0,0) scale(1) rotateY(0deg) rotateZ(0deg)' },
    ];
  }

  function finish() {
    window.removeEventListener('resize', fit);
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('focusin', keepIn);
    clearTimeout(timer);
    pour.clear();
    onShelf.style.visibility = '';
    const landed = onShelf.querySelector('.nds-turn'); // a layer of its own already, so nothing else is drawn again for it
    if (!still && closing && landed) {
      const { transform } = getComputedStyle(landed);
      landed.animate(['translateY(5%) scale(1.14,.86)', 'translateY(-4%) scale(.94,1.08)', 'translateY(1%) scale(1.04,.97)', ''].map((by) => ({ transform: `${by} ${transform}` })), { duration: 420, easing: 'ease-out' });
    }
    if (!light) el.close();
    el.remove();
    if (button.isConnected) button.focus({ preventScroll: true });
    onClosed();
  }

  function close() {
    if (closing) return;
    closing = true;
    clearTimeout(timer);
    if (still) {
      finish();
      return;
    }
    setOpen(false);
    turn.style.transform = '';
    el.classList.add('is-leaving');
    pour.drain({ duration: 350, gap: 40 }).catch(() => {});
    flight.getAnimations().forEach((a) => a.cancel());
    const way = path().reverse().map(({ transform }, i) => ({ transform, offset: [0, 0.42, 1][i], easing: ['cubic-bezier(.2,.4,.6,1)', 'cubic-bezier(.5,0,.8,.6)', 'linear'][i] }));
    flight.animate(way, { duration: BACK_MS, fill: 'both' }).finished.then(finish, finish);
  }

  // The hand turns the object; let go, it swings back. A tap opens or shuts it.
  let grip = null;
  obj.addEventListener('pointerdown', (e) => {
    grip = { x: e.clientX, y: e.clientY, moved: false };
    obj.setPointerCapture(e.pointerId);
  });
  obj.addEventListener('pointermove', (e) => {
    if (!grip || closing) return;
    const [dx, dy] = [e.clientX - grip.x, e.clientY - grip.y];
    if (!grip.moved && Math.hypot(dx, dy) < 6) return;
    grip.moved = true;
    const by = (d) => TURN * Math.tanh(d / 160);
    flight.style.transition = 'none';
    flight.style.transform = `rotateX(${-by(dy)}deg) rotateY(${by(dx)}deg)`;
  });
  const letGo = () => {
    if (!grip) return;
    flight.style.transition = '';
    flight.style.transform = '';
    window.setTimeout(() => { grip = null; });
  };
  obj.addEventListener('pointerup', letGo);
  obj.addEventListener('pointercancel', letGo);

  el.addEventListener('click', (e) => {
    if (e.target.closest('.nds-back') || e.target === el || e.target === hand || e.target === sheet.parentElement) close();
    else if (opens && e.target.closest('.nds-obj') && !grip?.moved) setOpen(!el.classList.contains('is-open'));
  });
  el.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  // The shelf behind stays where it is.
  el.addEventListener('wheel', (e) => { if (!e.target.closest('.nds-info')) e.preventDefault(); }, { passive: false });
  el.addEventListener('keydown', (e) => { if (/^(Page|Home|End|Arrow)/.test(e.key) && !e.target.closest('.nds-info')) e.preventDefault(); });

  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      const stops = [...el.querySelectorAll('button, a')];
      const at = stops.indexOf(document.activeElement);
      e.preventDefault();
      stops[(at + (e.shiftKey ? -1 : 1) + stops.length + (at < 0 && e.shiftKey ? 1 : 0)) % stops.length].focus();
    }
  }
  function keepIn(e) {
    if (!closing && !el.contains(e.target)) el.focus({ preventScroll: true });
  }
  if (light) {
    el.showPopover();
    el.querySelector('.nds-back').focus({ preventScroll: true });
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', keepIn);
  } else el.showModal();
  fit();
  window.addEventListener('resize', fit);
  setOpen(false);
  onShelf.style.visibility = 'hidden';
  if (still) setOpen(true);
  else {
    pour.cover({ duration: 480, gap: 55 }).catch(() => {});
    el.querySelector('.nds-burst').animate([{ transform: 'scale(0) rotate(-120deg)' }, { transform: 'scale(1.16) rotate(8deg)', offset: 0.45 }, { transform: 'scale(.95) rotate(-3deg)', offset: 0.7 }, { transform: 'none' }], { duration: 620, delay: 360, easing: 'ease-out', fill: 'backwards' });
    flight.animate(path(), { duration: FLY_MS });
    timer = window.setTimeout(() => setOpen(true), OPEN_AFTER);
  }

  return { dispose() { if (el.isConnected) finish(); } };
}
