import { MEDIA, FORMATS } from './formats.js';
import { coverOf, escape, pick } from './cover.js';
import { burstHtml } from './letters.js';
import { objectHtml, openSize } from './object.js';

const FLY_MS = 380;
const OPEN_AFTER = 300; // the case opens while it is still coming to rest
const SHUT_MS = 170;
const EASE = 'cubic-bezier(.2,1.1,.35,1)';
const MOST_MM = 3.4; // px per millimetre, so small editions do not become giants
const TURN = 34; // degrees the hand can turn an object

const STAR = 'M12 0L15.4 8 24 8.6 17.4 14.2 19.6 22.6 12 18 4.4 22.6 6.6 14.2 0 8.6 8.6 8Z';
function starsHtml(rating, label) {
  const five = (cls) => `<g class="${cls}">${[0, 1, 2, 3, 4].map((i) => `<path transform="translate(${i * 27 + 2} 2)" d="${STAR}"/>`).join('')}</g>`;
  return `<svg class="nds-rating" viewBox="0 0 136 27" role="img" aria-label="${label}">${five('is-off')}<svg width="${rating * 27 + 1}" height="27" viewBox="0 0 ${rating * 27 + 1} 27">${five('is-on')}</svg></svg>`;
}

/**
 * An item in the hand: it flies up from the shelf over a sheet of blue, and opens.
 * @param {{
 *   item: any, button: HTMLElement, host: HTMLElement, lang: 'zh' | 'en', text: Record<string, string>,
 *   isStill: () => boolean, onClosed: () => void,
 * }} opts  button: what was pressed; it holds the object on the shelf and gets the focus back
 */
export function openItem({ item, button, host, lang, text, isStill, onClosed }) {
  const format = FORMATS[item.format];
  const title = pick(item.title, lang);
  const note = pick(item.note, lang);
  const maker = pick(item.by, lang);
  const credit = coverOf(item);
  const facts = [pick(format.name, lang), item.year, maker].filter(Boolean);
  const opens = Boolean(format.media);
  const still = isStill();

  const el = document.createElement('dialog');
  el.className = 'nds-item';
  el.setAttribute('aria-label', title);
  el.innerHTML = `<div class="nds-sheet"><i></i><i></i><i></i></div>
    <div class="nds-hand">${burstHtml()}<div class="nds-flight">
      <${opens ? 'button type="button"' : 'div'} class="nds-obj" style="--ow:${format.size[0]};--oh:${format.size[1]}">${objectHtml(item, { lang, whole: true })}</${opens ? 'button' : 'div'}>
    </div></div>
    <div class="nds-info">
      <h2><span>${escape(title)}</span></h2>
      <ul class="nds-facts">${facts.map((f) => `<li>${escape(f)}</li>`).join('')}${item.sample ? `<li class="is-sample">${text.sample}</li>` : ''}</ul>
      ${item.rating ? starsHtml(item.rating, text.rating.replace('{n}', item.rating)) : ''}
      ${note ? `<p class="nds-note">${escape(note)}</p>` : ''}
      ${credit?.source ? `<p class="nds-credit"><a href="${escape(credit.source)}" target="_blank" rel="noopener">${escape(text.cover.replace('{author}', credit.author))} · SteamGridDB</a></p>` : ''}
    </div>
    <button type="button" class="nds-back" autofocus><span>${text.back}</span></button>`;
  host.append(el);

  const [hand, flight, obj, sheet] = ['.nds-hand', '.nds-flight', '.nds-obj', '.nds-sheet'].map((q) => el.querySelector(q));
  const turn = obj.querySelector('.nds-turn');
  const onShelf = button.querySelector('.nds-obj');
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

  /** From where the object stands on the shelf to where it lies in the hand. */
  function path() {
    const [a, b] = [onShelf.getBoundingClientRect(), obj.getBoundingClientRect()];
    const k = a.height / b.height;
    return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${k})`;
  }

  function finish() {
    window.removeEventListener('resize', fit);
    clearTimeout(timer);
    onShelf.style.visibility = '';
    el.close();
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
    const wasOpen = el.classList.contains('is-open');
    setOpen(false);
    turn.style.transform = '';
    el.classList.add('is-leaving');
    timer = window.setTimeout(() => {
      sheet.animate([{ transform: 'none' }, { transform: 'translateX(-125%)' }], { duration: 260, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'both' });
      flight.animate([{ transform: 'none' }, { transform: path() }], { duration: 280, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' }).finished.then(finish, finish);
    }, wasOpen ? SHUT_MS : 0);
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

  el.showModal();
  fit();
  window.addEventListener('resize', fit);
  setOpen(false);
  onShelf.style.visibility = 'hidden';
  if (still) setOpen(true);
  else {
    [...sheet.children].forEach((band, i) => band.animate([{ transform: 'translateX(-125%)' }, { transform: 'none' }], { duration: 260, delay: i * 24, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'backwards' }));
    el.querySelector('.nds-burst').animate([{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'none' }], { duration: 300, delay: 170, easing: EASE, fill: 'backwards' });
    flight.animate([{ transform: path() }, { transform: 'none' }], { duration: FLY_MS, easing: EASE });
    timer = window.setTimeout(() => setOpen(true), OPEN_AFTER);
  }

  return { dispose() { if (el.isConnected) finish(); } };
}
