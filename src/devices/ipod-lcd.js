/**
 * The iPod's black and white LCD: a real 160 x 130 bitmap, one bit per pixel, scaled up without smoothing.
 */
export const LCD_W = 160;
export const LCD_H = 130;
/** With the backlight on the screen is black on white; without it, it has the green of the bare LCD. */
export const LCD = {
  on: { bg: '#cdd1d4', ink: '#1b1d20' },
  off: { bg: '#a3ae8c', ink: '#262c1f' },
};
const FONT = '48px "PW Pixel", "PingFang SC", "Microsoft YaHei", sans-serif'; // four times its size on the LCD
const PAD = 4;
const ROW = 18;
const TOP = 21; // first row; the title and a line are above it
const RIGHT = LCD_W - PAD;

const CHECK = ['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'];

/** @type {Map<string, { width: number, runs: number[][] }>} */
const letters = new Map();
/** @type {CanvasRenderingContext2D | null} */
let desk = null;

/**
 * A letter as rows of whole pixels. Browsers blur small text, each in its own way, until narrow gaps fill up. So every
 * letter is drawn once at four times its size, and only the middle of each of its pixels counts.
 */
function letter(ch) {
  const known = letters.get(ch);
  if (known) return known;
  if (!desk) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    desk = canvas.getContext('2d', { willReadFrequently: true });
  }
  desk.clearRect(0, 0, 64, 64);
  desk.font = FONT;
  desk.fillText(ch, 0, 48);
  const { data } = desk.getImageData(0, 0, 64, 64);
  const runs = [];
  for (let y = 0; y < 16; y += 1) {
    let from = -1;
    for (let x = 0; x <= 16; x += 1) {
      const on = x < 16 && data[((y * 4 + 2) * 64 + x * 4 + 2) * 4 + 3] > 127;
      if (on && from < 0) from = x;
      if (on || from < 0) continue;
      runs.push([from, y - 12, x - from]);
      from = -1;
    }
  }
  const made = { width: Math.round(desk.measureText(ch).width / 4), runs };
  letters.set(ch, made);
  return made;
}

/** The drawing tools, also handed to the games. One colour, on whole pixels: there is no grey on this screen. */
function createPen(g) {
  const fill = (x, y, w, h) => g.fillRect(x, y, w, h);
  const clear = (x, y, w, h) => g.clearRect(x, y, w, h);
  const width = (str) => Array.from(str).reduce((sum, ch) => sum + letter(ch).width, 0);

  /** Dark on the background, or punched out of something dark. y: baseline */
  function text(str, x, y, { cutOut = false, align = 'left' } = {}) {
    let at = align === 'right' ? x - width(str) : align === 'center' ? Math.round(x - width(str) / 2) : x;
    for (const ch of str) {
      const { width: w, runs } = letter(ch);
      for (const [dx, dy, n] of runs) (cutOut ? clear : fill)(at + dx, y + dy, n, 1);
      at += w;
    }
  }

  function icon(rows, x, y, cutOut) {
    rows.forEach((line, dy) => {
      for (let dx = 0; dx < line.length; dx += 1) if (line[dx] === '#') (cutOut ? clear : fill)(x + dx, y + dy, 1, 1);
    });
  }

  const pen = {
    fill, clear, width, text,
    /** On the page: there is no MENU button to press, so the screen has one. */
    touch: false,
    frame(x, y, w, h) {
      fill(x, y, w, h);
      clear(x + 1, y + 1, w - 2, h - 2);
    },
    /** Top left: play state, or on the page the way back. */
    corner(playing, back) {
      if (back && pen.touch) {
        for (let k = 0; k < 4; k += 1) fill(PAD + 4 - k, 6 + k, 1, 7 - 2 * k);
        text('MENU', PAD + 8, 14);
      } else if (playing) for (let k = 0; k < 5; k += 1) fill(PAD + 5 + k, 5 + k, 1, 9 - 2 * k);
      else for (const dx of [4, 9]) fill(PAD + dx, 5, 3, 9);
    },
    /** Play state, title, battery, and a line below */
    bar(title, playing, back) {
      pen.corner(playing, back);
      text(title, LCD_W / 2, 14, { align: 'center' });
      pen.frame(RIGHT - 22, 5, 19, 9);
      fill(RIGHT - 3, 7, 2, 5);
      for (let k = 0; k < 4; k += 1) fill(RIGHT - 20 + k * 4, 7, 3, 5);
      fill(PAD, 18, RIGHT - PAD, 1);
    },
    /** One line of a list. @param {{ label: string, value?: string, more?: boolean, checked?: boolean }} row */
    row(i, { label, value, more, checked }, on) {
      const y = TOP + i * ROW;
      if (on) fill(PAD, y, RIGHT - PAD, ROW);
      text(label, PAD + 5, y + 13, { cutOut: on });
      if (value) text(value, RIGHT - (more ? 16 : 5), y + 13, { cutOut: on, align: 'right' });
      if (checked) icon(CHECK, RIGHT - 12, y + 6, on);
      if (more) for (let k = 0; k < 7; k += 1) (on ? clear : fill)(RIGHT - 10 + (k < 4 ? k : 6 - k), y + 5 + k, 1, 1);
    },
  };
  return pen;
}

/**
 * @param {{ os: ReturnType<typeof import('./ipod-os.js').createOs>, colors: () => { bg: string, ink: string }, onFont: () => void }} opts
 *   os: what there is to show. onFont: called once the pixel font is there
 */
export function createLcd({ os, colors, onFont }) {
  document.fonts?.load(FONT, 'iPod音').then((f) => {
    if (!f.length) return;
    letters.clear();
    onFont();
  }, () => {});

  // One picture for the device, one for the page: they differ in how you go back and in what the games explain.
  const pictures = [false, true].map((touch) => {
    const bitmap = document.createElement('canvas');
    bitmap.width = LCD_W;
    bitmap.height = LCD_H;
    const g = bitmap.getContext('2d');
    const pen = createPen(g);
    pen.touch = touch;
    return { bitmap, g, pen, fresh: false };
  });

  function render({ g, pen }) {
    g.clearRect(0, 0, LCD_W, LCD_H);
    g.fillStyle = colors().ink;
    if (os.app) os.app.draw(pen);
    else {
      pen.bar(os.title, os.playing, os.list !== 'main');
      os.rows.forEach((row, i) => pen.row(i, row, i === os.at));
    }
  }

  return {
    /** Something has changed; drawn again when it is next needed. */
    clear() { for (const p of pictures) p.fresh = false; },
    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} unitPx Size of one LCD pixel on the target
     * @param {boolean} onPage
     */
    draw(ctx, unitPx, onPage) {
      const picture = pictures[Number(onPage)];
      if (!picture.fresh) render(picture);
      picture.fresh = true;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(picture.bitmap, 0, 0);
      // The fine gaps between LCD pixels, visible from close up only
      const strength = Math.min(1, Math.max(0, (unitPx - 2) / 3)) * 0.5;
      if (strength <= 0) return;
      ctx.globalAlpha = strength;
      ctx.fillStyle = colors().bg;
      const gap = 0.12;
      for (let x = 0; x <= LCD_W; x += 1) ctx.fillRect(x - gap / 2, 0, gap, LCD_H);
      for (let y = 0; y <= LCD_H; y += 1) ctx.fillRect(0, y - gap / 2, LCD_W, gap);
      ctx.globalAlpha = 1;
    },
  };
}
