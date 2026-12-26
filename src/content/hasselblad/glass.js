import { pictureHtml } from './picture.js';

const SIZE = 1020; // pixels; three per unit of the drawing on the glass, inside its frame
const DARK = 142; // mean brightness below which engraved lines have to be light

/** Cut square and mirrored left to right, as it stands on the ground glass of a real camera. */
function square(img) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext('2d');
  const [w, h] = [img.naturalWidth, img.naturalHeight];
  const side = Math.min(w, h);
  g.imageSmoothingQuality = 'high';
  g.translate(SIZE, 0);
  g.scale(-1, 1);
  g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return canvas;
}

/** Whether the photo is dark at the top, all in all, and at the bottom. */
function darkness(canvas) {
  const n = 36;
  const small = document.createElement('canvas');
  small.width = n;
  small.height = n;
  const g = small.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(canvas, 0, 0, n, n);
  const { data } = g.getImageData(0, 0, n, n);
  const mean = (from, to) => {
    let sum = 0;
    for (let i = from * n * 4; i < to * n * 4; i += 4) sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    return sum / ((to - from) * n);
  };
  return [mean(1, 5), mean(0, n), mean(n - 5, n - 1)].map((v) => v < DARK);
}

async function load(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  const chosen = box.querySelector('img');
  await chosen.decode();
  // The same file once more, by itself: out of a srcset an image gives its size divided by the pixel density.
  const img = new Image();
  img.src = chosen.currentSrc;
  await img.decode();
  const canvas = square(img);
  return { canvas, light: darkness(canvas) };
}

/**
 * Puts photos on the camera's ground glass: first the tiny preview, which looks out of focus, then the sharp one.
 * While there are only stand-ins the camera's glass stays empty; they appear when it has become the page (lead.js).
 */
export function createGlass(device) {
  let shown = null;
  let lifted = false;
  let turn = 0;

  const put = () => device.setPhoto?.(lifted ? null : shown?.canvas ?? null, shown?.light);

  return {
    /** @returns {Promise<boolean[]>} where the lines over this photo have to be light */
    async show(photo, sizes) {
      const mine = ++turn;
      const real = !photo.src;
      let sharp = false;
      if (real && photo.preview) {
        load(`<img src="${photo.preview}">`).then((it) => {
          if (sharp || mine !== turn) return;
          shown = it;
          put();
        }, () => {});
      }
      const it = await load(pictureHtml(photo, sizes));
      sharp = true;
      if (real && mine === turn) {
        shown = it;
        put();
      }
      return it.light;
    },
    /** The photo has left the glass for the page, or is back. */
    lift(away) {
      if (away === lifted) return;
      lifted = away;
      put();
    },
  };
}
