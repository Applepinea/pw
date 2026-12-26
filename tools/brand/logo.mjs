// Usage: node tools/brand/logo.mjs
// Turns the logo exports in assets-src/brand/ (thousands of short lines) into a few curves: src/ui/logo-art.js and
// public/favicon.svg. Prints how far the result is from the original, pixel by pixel.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const csa = readFileSync('assets-src/brand/csa_p0_us_snes_spin_trans_currentcolor.svg', 'utf8');
const icon = readFileSync('assets-src/brand/v1c_a_icon_light_900dps.svg', 'utf8');
const paths = (svg) => [...svg.matchAll(/ d="([^"]*)"/g)].map((m) => m[1]);

/** Corner points of every closed outline; curves are sampled. */
function outlines(d) {
  const out = [];
  let list = [];
  let at = [0, 0];
  for (const [, cmd, rest] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) || []).map(Number);
    if (cmd === 'M') { list = [at = [n[0], n[1]]]; out.push(list); }
    if (cmd === 'L') for (let i = 0; i < n.length; i += 2) list.push(at = [n[i], n[i + 1]]);
    if (cmd === 'C') {
      for (let i = 0; i < n.length; i += 6) {
        const c = [at, [n[i], n[i + 1]], [n[i + 2], n[i + 3]], [n[i + 4], n[i + 5]]];
        for (let k = 1; k <= 4; k += 1) list.push(bezier(c, k / 4));
        at = c[3];
      }
    }
  }
  return out;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const len = (a) => Math.hypot(...a);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const bezier = (c, t) => {
  const [a, b, d, e] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
  return [0, 1].map((k) => a * c[0][k] + b * c[1][k] + d * c[2][k] + e * c[3][k]);
};

/** Cubic curves through a run of points (Schneider's method). */
function fit(p, t0, t1, tol) {
  const last = p.length - 1;
  const chord = len(sub(p[last], p[0]));
  if (last < 2) return [[p[0], add(p[0], t0, chord / 3), add(p[last], t1, chord / 3), p[last]]];
  const u = [0];
  for (let i = 1; i <= last; i += 1) u.push(u[i - 1] + len(sub(p[i], p[i - 1])));
  for (let i = 0; i <= last; i += 1) u[i] /= u.at(-1) || 1;
  let worst = 0;
  let split = last >> 1;
  for (let round = 0; round < 24; round += 1) {
    let [a, b, d, x, y] = [0, 0, 0, 0, 0];
    u.forEach((t, i) => {
      const [b0, b1, b2, b3] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      const [v, w] = [[t0[0] * b1, t0[1] * b1], [t1[0] * b2, t1[1] * b2]];
      const r = sub(p[i], add(add([0, 0], p[0], b0 + b1), p[last], b2 + b3));
      a += dot(v, v); b += dot(v, w); d += dot(w, w); x += dot(v, r); y += dot(w, r);
    });
    const det = a * d - b * b;
    let [l, m] = [(x * d - y * b) / det, (a * y - b * x) / det];
    if (!(l > chord * 1e-3 && m > chord * 1e-3)) l = m = chord / 3;
    const c = [p[0], add(p[0], t0, l), add(p[last], t1, m), p[last]];
    worst = 0;
    p.forEach((q, i) => { const e = len(sub(bezier(c, u[i]), q)); if (e > worst) { worst = e; split = i; } });
    if (worst < tol) return [c];
    if (worst > tol * 12) break;
    p.forEach((q, i) => { // Newton: the nearest point on the curve
      const t = u[i];
      const e = sub(bezier(c, t), q);
      const d1 = [0, 1].map((k) => 3 * ((1 - t) ** 2 * (c[1][k] - c[0][k]) + 2 * t * (1 - t) * (c[2][k] - c[1][k]) + t * t * (c[3][k] - c[2][k])));
      const d2 = [0, 1].map((k) => 6 * ((1 - t) * (c[2][k] - 2 * c[1][k] + c[0][k]) + t * (c[3][k] - 2 * c[2][k] + c[1][k])));
      const s = dot(d1, d1) + dot(e, d2);
      if (s) u[i] = Math.min(1, Math.max(0, t - dot(e, d1) / s));
    });
  }
  split = Math.min(last - 1, Math.max(1, split));
  const mid = unit(sub(p[Math.max(0, split - 2)], p[Math.min(last, split + 2)]));
  return [...fit(p.slice(0, split + 1), t0, mid, tol), ...fit(p.slice(split), [-mid[0], -mid[1]], t1, tol)];
}

/** @param {(p: number[]) => number[]} map @param {number} tol in the units of the result */
function simplify(d, map, tol, digits) {
  const f = (v) => String(Number(v.toFixed(digits)));
  return outlines(d).map((raw) => {
    let p = raw.map(map).filter((q, i, all) => !i || len(sub(q, all[i - 1])) > 1e-6);
    while (len(sub(p[0], p.at(-1))) < 1e-6) p.pop();
    const size = Math.max(...p.map((q) => len(sub(q, p[0]))));
    const reach = size * 0.012;
    // Long straight edges have no points in between; give them some.
    p = p.flatMap((q, i) => {
      const step = sub(p[(i + 1) % p.length], q);
      const parts = Math.max(1, Math.ceil(len(step) / (reach / 4)));
      return Array.from({ length: parts }, (_, k) => add(q, step, k / parts));
    });
    const n = p.length;
    // Corners: the direction changes sharply over a short stretch.
    const dir = (i, way) => { let k = i; let s = 0; while (s < reach) { const j = (k + way + n) % n; s += len(sub(p[j], p[k])); k = j; } return unit(sub(p[k], p[i])); };
    const turn = p.map((_, i) => Math.acos(Math.max(-1, Math.min(1, -dot(dir(i, 1), dir(i, -1))))));
    const corners = turn.map((t, i) => i).filter((i) => {
      if (turn[i] < 0.42) return false;
      for (let k = 1, s = 0; s < reach; k += 1) {
        const [a, b] = [(i + k) % n, (i - k + n) % n];
        s += len(sub(p[a], p[(a - 1 + n) % n]));
        if (turn[a] > turn[i] || turn[b] >= turn[i]) return false;
      }
      return true;
    });
    if (!corners.length) corners.push(0);
    let text = `M${p[corners[0]].map(f).join(' ')}`;
    corners.forEach((from, k) => {
      const to = corners[(k + 1) % corners.length];
      const run = [];
      for (let i = from; ; i = (i + 1) % n) { run.push(p[i]); if (i === to && run.length > 1) break; }
      const straight = run.every((q) => { const e = sub(run.at(-1), run[0]); const l = len(e); return l > 1e-6 && Math.abs((q[0] - run[0][0]) * e[1] - (q[1] - run[0][1]) * e[0]) / l < tol; });
      if (straight) { text += `L${run.at(-1).map(f).join(' ')}`; return; }
      const near = Math.min(3, run.length - 1);
      const smooth = corners.length === 1 && turn[from] < 0.42; // a closed curve without corners
      const t0 = smooth ? unit(sub(p[(from + 2) % n], p[(from - 2 + n) % n])) : unit(sub(run[near], run[0]));
      const t1 = smooth ? [-t0[0], -t0[1]] : unit(sub(run.at(-1 - near), run.at(-1)));
      for (const c of fit(run, t0, t1, tol)) text += `C${c.slice(1).flat().map(f).join(' ')}`;
    });
    return `${text}Z`;
  }).join('');
}

const [frame, core, ball] = paths(csa);
const same = (q) => q;
const local = (k) => (q) => [(q[0] - 652) * k, (q[1] - 904) * k];
const art = {
  frame: simplify(frame, same, 0.025, 2),
  core: simplify(core, same, 0.025, 2),
  ball: simplify(ball, local(0.005368 * 10), 0.06, 1), // ten times as large, for shorter numbers
};
const swirl = simplify(paths(icon)[1], local(0.010302), 0.02, 2);
const R = 9.4;
art.iconBall = `M${R} 0A${R} ${R} 0 1 1 ${-R} 0A${R} ${R} 0 1 1 ${R} 0Z${swirl}`;
// The letter: a mitred stroke in the original, cut off at the foot; the ring around the ball stays clear.
art.iconLetter = 'M60 26.7L76.9 73.3H67.75L60 51.92L52.25 73.3H43.1Z';

const logo = `<svg class="logo-art" viewBox="15 24 94 52" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${art.frame}"/><path fill="#aaa7e1" d="${art.core}"/><g transform="translate(89.5 59.3) scale(.1)"><path class="logo-ball" fill="#573795" fill-rule="evenodd" d="${art.ball}"/></g></svg>`;
const mark = (color) => `<path fill="${color}" mask="url(#gap)" d="${art.iconLetter}"/><g transform="translate(60 57)"><path class="mark-ball" fill="#ff5a1f" fill-rule="evenodd" d="${art.iconBall}"/></g>`;
const gap = '<mask id="gap" maskUnits="userSpaceOnUse" x="40" y="20" width="40" height="60"><path fill="#fff" d="M40 20h40v60H40z"/><circle cx="60" cy="57" r="11.1"/></mask>';
const markSvg = `<svg class="mark" viewBox="42 26 36 48" aria-hidden="true">${gap}${mark('currentColor')}</svg>`;

writeFileSync('src/ui/logo-art.js', `// Made by tools/brand/logo.mjs from assets-src/brand/. The letters take the text colour.\nexport const LOGO = '${logo}';\n`);
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="36 26 48 48"><style>.a{fill:#000}@media(prefers-color-scheme:dark){.a{fill:#fff}}</style>${gap}${mark('#000').replace('fill="#000"', 'class="a"')}</svg>\n`);
// index.html shows the loading mark before any script has arrived.
const html = readFileSync('index.html', 'utf8');
writeFileSync('index.html', html.replace(/<!--mark-->[\s\S]*?<!--\/mark-->/, `<!--mark-->${markSvg}<!--/mark-->`));
console.log(`logo ${logo.length} bytes, loading mark ${markSvg.length} bytes`);

// Compare with the originals
const W = 2400;
const draw = (svg) => sharp(Buffer.from(svg), { density: 72 * 20 }).resize(W, W * 100 / 120, { fit: 'fill' }).flatten({ background: '#fff' }).raw().toBuffer();
const whole = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 100" width="120" height="100" color="#000">${inner}</svg>`;
const still = (svg) => svg.replace(/<animateTransform[^>]*\/>/g, '').replace('viewBox="0 0 120 100"', 'viewBox="0 0 120 100" width="120" height="100" color="#000"');
const inner = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, '');
for (const [name, a, b] of [
  ['logo', still(csa), whole(inner(logo))],
  ['icon', still(icon), whole(`<g transform="translate(-27 -22.5) scale(1.45)">${inner(markSvg)}</g>`)],
]) {
  const [x, y] = await Promise.all([draw(a), draw(b)]);
  let off = 0;
  for (let i = 0; i < x.length; i += 3) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 380) off += 1;
  console.log(`${name}: ${off} of ${x.length / 3} pixels differ at ${W} px`);
  await sharp({ create: { width: W, height: W * 100 / 120, channels: 3, background: '#fff' } }).composite([{ input: await sharp(y, { raw: { width: W, height: W * 100 / 120, channels: 3 } }).png().toBuffer() }]).jpeg().toFile(`.tmp/${name}-new.jpg`);
}
