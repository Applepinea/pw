/**
 * The enlarged LCD under the finger. What is seen is the drawing below this sheet; here are only transparent buttons
 * over its rows, so that touch, mouse, keyboard and screen readers all find what they expect. In the menus the finger
 * still scrolls the page; an open game has it for itself.
 */
const SEEN = 0.6; // a game pauses when less of the screen than this is left in the window

let refocus = false; // the page is built again when the language changes; the keyboard must not lose its place

/**
 * @param {import('../../ui/page.js').PageContext} ctx
 * @param {typeof import('./text.js').default.zh} text
 * @param {(id: 'site' | 'credits') => void} toText These two are on the page below, where they can be read better
 */
export function createTouch({ stage, device, place }, text, toText) {
  const { os } = device;
  const el = (tag, className, parent) => {
    const node = document.createElement(tag);
    node.className = className;
    parent.append(node);
    return node;
  };
  const lcd = el('div', 'ipod-lcd', stage);
  lcd.setAttribute('role', 'group');
  lcd.setAttribute('aria-label', text.menu);
  const game = el('div', 'ipod-game', lcd);
  game.setAttribute('role', 'application');
  game.dataset.ownTouch = '';
  game.tabIndex = -1;
  const back = el('button', 'ipod-back', lcd);
  back.type = 'button';
  back.setAttribute('aria-label', text.back);
  const rows = el('ul', 'ipod-rows', lcd);
  const words = el('p', 'sr-only', lcd);

  let at = { left: 0, top: 0, k: 1 };
  let list = '';

  function measure() {
    const now = place();
    if (now.left === at.left && now.top === at.top && now.k === at.k) return; // a phone's address bar moving
    at = now;
    lcd.style.cssText = `--left:${at.left}px;--top:${at.top}px;--k:${at.k}px`;
  }

  function choose(i) {
    os.select(i);
    if (os.list === 'about') toText(os.rows[i].id);
    else os.choose(i);
  }

  function build() {
    rows.replaceChildren(...os.rows.map((_, i) => {
      const li = document.createElement('li');
      const b = el('button', '', li);
      b.type = 'button';
      b.addEventListener('click', () => choose(i));
      b.addEventListener('focus', () => b.matches(':focus-visible') && os.select(i));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') os.select(i); });
      return li;
    }));
  }

  /** Bring the buttons in line with what the LCD shows. */
  function sync() {
    const { app } = os;
    const now = app ? 'app' : os.list;
    if (app && now === list) return; // in every frame of a game
    const inside = lcd.contains(document.activeElement) || refocus;
    game.hidden = !app?.isGame;
    rows.hidden = Boolean(app);
    back.hidden = now === 'main';
    words.textContent = app && !app.isGame ? app.words(text) : '';
    const moved = now !== list;
    if (moved) {
      list = now;
      game.setAttribute('aria-label', os.rows[os.at].label);
      if (!app) build();
    }
    if (!app) {
      os.rows.forEach(({ label, value, checked }, i) => {
        const b = rows.children[i].firstChild;
        const name = value ? label + text.colon + value : label;
        if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
        if (checked !== undefined) b.setAttribute('aria-pressed', String(checked));
      });
    }
    if (!inside || (!moved && !refocus)) return;
    refocus = false;
    (app ? (app.isGame ? game : back) : rows.children[os.at].firstChild).focus({ preventScroll: true });
  }

  // --- The finger in a game, in LCD pixels ---
  let origin = null;
  function onPointer(e) {
    const type = { pointerdown: 'down', pointermove: 'move', pointerup: 'up', pointercancel: 'cancel' }[e.type];
    if (!e.isPrimary || !os.app?.isGame) return;
    if (type === 'down') {
      if (e.button) return;
      origin = lcd.getBoundingClientRect();
      game.setPointerCapture(e.pointerId);
    } else if (!origin) {
      if (e.pointerType !== 'mouse') return;
      origin = lcd.getBoundingClientRect(); // a mouse also counts without its button
    }
    const held = type !== 'move' || e.buttons > 0;
    os.app.point(held ? type : 'hover', (e.clientX - origin.left) / at.k, (e.clientY - origin.top) / at.k);
    if (type === 'up' || type === 'cancel') origin = null;
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) game.addEventListener(type, onPointer);
  game.addEventListener('pointerleave', () => { origin = null; });
  // After a quick flick in a game, browsers take the next tap for "stop rolling" and send no click. MENU must always work.
  let done = false; // this tap has already been acted on: ignore its click
  back.addEventListener('pointerdown', () => { done = false; });
  back.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse' || !os.app || document.elementFromPoint(e.clientX, e.clientY) !== back) return;
    done = true;
    os.back();
  });
  back.addEventListener('click', (e) => { if (!done || !e.detail) os.back(); }); // detail 0: keyboard

  // --- Keyboard, while the screen fills the window ---
  function onKey(e) {
    const isDown = e.type === 'keydown';
    const focus = document.activeElement;
    if (stage.inert || e.ctrlKey || e.metaKey || e.altKey || (focus !== document.body && !stage.contains(focus))) return;
    if (isDown && stage.getBoundingClientRect().bottom < window.innerHeight * SEEN) return; // reading further down
    const onButton = focus?.tagName === 'BUTTON' && !focus.hidden;
    let used = false;
    if (e.code === 'Escape') {
      used = isDown && !back.hidden;
      if (used) os.back();
    } else if (os.app) {
      used = !(onButton && /^(Enter|Space)$/.test(e.code)) && Boolean(os.app.key(e.code, isDown, e.repeat));
    } else if (isDown && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
      // At the ends of the list the key scrolls the page as usual.
      used = os.turn(e.code === 'ArrowDown' ? 1 : -1);
      if (used && onButton) rows.children[os.at].firstChild.focus({ preventScroll: true });
    } else if (isDown && e.code === 'Enter' && focus !== back) {
      used = true;
      if (!e.repeat) choose(os.at);
    }
    if (used) e.preventDefault();
  }
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('resize', measure);

  const watcher = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < SEEN) os.app?.pause?.();
  }, { threshold: SEEN });
  watcher.observe(lcd);

  device.watch(sync);
  measure();
  sync();

  return {
    dispose() {
      refocus = lcd.contains(document.activeElement);
      device.watch(null);
      watcher.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('resize', measure);
    },
  };
}
