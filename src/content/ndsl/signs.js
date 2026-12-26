/** Small signs printed on the boxes (formats.js), drawn simply. Nothing here may need a browser. */
export const GBC = `GAME BOY ${['#e0245e', '#9a4fe0', '#45b649', '#f2b705', '#1f9fd6'].map((c, i) => `<i style="color:${c}">${'COLOR'[i]}</i>`).join('')}`;
export const FOUR = `<svg viewBox="0 0 20 13" aria-hidden="true">${[['#4a68c8', 10, 3.6], ['#d8342f', 14.2, 6.5], ['#efc131', 10, 9.4], ['#3f9f58', 5.8, 6.5]].map(([c, x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.9" ry="2" transform="rotate(-24 ${x} ${y})" fill="${c}"/>`).join('')}</svg>`;
export const SIXTY_FOUR = '<span style="font-size:.3em">NINTENDO</span><span><i style="color:#1f7a3d">6</i><i style="color:#c8202f">4</i></span>';
export const PS = '<svg viewBox="0 0 20 16" aria-hidden="true"><path fill="#dd1f30" d="M8.2 1V13.6L11 14.5V4.3C11 3.6 11.3 3.3 11.8 3.5C12.5 3.7 12.6 4.3 12.6 5V9.2C14.6 10.1 16.2 9.1 16.2 6.6C16.2 4 15.2 2.9 12.4 2C11 1.5 9.4 1.2 8.2 1Z"/><path fill="#f2b51f" d="M7.5 10.2L3 11.8C.8 12.6.6 13.7 2.2 14.1C3.7 14.6 5.6 14.5 7.5 13.8V12.2L5.9 12.8C4.6 13.2 3.4 12.8 5 12.2L7.5 11.3Z"/><path fill="#1f9d8f" d="M11.7 11.6C14.3 10.6 17 10.4 18.7 11C20 11.5 19.8 12.5 18.3 13.1L11.7 15.4V13.7L16.4 12C17.5 11.6 16.8 11.1 15.3 11.5L11.7 12.8Z"/></svg>';
export const swirl = (color) => `<path fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" d="M${Array.from({ length: 45 }, (_, i) => { const [a, r] = [i * 0.4 - 0.6, 0.6 + i * 0.185]; return `${(10 + r * Math.cos(a)).toFixed(1)} ${(10 + r * Math.sin(a)).toFixed(1)}`; }).join('L')}"/>`;

const drawing = (box, mm, inner) => `<svg viewBox="${box}" aria-hidden="true" style="display:block;width:calc(var(--mm)*${mm})">${inner}</svg>`;
/** Letters of a fixed breadth, whatever font there is */
const word = (text, x, y, width, size, weight = 700) => `<text x="${x}" y="${y}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="#fff" style="font:${weight} ${size}px Arial,sans-serif">${text}</text>`;
/** The two controllers in a square of 20 */
const PADS = '<path fill="none" stroke="#fff" stroke-width="1.8" d="M8.4 1H5.2A4.2 4.2 0 0 0 1 5.2V14.8A4.2 4.2 0 0 0 5.2 19H8.4Z"/><circle cx="5" cy="6.3" r="1.9" fill="#fff"/><path fill="#fff" fill-rule="evenodd" d="M11.6 .1H14.8A5.1 5.1 0 0 1 19.9 5.2V14.8A5.1 5.1 0 0 1 14.8 19.9H11.6ZM15.7 8.9A2 2 0 1 0 15.7 12.9A2 2 0 1 0 15.7 8.9Z"/>';
const TWO = '<path fill="#fff" d="M.6 6.4C1.4 2.4 4.6 0 8.9 0C13.9 0 17.2 2.9 17.2 7C17.2 10 15.6 12.2 12.6 14.9L9.2 18H17.6V22.8H.2V18.9L8.8 11C10.8 9.2 11.6 8.2 11.6 6.9C11.6 5.5 10.6 4.7 9 4.7C7.2 4.7 6.2 5.7 5.8 7.6Z"/>';
/** Nintendo Switch: on its case in a square of 60, on its card in one line */
export const SWITCH = drawing('0 0 60 60', 22, `<g transform="translate(17 8) scale(1.36)">${PADS}</g>${word('NINTENDO', 10, 43, 41, 5.6)}${word('SWITCH', 9.6, 52.4, 41, 10.4)}`);
export const SWITCH_LINE = `<g transform="translate(4.4 3.2) scale(.16)">${PADS}</g>${word('NINTENDO', 8.3, 4.6, 9.3, 1.5)}${word('SWITCH', 8.2, 7, 9.4, 2.8)}`;
/** Nintendo Switch 2: 44 by 41 */
export const SWITCH2 = `<g transform="scale(1.14)">${PADS}</g><g transform="translate(26)">${TWO}</g>${word('NINTENDO', 2, 31.4, 40, 5)}${word('SWITCH', 1.8, 40.6, 40, 9.6)}`;
export const SWITCH2_BAND = drawing('0 0 44 41', 15.2, SWITCH2);
/** PS Vita: 62 by 12 */
export const VITA = '<path fill="none" stroke="#fff" stroke-width="1.9" stroke-linejoin="round" d="M0 1.2H8Q10.6 1.2 10.6 3.8T8 6.4H1.4V11.6M22 1.2H18.4Q16.2 1.2 16 3.2L15.3 8.8Q15 10.8 13 10.8H10.4M23 .4L27.6 9.6Q28.8 11.6 30 9.6L34.6 .4M38.6 .4V11.6M42 1.2H52.4M47.2 1.2V11.6M50.8 11.6L55.4 2.4Q56.6 .4 57.8 2.4L62 11.6M53 8.2H60.6"/>';
export const VITA_BAND = `<span style="display:flex;align-items:center;gap:calc(var(--mm)*3)">${drawing('0 0 20 16', 7.4, PS.replace(/<\/?svg[^>]*>/g, '').replace(/fill="#\w+"/g, 'fill="#fff"'))}${drawing('-1 -.5 64 13', 30, VITA)}</span>`;
