/**
 * The picture on the wheel's display, laid out like McLaren's own (2025 qualifying and 2026 race pages).
 * Only draws; what the numbers are and when they change is in f1.js.
 */
export const DASH_W = 384;
export const DASH_H = 228;
export const PAGES = ['RACE', 'QUALI', 'SETUP'];

const FONT = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif';
const WHITE = '#e9ecee';
const GREEN = '#6fbf5a';
const GAPS = [['VER', '7.52'], ['HAM', '4.31'], ['LEC', '2.77'], ['ANT', '3.68'], ['PIA', '8.24']];

/** Lamp-like status boxes, in the order they stack up. */
const TAGS = [['drs', 'DRS', '#3ecf5e'], ['overtake', 'OT', '#f5d94e'], ['limiter', 'PIT', '#f2f2f2'], ['acs', 'ACS', '#9fd3ea']];

function text(g, s, x, y, size, { color = WHITE, align = 'left', weight = 400 } = {}) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillText(s, x, y);
}

/** A bar of stacked cells, filled from the bottom. */
function cells(g, x, y, w, h, count, lit, color) {
  const step = h / count;
  for (let i = 0; i < count; i += 1) {
    const top = y + h - (i + 1) * step;
    if (i < lit) {
      g.fillStyle = color;
      g.fillRect(x, top, w, step - 1);
    }
    g.strokeStyle = '#5b6066';
    g.lineWidth = 0.7;
    g.strokeRect(x, top, w, step);
  }
}

const gearName = (gear) => (gear < 0 ? 'R' : gear === 0 ? 'N' : String(gear));

function header(g, s) {
  text(g, '1:40.825', 30, 24, 23);
  text(g, `${s.brake.toFixed(1)}  +${s.brakeOffset.toFixed(1)}`, 31, 52, 16);
  text(g, s.delta, 346, 24, 23, { color: GREEN, align: 'right' });
  text(g, 'kph', 346, 53, 13, { align: 'right' });
  text(g, String(s.speed), 319, 52, 18, { align: 'right' });
  cells(g, 356, 7, 20, 205, 15, s.charge, s.page === 1 ? GREEN : WHITE);
  // The hybrid motor: to the right it pushes, to the left it charges, gone when it does neither.
  if (s.motor) {
    g.fillStyle = WHITE;
    g.fillRect(s.motor > 0 ? 193 : 193 - 58 * -s.motor, 14, 58 * Math.abs(s.motor), 8);
  }
}

function tags(g, s) {
  let x = 31;
  for (const [key, label, color] of TAGS) {
    if (!s[key]) continue;
    g.fillStyle = color;
    g.fillRect(x, 95, 30, 16);
    text(g, label, x + 15, 103.5, 12, { color: '#0c0f14', align: 'center', weight: 700 });
    x += 33;
  }
}

function racePage(g, s) {
  header(g, s);
  text(g, '12/57', 31, 79, 16);
  cells(g, 12, 115, 16, 97, 7, 5, '#6b664c');
  tags(g, s);
  text(g, gearName(s.gear), 193, 77, 90, { align: 'center' });
  g.fillStyle = '#c96f4d';
  g.fillRect(135, 121, 117, 7);
  for (const [t, x, y] of [['86', 146, 147], ['88', 241, 147], ['91', 146, 193], ['95', 241, 193]]) text(g, t, x, y, 17, { align: 'center' });
  // The car from above: front wing, axle, rear wheels
  g.fillStyle = WHITE;
  g.fillRect(182, 140, 23, 7);
  g.fillRect(189, 147, 9, 45);
  g.fillRect(182, 190, 23, 6);
  for (const x of [163, 209]) {
    g.beginPath();
    g.roundRect(x, 180, 14, 19, 3);
    g.fill();
  }
  GAPS.forEach(([who, gap], i) => {
    const y = 108 + i * 24;
    text(g, who, 275, y, 15);
    text(g, gap, 346, y, 15, { align: 'right' });
  });
  g.fillStyle = WHITE;
  g.fillRect(275, 143.5, 71, 1);
}

function qualiPage(g, s) {
  header(g, s);
  g.strokeStyle = WHITE;
  g.lineWidth = 1;
  g.strokeRect(12, 68, 96, 24);
  text(g, '14 / 57', 60, 81, 17, { align: 'center' });
  tags(g, s);
  text(g, gearName(s.gear), 193, 77, 90, { align: 'center', color: GREEN });
  g.fillStyle = '#9dbbd6';
  g.fillRect(139, 128, 52, 26);
  for (const [t, x, y, color] of [['76', 165, 142, '#0c0f14'], ['80', 222, 142], ['87', 165, 180], ['92', 222, 180]]) {
    text(g, t, x, y, 23, { align: 'center', color });
  }
}

function setupPage(g, s) {
  text(g, 'SETUP', 20, 24, 20, { weight: 700 });
  text(g, gearName(s.gear), 364, 24, 26, { align: 'right' });
  g.fillStyle = '#5b6066';
  g.fillRect(20, 40, 344, 1);
  s.setup.forEach(([name, value, color], i) => {
    const x = i % 2 ? 202 : 20;
    const y = 58 + Math.floor(i / 2) * 34;
    g.fillStyle = color;
    g.fillRect(x, y - 9, 4, 18);
    text(g, name, x + 11, y + 1, 14, { color: '#aeb5bc' });
    text(g, String(value), x + 158, y + 1, 19, { align: 'right', weight: 700 });
  });
}

/** What a control says while it is used: a box in its own colour below the gear, over whole blocks of the page. */
function popup(g, wide, { title, value, note, color = WHITE, bar }) {
  const dark = '#0c0f14';
  const [x, w] = wide ? [12, 360] : [33, 236];
  const mid = x + w / 2;
  g.fillStyle = dark;
  g.fillRect(x - 3, 111, w + 6, 107);
  g.fillStyle = color;
  g.fillRect(x, 114, w, 100);
  text(g, title, mid, 130, 18, { color: dark, align: 'center', weight: 700 });
  const extra = note || bar !== undefined;
  const size = value.length > 8 ? 34 : value.length > 5 ? 42 : extra ? 48 : 60;
  text(g, value, mid, extra ? 167 : 176, size, { color: dark, align: 'center', weight: 700 });
  if (note) text(g, note, mid, 201, 13, { color: dark, align: 'center', weight: 700 });
  if (bar !== undefined) {
    g.strokeStyle = dark;
    g.lineWidth = 2;
    g.strokeRect(mid - 100, 194, 200, 12);
    g.fillStyle = dark;
    g.fillRect(mid - 100, 194, 200 * bar, 12);
  }
}

/** How loud the recording is over its length, 0 to 9. */
const VOICE = [...'0288797275887456311122111111222232222211116866735476424321111100'].map((d) => d / 9);
export const RADIO_RED = '#ef1a2d';

/** Share of the loudest moment at time t (0 to 1) of the recording */
export const voiceAt = (t) => VOICE[Math.min(VOICE.length - 1, Math.floor(t * VOICE.length))];

/** The easter egg: a team radio message, as on television. */
function radioPage(g, t) {
  g.fillStyle = RADIO_RED;
  g.fillRect(24, 26, 74, 74);
  text(g, '16', 61, 66, 54, { color: '#0c0f14', align: 'center', weight: 700 });
  text(g, 'CHARLES LECLERC', 112, 47, 25, { weight: 700 });
  text(g, 'FERRARI', 113, 83, 20, { color: '#ffe100', weight: 700 });
  g.fillStyle = '#5b6066';
  g.fillRect(24, 114, 336, 1);
  const step = 336 / VOICE.length;
  VOICE.forEach((v, i) => {
    const h = 3 + v * 66;
    g.fillStyle = i / VOICE.length < t ? RADIO_RED : '#4a5057';
    g.fillRect(24 + i * step, 166 - h / 2, step - 1.6, h);
  });
}

export function drawDash(g, s) {
  g.textBaseline = 'middle';
  g.globalAlpha = s.light;
  if (s.radio !== null) radioPage(g, s.radio);
  else [racePage, qualiPage, setupPage][s.page](g, s);
  if (s.popup && s.radio === null) popup(g, s.page === 2, s.popup);
  g.globalAlpha = 1;
}
