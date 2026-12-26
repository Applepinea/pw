/**
 * A photo on the ground glass, inside the engraved frame. The page (content/hasselblad/) brings it as a square canvas,
 * already mirrored left to right as in the real finder. Without one the glass is empty and drawn as ever.
 */
export const FRAME_INSET = 22; // from the edge of the glass to the frame

/** @param {{ photo: HTMLCanvasElement, open: number }} state open: 0 on the camera, 1 as a page */
export function drawGlassPhoto(g, { photo, open }, size) {
  const side = size - FRAME_INSET * 2;
  g.globalAlpha = 0.9 + 0.1 * open; // the glass lifts the shadows a little
  g.drawImage(photo, FRAME_INSET, FRAME_INSET, side, side);
  g.globalAlpha = 1;
  if (open >= 1) return;
  const shade = g.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size * 0.62);
  shade.addColorStop(0, 'rgba(24, 24, 22, 0)');
  shade.addColorStop(1, `rgba(24, 24, 22, ${0.42 * (1 - open)})`);
  g.fillStyle = shade;
  g.fillRect(FRAME_INSET, FRAME_INSET, side, side);
}

const CENTRE = 42; // the microprism ring around the split image; the grooves of the lens begin outside it
const SPLIT = 20;
const PITCH = 2; // between two grooves: 0.28 mm. Finer ones would flicker on ordinary computer screens
/** @type {HTMLCanvasElement | null} */
let lens = null;

/**
 * The Fresnel lens under the ground glass: concentric grooves, each a slope and a step. The slopes get steeper away
 * from the middle, so the rings show more there. Around the split image lies a ring of microprisms.
 */
function makeLens(size) {
  const side = size - FRAME_INSET * 2;
  const canvas = document.createElement('canvas');
  canvas.width = side * 3;
  canvas.height = side * 3;
  const g = canvas.getContext('2d');
  g.scale(3, 3);
  g.translate(side / 2, side / 2);
  const ring = (r, width, color) => {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  const far = side * Math.SQRT1_2;
  for (let r = CENTRE + PITCH; r < far + PITCH; r += PITCH) {
    const steep = r / far;
    ring(r, 1, `rgba(20, 24, 22, ${0.05 + 0.1 * steep})`);
    ring(r + 1, 1, `rgba(255, 255, 250, ${0.05 + 0.11 * steep})`);
  }
  g.beginPath();
  g.arc(0, 0, CENTRE, 0, Math.PI * 2);
  g.arc(0, 0, SPLIT, 0, Math.PI * 2, true);
  g.clip();
  g.rotate(Math.PI / 4);
  for (let x = -CENTRE; x < CENTRE; x += 2) {
    for (let y = -CENTRE; y < CENTRE; y += 2) {
      for (const [color, dx, dy] of [['rgba(20, 24, 22, 0.13)', 1, 0], ['rgba(255, 255, 250, 0.18)', 0, 1]]) {
        g.fillStyle = color;
        g.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  }
  return canvas;
}

export function drawFresnel(g, size) {
  lens ??= makeLens(size);
  const side = size - FRAME_INSET * 2;
  g.drawImage(lens, FRAME_INSET, FRAME_INSET, side, side);
}

/** The figures may cross light and dark parts of a photo: a soft edge in the opposite tone keeps them readable. */
export function edgeText(g, { light }, at) {
  g.shadowBlur = light.length && at >= 0 ? 9 : 0;
  g.shadowColor = light[at] ? 'rgb(20, 20, 18)' : 'rgb(246, 245, 240)';
}

/** One of them. Over a photo it is set three times, which makes the soft edge strong enough for a bright sky. */
export function figure(g, { light }, text, x, y) {
  for (let i = light.length ? 3 : 1; i > 0; i--) g.fillText(text, x, y);
}

/** The colour of the lines: dark as engraved, light over a dark photo. `at`: 0 top, 1 all over, 2 bottom. */
export const inkOf = ({ light }) => (dark, alpha, at = 1) => `rgba(${light[at] ? '246, 245, 240' : dark}, ${alpha})`;
