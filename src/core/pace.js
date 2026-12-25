/**
 * Keeps movement smooth on slow graphics chips: when frames take too long, the picture is drawn with fewer pixels
 * while things move, and sharp again as soon as they stop. Fast devices never notice.
 */
const SLOW_MS = 24; // a 60 Hz screen that misses every other frame, roughly
const WINDOW = 14; // frames looked at
const LEVELS = [1, 0.7, 0.5]; // share of the full resolution, each about half the pixels of the one before
const REST_MS = 220;

/** @param {(scale: number) => void} apply Called with the share of the full resolution to use from now on */
export function createPace(apply) {
  /** @type {number[]} */
  let times = [];
  let level = 0; // index into LEVELS that movement needs; remembered for the next one
  let current = 1;
  let timer = 0;
  let before = Infinity; // median at the previous level
  let off = false;

  function set(scale) {
    if (scale === current) return;
    current = scale;
    apply(scale);
  }

  function rest() {
    times = [];
    set(1);
  }

  return {
    /** @param {number} ms Time since the previous frame of an ongoing movement */
    frame(ms) {
      if (off) return;
      clearTimeout(timer);
      timer = window.setTimeout(rest, REST_MS);
      times.push(ms);
      if (times.length < 3) return;
      set(LEVELS[level]);
      if (times.length < WINDOW) return;
      // The median: a single hiccup (a model being decoded) says nothing about the graphics chip.
      const median = [...times].sort((a, b) => a - b)[WINDOW >> 1];
      times = times.slice(-3);
      if (median <= SLOW_MS) return;
      if (level < LEVELS.length - 1) {
        before = Math.min(before, median);
        level += 1;
      } else if (median > before * 0.9) {
        // A quarter of the pixels and no faster: something else sets the pace, such as the battery saver's 30 Hz.
        off = true;
        rest();
      }
    },
    get scale() { return current; },
    dispose() { clearTimeout(timer); },
  };
}
