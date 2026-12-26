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
