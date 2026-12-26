/**
 * Stand-ins until there are photos: nine quiet compositions of light and tone, drawn as SVG.
 * Only tools/content/photos.mjs reads this file. It writes them into photos.json, and drops them once there are photos.
 */
const INK = '#1e1e1d';

const svg = (w, h, defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`;
/** A gradient; `dir` = "x1 y1 x2 y2" in shares of the shape. Stops: colour, or [share, colour, opacity]. */
const line = (id, dir, ...stops) => {
  const [x1, y1, x2, y2] = dir.split(' ');
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${colours(stops)}</linearGradient>`;
};
const round = (id, cx, cy, r, ...stops) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${colours(stops)}</radialGradient>`;
const colours = (stops) => stops.map((s, i) => {
  const [at, colour, alpha = 1] = Array.isArray(s) ? s : [i / (stops.length - 1), s];
  return `<stop offset="${at.toFixed(2)}" stop-color="${colour}"${alpha < 1 ? ` stop-opacity="${alpha}"` : ''}/>`;
}).join('');
const all = (w, h, fill) => `<path fill="${fill}" d="M0 0H${w}V${h}H0z"/>`;
const area = (fill, d, rest = '') => `<path fill="${fill}" d="${d}"${rest}/>`;
/** A shape with a soft edge, as light has: the same outline again and again, a little wider and fainter each time. */
const soft = (colour, d, width, alpha, n = 7) => `<g fill="${colour}" stroke="${colour}" stroke-linejoin="round" opacity="${alpha}">${
  Array.from({ length: n }, (_, i) => `<path d="${d}" stroke-width="${Math.round((width * (n - i)) / n)}" opacity="${(1 / (n - i * 0.86)).toFixed(2)}"/>`).join('')}</g>`;

/** Late light through a window, on the wall and across the floor */
function windowLight() {
  const pane = (x, y) => `M${x} ${y}l250 -96v420l-250 96z`;
  return svg(1600, 2000,
    line('w', '0 0 1 0.6', '#8f8b83', '#6e6b65', '#4b4946') + line('f', '0 0 1 0.2', '#4a4845', '#2f2e2c')
      + line('b', '0 0 0 1', [0, INK, 0.55], [1, INK, 0]),
    all(1600, 2000, 'url(#w)') + area('url(#f)', 'M0 1560L1600 1430V2000H0z') + area('url(#b)', 'M0 1560L1600 1430V1480L0 1612z')
      + [pane(520, 470), pane(806, 360), pane(520, 930), pane(806, 820)].map((d) => soft('#efe8d8', d, 34, 0.8)).join('')
      + soft('#e9e1d0', 'M700 1720l520 -44l210 190l-600 66z', 40, 0.5)
      + area('#262523', 'M0 1546L1600 1416V1434L0 1566z', ' opacity=".7"'));
}

/** The sea, and the sun behind haze */
function horizon() {
  const glints = Array.from({ length: 34 }, (_, i) => {
    const y = 1008 + i * i * 0.46;
    const half = 34 + ((i * 53) % 97) * (0.5 + i / 40);
    const x = 1560 + (((i * 71) % 100) - 50) * (0.5 + i / 9);
    return `<path stroke-width="${(1.2 + i * 0.2).toFixed(1)}" opacity="${(0.6 - i * 0.015).toFixed(2)}" d="M${Math.round(x - half)} ${Math.round(y)}H${Math.round(x + half)}"/>`;
  }).join('');
  return svg(2400, 1600,
    line('s', '0 0 0 1', '#9aa3a6', '#c3c5c0', '#e6e0d3') + line('m', '0 0 0 1', '#a3a7a4', '#6d777b', '#3c4549')
      + round('g', 0.65, 0.98, 0.62, [0, '#fff8e6', 0.95], [0.4, '#f6ead2', 0.4], [1, '#f6ead2', 0])
      + round('q', 0.5, 0, 0.5, [0, '#f7efdd', 0.8], [0.45, '#e8dfcc', 0.24], [1, '#e8dfcc', 0]),
    `<path fill="url(#s)" d="M0 0H2400V1002H0z"/><path fill="url(#g)" d="M0 0H2400V1002H0z"/><path fill="url(#m)" d="M0 1000H2400V1600H0z"/><path fill="url(#q)" d="M900 1000H2220V1600H900z"/>`
      + `<g stroke="#f7efdd" stroke-linecap="round">${glints}</g>`);
}

/** Stairs going up into the light */
function stairs() {
  const [n, w, h] = [9, 176, 150];
  const steps = Array.from({ length: n }, (_, i) => {
    const [x, y] = [i * w, 1790 - i * h];
    return area('#e4dfd3', `M${x} ${y}H1600V${y + 26}H${x}z`, ` opacity="${(0.62 + i * 0.045).toFixed(2)}"`)
      + area(`url(#r)`, `M${x} ${y + 26}H1600V${y + h}H${x}z`, ` opacity="${(1 - i * 0.05).toFixed(2)}"`);
  }).join('');
  return svg(1600, 2000,
    line('w', '1 0 0 1', '#d9d4c8', '#aaa69c', '#77746e') + line('r', '0 0 1 0', '#34332f', '#55534e', '#7b7871')
      + line('d', '0 1 1 0', [0, INK, 0.6], [0.55, INK, 0]),
    all(1600, 2000, 'url(#w)') + steps + area('#34332f', 'M0 1940H1600V2000H0z') + all(1600, 2000, 'url(#d)'));
}

/** Ridge behind ridge, in mist */
function ridges() {
  const hills = [
    ['M0 720C320 640 520 560 800 600S1290 760 1560 690S2210 520 2560 610V1440H0z', '#b9bdb9', '#d6d6cf'],
    ['M0 840C260 850 470 700 760 730S1220 900 1500 850S2130 720 2560 790V1440H0z', '#979d9b', '#c6c8c2'],
    ['M0 960C380 900 620 980 900 940S1420 820 1760 900S2310 1010 2560 930V1440H0z', '#717978', '#aeb2ad'],
    ['M0 1130C300 1060 560 1010 860 1090S1500 1190 1820 1110S2380 1060 2560 1120V1440H0z', '#4b5353', '#868c89'],
    ['M0 1290C420 1200 780 1260 1180 1300S2080 1240 2560 1310V1440H0z', '#2a2f2f', '#4e5554'],
  ];
  return svg(2560, 1440,
    line('s', '0 0 0 1', '#c5c7c3', '#e7e3d9', '#ddd9cf') + hills.map(([, a, b], i) => line(`h${i}`, '0 0 0 1', a, [0.45, b], b)).join(''),
    all(2560, 1440, 'url(#s)') + hills.map(([d], i) => area(`url(#h${i})`, d)).join(''));
}

/** A round opening in a dark room, and the light it throws */
function opening() {
  const ring = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} -14 1 0 ${rx * 2} 0a${rx} ${ry} -14 1 0 ${-rx * 2} 0z`;
  return svg(1600, 1600,
    line('w', '0 0 1 1', '#3a3936', '#262523', '#191918') + line('o', '0 0 1 1', '#f6f0e2', '#cfd1cc')
      + round('g', 0.36, 0.33, 0.6, [0, '#d8d0bd', 0.5], [0.5, '#8a857a', 0.16], [1, '#8a857a', 0]),
    all(1600, 1600, 'url(#w)') + all(1600, 1600, 'url(#g)') + `<circle cx="570" cy="530" r="286" fill="#141413"/><circle cx="582" cy="540" r="272" fill="url(#o)"/>`
      + soft('#cfc6b2', ring(1010, 1230, 236, 118), 46, 0.5));
}

/** The edge of a tall building, one side in the sun */
function corner() {
  const floors = Array.from({ length: 17 }, (_, i) => {
    const y = 250 + i * 118;
    return `<path d="M820 ${y}L1600 ${Math.round(y + 250 - i * 27)}" stroke="#8f8a7f"/><path d="M820 ${y}L250 ${Math.round(y + 190 - i * 21)}" stroke="#201f1e"/>`;
  }).join('');
  return svg(1600, 2000,
    line('s', '0 0 0 1', '#8b989e', '#b9c0bf', '#d9d8cf') + line('l', '0 0 1 0.3', '#f1ebdc', '#d3ccbc') + line('d', '1 0 0 0.4', '#33322f', '#54524d'),
    all(1600, 2000, 'url(#s)') + area('url(#l)', 'M820 170L1600 420V2000H820z') + area('url(#d)', 'M820 170L250 360V2000H820z')
      + `<g stroke-width="7" opacity=".55">${floors}</g>`);
}

/** Dunes, half in the shade */
function dunes() {
  return svg(2400, 1600,
    line('s', '0 0 0 1', '#b4b6b1', '#dcd8cc') + line('a', '0 0 1 0.6', '#e9e0cc', '#cfc2a8') + line('b', '0.2 0 0.7 1', '#6b655a', '#46423b', '#6f695e')
      + line('c', '0 0 1 0', '#f0e8d6', '#d8ccb3', '#b8ac94') + line('e', '0 0 0.4 1', '#59544b', '#37342f'),
    all(2400, 1600, 'url(#s)') + area('url(#a)', 'M0 760C420 640 760 560 1120 600S1980 800 2400 700V1600H0z')
      + area('url(#b)', 'M1120 600C1420 640 1560 760 1500 900S1130 1090 1010 1250S1100 1500 1180 1600H2400V700C2060 790 1500 640 1120 600z')
      + area('url(#c)', 'M2400 930C2080 900 1800 1010 1610 1160S1330 1470 1300 1600H2400z')
      + area('url(#e)', 'M0 1180C260 1130 520 1200 700 1330S900 1530 930 1600H0z'));
}

/** A drawn curtain with the day behind it */
function curtain() {
  const folds = Array.from({ length: 13 }, (_, i) => {
    const x = i * 124 - 10 + ((i * 47) % 40);
    const w = 78 + ((i * 31) % 52);
    return `<path fill="url(#f)" opacity="${(0.5 + ((i * 29) % 40) / 100).toFixed(2)}" d="M${x} 0H${x + w}C${x + w + 14} 700 ${x + w - 18} 1300 ${x + w + 6} 1820H${x - 8}C${x + 16} 1200 ${x - 14} 600 ${x} 0z"/>`;
  }).join('');
  return svg(1600, 2000,
    line('w', '0 0 1 0', '#87847c', '#e8e2d4', '#f3eee1', '#b9b4a8', '#6b6862') + line('f', '0 0 1 0', [0, '#4e4b46', 0], [0.62, '#4e4b46', 0.55], [0.8, '#37352f', 0.7], [1, '#4e4b46', 0])
      + line('g', '0 0 0 1', '#3f3d39', '#282725') + round('p', 0.45, 0, 0.6, [0, '#d9d1be', 0.5], [1, '#d9d1be', 0]),
    all(1600, 2000, 'url(#w)') + folds + area('url(#g)', 'M0 1812H1600V2000H0z') + area('url(#p)', 'M0 1812H1600V2000H0z'));
}

/** Posts in still water, in fog */
function posts() {
  const row = [[300, 560, 34], [560, 640, 26], [764, 694, 20], [922, 732, 15], [1046, 758, 11], [1144, 776, 8], [1222, 790, 6]];
  return svg(1600, 1600,
    line('s', '0 0 0 1', '#a9afae', '#c9cbc6', '#c3c5c0', '#8f9694') + line('p', '0 0 0 1', '#3a3c3b', '#232424') + line('r', '0 0 0 1', [0, '#3a3c3b', 0.62], [1, '#3a3c3b', 0]),
    all(1600, 1600, 'url(#s)') + row.map(([x, top, w], i) => {
      const base = 1010 - (top - 560) * 0.86;
      const tall = base - top;
      const fade = (1 - i * 0.1).toFixed(2);
      return `<g opacity="${fade}"><path fill="url(#p)" d="M${x} ${top}h${w}v${tall.toFixed(0)}h${-w}z"/><path fill="url(#r)" d="M${x} ${(base + 4).toFixed(0)}h${w}v${(tall * 0.92).toFixed(0)}h${-w}z"/></g>`;
    }).join(''));
}

/** @type {[() => string, number, number, string][]} picture, width, height, main colour */
const LIST = [
  [windowLight, 1600, 2000, '#6b6862'],
  [horizon, 2400, 1600, '#b9bbb5'],
  [stairs, 1600, 2000, '#8f8b82'],
  [ridges, 2560, 1440, '#a9ada8'],
  [opening, 1600, 1600, '#33322f'],
  [corner, 1600, 2000, '#a5a49c'],
  [dunes, 2400, 1600, '#9d9483'],
  [curtain, 1600, 2000, '#a39f94'],
  [posts, 1600, 1600, '#b9bcb8'],
];

export const samples = () => LIST.map(([draw, width, height, color], i) => ({
  id: `sample-${i + 1}`, width, height, color, sample: true, src: `data:image/svg+xml,${encodeURIComponent(draw()).replace(/%20/g, ' ').replace(/%22/g, "'").replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%2C/g, ',')}`,
}));
