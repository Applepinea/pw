/**
 * Keeps movement smooth on slow graphics chips: when frames stay slow, the picture is drawn with fewer pixels while
 * things move, and sharp again as soon as they stop.
 *
 * Changing the size makes the browser rebuild the whole canvas, which costs a few frames itself. A phone that is only
 * interrupted now and then (address bar, screen recording) gets worse from it, not better. So: only after a long slow
 * stretch, and only kept if it turns out to help.
 */
const SLOW_MS = 24; // a 60 Hz screen that misses every other frame, roughly
const WINDOW = 45; // frames looked at, over several movements if need be
const SETTLE = 6; // frames after a change that do not count
const GAIN = 0.85; // a lower level has to bring the median down to this share
const LEVELS = [1, 0.7, 0.5]; // share of the full resolution, each about half the pixels of the one before
const REST_MS = 220;

/** @param {(scale: number) => void} apply Called with the share of the full resolution to use from now on */
export function createPace(apply) {
  /** @type {number[]} */
  let times = [];
  let level = 0; // index into LEVELS that movement needs; remembered for the next one
  let current = 1;
  let timer = 0;
  let run = 0; // frames of this movement
  let skip = 0;
  let before = 0; // median at the level above
  let off = false; // as low as it helps

  function set(scale) {
    if (scale === current) return;
    current = scale;
    skip = SETTLE;
    apply(scale);
  }

  function rest() {
    run = 0;
    set(1);
  }

  return {
    /** @param {number} ms Time since the previous frame of an ongoing movement */
    frame(ms) {
      if (off && level === 0) return;
      clearTimeout(timer);
      timer = window.setTimeout(rest, REST_MS);
      run += 1;
      if (run < 3) return;
      set(LEVELS[level]);
      if (off || skip-- > 0) return;
      times.push(ms);
      if (times.length < WINDOW) return;
      // The median: single hiccups (a model being decoded) say nothing about the graphics chip.
      const median = times.sort((a, b) => a - b)[WINDOW >> 1];
      times = [];
      if (before && median > before * GAIN) {
        // Fewer pixels and hardly faster: something else sets the pace, such as the battery saver's 30 Hz.
        off = true;
        level -= 1;
      } else if (median > SLOW_MS && level < LEVELS.length - 1) {
        before = median;
        level += 1;
      } else {
        before = 0;
        off = level > 0; // good enough, stay here
      }
    },
    get scale() { return current; },
    dispose() { clearTimeout(timer); },
  };
}
