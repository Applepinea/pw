/**
 * A round companion to the mouse. It follows with a little weight, turns the type below it light, becomes a label over
 * photos, and buttons marked data-magnet lean towards it. What it does comes from the closest data-cursor: "type", or
 * the words to show. Only for a real mouse, and still as soon as it has arrived.
 */
const WEIGHT = 14; // per second
const PULL = 0.28; // share of the way a button leans towards the mouse

export function createCursor({ root, text }) {
  const el = document.createElement('div');
  el.className = 'hb-cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i><i></i></i><b><b></b></b>';
  const [dot, tag] = el.children;
  const words = tag.firstElementChild;
  let raf = 0;
  let last = 0;
  let here = false;
  let magnet = null;
  const [now, goal] = [{ x: 0, y: 0 }, { x: 0, y: 0 }];

  function place() {
    const at = `translate3d(${now.x.toFixed(1)}px,${now.y.toFixed(1)}px,0)`;
    dot.style.transform = at;
    tag.style.transform = at;
  }

  function frame(time) {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    const share = 1 - Math.exp(-dt * WEIGHT);
    now.x += (goal.x - now.x) * share;
    now.y += (goal.y - now.y) * share;
    const there = Math.hypot(goal.x - now.x, goal.y - now.y) < 0.2;
    if (there) Object.assign(now, goal);
    place();
    raf = there ? 0 : requestAnimationFrame(frame);
  }

  function follow() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function release() {
    if (magnet) magnet.style.translate = '';
    magnet = null;
  }

  function lean(e) {
    const button = e.target.closest?.('[data-magnet]') || null;
    if (button !== magnet) {
      release();
      magnet = button;
    }
    if (!magnet) return;
    const r = magnet.getBoundingClientRect();
    const [lx, ly] = (magnet.style.translate || '0 0').split(' ').map((v) => parseFloat(v) || 0);
    magnet.style.translate = `${((e.clientX - r.left - r.width / 2 + lx) * PULL).toFixed(1)}px ${((e.clientY - r.top - r.height / 2 + ly) * PULL).toFixed(1)}px`;
  }

  function look(target) {
    const shot = target.closest?.('.hb-shot');
    const busy = target.closest?.('[data-busy]');
    const kind = shot ? text.view : target.closest?.('[data-cursor]')?.dataset.cursor || '';
    const label = kind && kind !== 'type';
    el.dataset.as = busy || target.closest?.('[data-magnet]') ? 'hidden' : label ? 'label' : kind;
    if (busy || !label) return;
    words.textContent = kind;
    words.classList.toggle('is-sign', kind.length === 1);
  }

  function onMove(e) {
    if (e.pointerType !== 'mouse') return;
    goal.x = e.clientX;
    goal.y = e.clientY;
    if (!here || !el.isConnected) {
      here = true;
      Object.assign(now, goal);
      place();
      if (!el.isConnected) root.append(el);
      root.classList.add('has-cursor');
      el.getBoundingClientRect(); // so that it grows from nothing
      el.classList.add('is-here');
    }
    look(e.target);
    lean(e);
    follow();
  }

  function onLeave() {
    here = false;
    el.classList.remove('is-here');
    release();
  }

  const onOver = (e) => { if (here && e.pointerType === 'mouse') look(e.target); };
  // A finger on a computer with both: the mouse is not in use.
  const onDown = (e) => { if (e.pointerType !== 'mouse') { onLeave(); root.classList.remove('has-cursor'); } };
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerover', onOver);
  root.addEventListener('pointerleave', onLeave);
  root.addEventListener('pointerdown', onDown);

  return {
    /** The viewer lies above everything else, so the cursor has to move in there with it. */
    moveTo(parent) {
      release();
      if (el.isConnected) parent.append(el);
    },
    /** Look again at what is below the mouse, after it has changed by itself. */
    refresh() {
      const below = here && document.elementFromPoint(goal.x, goal.y);
      if (below && root.contains(below)) look(below);
    },
    dispose() {
      cancelAnimationFrame(raf);
      el.remove();
    },
  };
}
