/**
 * Scrolls by itself, to the top or into a device. The visitor's own hand always wins.
 * @param {{ addTicker: (fn: (dt: number) => any) => () => void, isStill: () => boolean, onStart?: () => void }} opts
 */
export function createGlide({ addTicker, isStill, onStart }) {
  /** @type {(() => void) | null} */
  let stopTicker = null;
  const put = (top) => window.scrollTo({ top, behavior: 'instant' });

  function stop() {
    stopTicker?.();
    stopTicker = null;
  }

  /** @param {(t: number) => number} path Position at t (0 to 1) */
  function run(path, seconds) {
    stop();
    onStart?.();
    if (isStill()) {
      put(path(1));
      return;
    }
    let t = 0;
    stopTicker = addTicker((dt) => {
      t = Math.min(1, t + dt / seconds);
      put(path(t));
      if (t < 1) return true;
      stopTicker = null;
      return false;
    });
  }

  for (const type of ['wheel', 'touchstart', 'keydown']) window.addEventListener(type, stop, { passive: true });

  return {
    stop,
    /** @param {number} top @param {number} [seconds] */
    to(top, seconds = 0.9) {
      const from = window.scrollY;
      run((t) => from + (top - from) * t * t * (3 - 2 * t), seconds);
    },
    /**
     * Up to the device: quickly through the page, then at an even pace through the camera move.
     * @param {number} enter Scroll distance of the camera move, and of what comes right after it
     * @param {number} [seconds] for all of that
     */
    home(enter, seconds = 1.6) {
      const from = window.scrollY;
      const inPage = Math.max(0, from - enter);
      const [a, b] = [Math.min(0.5, inPage / 3000), 0.5 + ((seconds - 0.5) * Math.min(from, enter)) / enter];
      const start = Math.min(from, enter);
      const speed = Math.min(a ? (2 * inPage * b) / a : 0, 3 * start); // carried over from the first part
      run((t) => {
        const s = t * (a + b);
        if (s < a) return start + inPage * (1 - (s / a) ** 2);
        const u = (s - a) / b;
        return start * (2 * u ** 3 - 3 * u ** 2 + 1) - speed * (u ** 3 - 2 * u ** 2 + u);
      }, a + b);
    },
  };
}
