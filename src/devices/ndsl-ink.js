/**
 * Ink for the library: splats, drips and halftone as path data, for the DS's screens and for its page. The shapes come
 * from a seed, so each always looks the same.
 */
const dice = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const f = (v) => Math.round(v * 10) / 10;
const circle = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;

/** A closed line that runs smoothly through all points. */
function smooth(p) {
  const at = (i) => p[(i + p.length) % p.length];
  return `M${f(p[0][0])} ${f(p[0][1])}${p.map((b, i) => {
    const [a, c, d] = [at(i - 1), at(i + 1), at(i + 2)];
    return `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]].map(f).join(' ')}`;
  }).join('')}Z`;
}

/** Ink that has hit something: a body around the origin, arms that end in drops, and drops that came off. r: how far it reaches at most. body: how much of that is the body */
export function splat(seed, r = 100, arms = 11, body = 0.52) {
  const roll = dice(seed);
  const points = [];
  let off = '';
  for (let i = 0; i < arms; i += 1) {
    const a = ((i + (roll() - 0.5) * 0.6) / arms) * Math.PI * 2;
    const [x, y] = [Math.cos(a), Math.sin(a)];
    const reach = r * (body + 0.08 + (0.92 - body) * roll() ** 1.4);
    const w = r * (0.045 + 0.05 * roll());
    const put = (along, across) => points.push([x * along - y * across, y * along + x * across]);
    const long = reach > r * (body + 0.18);
    put(r * body, -r * 0.1);
    if (long) { put((r * body + reach) * 0.5, -w * 0.6); put(reach - w, -w); }
    put(reach, 0);
    if (long) { put(reach - w, w); put((r * body + reach) * 0.5, w * 0.6); }
    put(r * body, r * 0.1);
    if (roll() > 0.5 && reach < r * 0.86) {
      const drop = w * (0.35 + 0.45 * roll());
      const far = Math.min(reach + w * 2.6, r - drop);
      off += circle(x * far, y * far, drop);
    }
  }
  return smooth(points) + off;
}

/** The rest of a path that has got to (x0, y0): on to (x1, y1), with ink running down on the way. */
export function drips(seed, x0, y0, x1, y1, size) {
  const roll = dice(seed);
  const dir = Math.sign(x1 - x0);
  const y = (x) => y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
  let [x, d] = [x0, ''];
  for (;;) {
    const r = size * (0.14 + 0.2 * roll());
    const long = size * (0.35 + 1.9 * roll() ** 2.2);
    const neck = r * 1.1;
    const at = [x + dir * size * (0.35 + 1.5 * roll())];
    for (const by of [neck, 2 * r, neck]) at.push(at.at(-1) + dir * by);
    const [a, b, c, e] = at;
    if ((x1 - e) * dir < 0) return `${d}L${f(x1)} ${f(y1)}`;
    d += `L${f(a)} ${f(y(a))}Q${f(b)} ${f(y(a))} ${f(b)} ${f(y(a) + neck)}V${f(y(b) + long)}A${f(r)} ${f(r)} 0 0 ${dir > 0 ? 0 : 1} ${f(c)} ${f(y(b) + long)}V${f(y(e) + neck)}Q${f(c)} ${f(y(e))} ${f(e)} ${f(y(e))}`;
    x = e;
  }
}

/** The same without drips: an edge that only wavers. */
export function waves(seed, x0, y0, x1, y1, size) {
  const roll = dice(seed);
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / size));
  const [nx, ny] = [(y0 - y1), (x1 - x0)].map((v) => v / Math.hypot(x1 - x0, y1 - y0));
  const bend = Array.from({ length: n }, (_, i) => {
    const [t, by] = [(i + 0.5) / n, (i % 2 ? 1 : -1) * size * (0.12 + 0.24 * roll())];
    return [x0 + (x1 - x0) * t + nx * by, y0 + (y1 - y0) * t + ny * by];
  });
  return bend.map(([x, y], i) => {
    const [a, b] = bend[i + 1] ?? [2 * x1 - x, 2 * y1 - y];
    return `Q${f(x)} ${f(y)} ${f((x + a) / 2)} ${f((y + b) / 2)}`;
  }).join('');
}

/** Printed dots on a field of w x h. size: (x, y), each 0 to 1 => how large the dot is there, 0 to 1 */
export function halftone(w, h, step, size) {
  let d = '';
  for (let row = 0; row * step * 0.5 <= h; row += 1) {
    for (let x = row % 2 ? step / 2 : 0; x <= w; x += step) {
      const y = row * step * 0.5;
      const r = step * 0.5 * Math.min(1, size(x / w, y / h));
      if (r > step * 0.06) d += circle(x, y, r);
    }
  }
  return d;
}
