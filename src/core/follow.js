/**
 * Moves a value smoothly after one that jumps. An iPhone reports the scroll position only about ten times a second
 * while the finger is down, and every frame once it lets go; drawn as reported, the first looks like 10 fps.
 * A critically damped spring fills the gaps. It learns how far apart the reports are: close together, it all but
 * sticks to the finger; far apart, it takes about one gap longer.
 */
const LAG = [0.03, 0.11]; // seconds behind, at the least and at the most
const PAUSE_MS = 200; // longer than this between two reports is a stop, not a slow report
const DONE = 2e-4;

export function createFollow() {
  let gap = 50; // ms between reports, running average; kept for the next movement
  let reportedAt = 0;
  let speed = 0;
  let target = 0;
  let value = 0;

  return {
    get value() { return value; },
    get target() { return target; },
    /** @param {number} next @param {number} now ms */
    aim(next, now) {
      if (next === target) return;
      target = next;
      const since = now - reportedAt;
      reportedAt = now;
      if (since < PAUSE_MS) gap += (since - gap) * 0.4;
    },
    jump(to) {
      target = to;
      value = to;
      speed = 0;
    },
    /**
     * @param {number} dt seconds
     * @param {number} floor The value may not stay below this
     * @param {number} most Units per second it may go at most
     * @returns {boolean} still moving
     */
    step(dt, floor = -Infinity, most = Infinity) {
      const omega = 2 / Math.min(LAG[1], Math.max(LAG[0], gap / 1000));
      const off = value - target;
      const push = (speed + omega * off) * dt;
      const fade = Math.exp(-omega * dt); // exact solution, so frame rate does not matter
      const from = value;
      speed = (speed - omega * push) * fade;
      value = target + (off + push) * fade;
      if (Math.abs(value - from) > most * dt) {
        speed = most * Math.sign(value - from);
        value = from + speed * dt;
      }
      if (value < floor) {
        value = floor;
        speed = 0;
      }
      // Never past the target: beyond the end there is nothing to show.
      if ((value - target) * off < 0) {
        value = target;
        speed = 0;
      }
      if (Math.abs(value - target) > DONE || Math.abs(speed) > DONE * omega) return true;
      value = target;
      speed = 0;
      return false;
    },
  };
}
