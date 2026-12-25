/**
 * The iPod's black and white LCD: a real 160 x 130 bitmap, one bit per pixel, scaled up without smoothing.
 */
export const LCD_W = 160;
export const LCD_H = 130;
export const LCD_BG = '#c7d3bf';
const INK = '#1e261b';
const FONT = '12px "PW Pixel", "PingFang SC", "Microsoft YaHei", sans-serif';
const PAD = 12;
const ROW = 17;
const TOP = 10;

const HINT = { zh: '按 MENU 返回', en: 'Press MENU to go back' };

/** @param {() => void} onFont Called once the pixel font is there */
export function createLcd(onFont) {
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
    g.fillStyle = INK;
    g.font = FONT;
    g.textBaseline = 'alphabetic';
    const right = LCD_W - PAD;

    g.fillRect(PAD, TOP, right - PAD, ROW);
    text(playing ? '▶ iPod' : 'iPod', PAD + 5, TOP + 13, { cutOut: true });
    // Battery
    g.clearRect(right - 20, TOP + 5, 14, 7);
    g.clearRect(right - 6, TOP + 7, 1, 3);
    g.fillRect(right - 19, TOP + 6, 12, 5);
    g.clearRect(right - 18, TOP + 7, 7, 3);

    if (subTitle) {
      text(subTitle, LCD_W / 2, 68, { align: 'center' });
      text(HINT[lang] || HINT.en, LCD_W / 2, 90, { align: 'center' });
    } else {
      items.forEach((label, i) => {
        const y = TOP + ROW + 5 + i * ROW;
        const on = i === selected;
        if (on) g.fillRect(PAD, y, right - PAD, ROW - 1);
        text(label, PAD + 6, y + 12, { cutOut: on });
        // Arrow, drawn pixel by pixel
        for (let k = 0; k < 7; k += 1) {
          const x = right - 9 + (k < 4 ? k : 6 - k);
          if (on) g.clearRect(x, y + 5 + k, 1, 1);
          else g.fillRect(x, y + 5 + k, 1, 1);
        }
      });
    }

    // One bit: no grey edges, whatever the browser's text smoothing does.
    const img = g.getImageData(0, 0, LCD_W, LCD_H);
    const [r, gr, b] = [1, 3, 5].map((k) => parseInt(INK.slice(k, k + 2), 16));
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
    ctx.fillStyle = LCD_BG;
    const gap = 0.12;
    for (let x = 0; x <= LCD_W; x += 1) ctx.fillRect(x - gap / 2, 0, gap, LCD_H);
    for (let y = 0; y <= LCD_H; y += 1) ctx.fillRect(0, y - gap / 2, LCD_W, gap);
    ctx.globalAlpha = 1;
  }

  return { render, draw };
}
