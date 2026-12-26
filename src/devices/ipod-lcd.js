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
const FONT = '12px "PW Pixel", "PingFang SC", "Microsoft YaHei", sans-serif';
const PAD = 4;
const ROW = 18;
const TOP = 21; // first row; the title and a line are above it

const HINT = { zh: '按 MENU 返回', en: 'Press MENU to go back' };

/** @param {() => void} onFont Called once the pixel font is there @param {() => { bg: string, ink: string }} colors */
export function createLcd(onFont, colors) {
  const bitmap = document.createElement('canvas');
  bitmap.width = LCD_W;
  bitmap.height = LCD_H;
  const g = bitmap.getContext('2d', { willReadFrequently: true });

  document.fonts?.load(FONT, 'iPod音').then((f) => f.length && onFont(), () => {});

  /** Text punched out of a dark bar, or dark on the background. */
  function text(str, x, y, { cutOut = false, align = 'left' } = {}) {
    g.globalCompositeOperation = cutOut ? 'destination-out' : 'source-over';
    g.textAlign = 'left';
    const w = Math.round(g.measureText(str).width);
    g.fillText(str, align === 'right' ? x - w : align === 'center' ? Math.round(x - w / 2) : x, y);
    g.globalCompositeOperation = 'source-over';
  }

  /** @param {{ items: string[], selected: number, playing: boolean, subTitle: string | null, lang: string }} state */
  function render({ items, selected, playing, subTitle, lang }) {
    if (!g) return;
    g.clearRect(0, 0, LCD_W, LCD_H);
    g.fillStyle = '#000';
    g.font = FONT;
    g.textBaseline = 'alphabetic';
    const right = LCD_W - PAD;

    // Title bar: play state, name, battery, and a line below
    if (playing) for (let k = 0; k < 5; k += 1) g.fillRect(PAD + 5 + k, 5 + k, 1, 9 - 2 * k);
    else [0, 5].forEach((dx) => g.fillRect(PAD + 4 + dx, 5, 3, 9));
    text('iPod', LCD_W / 2, 14, { align: 'center' });
    g.fillRect(right - 22, 5, 19, 9);
    g.fillRect(right - 3, 7, 2, 5);
    g.clearRect(right - 21, 6, 17, 7);
    for (let k = 0; k < 4; k += 1) g.fillRect(right - 20 + k * 4, 7, 3, 5);
    g.fillRect(PAD, 18, right - PAD, 1);

    if (subTitle) {
      text(subTitle, LCD_W / 2, 68, { align: 'center' });
      text(HINT[lang] || HINT.en, LCD_W / 2, 90, { align: 'center' });
    } else {
      items.forEach((label, i) => {
        const y = TOP + i * ROW;
        const on = i === selected;
        if (on) g.fillRect(PAD, y, right - PAD, ROW);
        text(label, PAD + 5, y + 13, { cutOut: on });
        // Arrow, drawn pixel by pixel
        for (let k = 0; k < 7; k += 1) {
          const x = right - 10 + (k < 4 ? k : 6 - k);
          if (on) g.clearRect(x, y + 5 + k, 1, 1);
          else g.fillRect(x, y + 5 + k, 1, 1);
        }
      });
    }

    // One bit: no grey edges, whatever the browser's text smoothing does.
    const img = g.getImageData(0, 0, LCD_W, LCD_H);
    const { ink } = colors();
    const [r, gr, b] = [1, 3, 5].map((k) => parseInt(ink.slice(k, k + 2), 16));
    for (let k = 0; k < img.data.length; k += 4) {
      const on = img.data[k + 3] > 127;
      img.data.set(on ? [r, gr, b, 255] : [0, 0, 0, 0], k);
    }
    g.putImageData(img, 0, 0);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} unitPx Size of one LCD pixel on the target
   */
  function draw(ctx, unitPx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bitmap, 0, 0);
    // The fine gaps between LCD pixels, visible from close up only
    const strength = Math.min(1, Math.max(0, (unitPx - 2) / 3)) * 0.5;
    if (strength <= 0) return;
    ctx.globalAlpha = strength;
    ctx.fillStyle = colors().bg;
    const gap = 0.12;
    for (let x = 0; x <= LCD_W; x += 1) ctx.fillRect(x - gap / 2, 0, gap, LCD_H);
    for (let y = 0; y <= LCD_H; y += 1) ctx.fillRect(0, y - gap / 2, LCD_W, gap);
    ctx.globalAlpha = 1;
  }

  return { render, draw };
}
