import { config } from '../../config.js';

/** Fonts that come with the site (public/fonts/), all under the SIL Open Font License */
const FONTS = ['Fusion Pixel', 'ZCOOL QingKe HuangYou', 'ZCOOL KuaiLe', 'Noto Sans SC', 'Dela Gothic One', 'Titillium Web'];
const models = () => config.order.map((id) => config.devices[id].credit);

/**
 * Who made the 3D models, and under which licence (config.js). Shown on the iPod's page; the licences ask for the
 * names, the links and a note that the models were changed.
 * @param {typeof import('./text.js').default.zh} text
 * @returns {string} HTML
 */
export function creditsHtml(text) {
  const item = (title, facts) => `<li><h3>${title}</h3><dl>${facts.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></li>`;
  return models().map(({ title, author, license, url }) => item(title, [
    [text.author, author],
    [text.license, license],
    [text.source, `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${text.source}${text.colon}${title} (${text.newTab})">Sketchfab</a>`],
    /NC/.test(license) && [text.note, text.nc],
  ])).join('') + item(text.fonts, FONTS.map((name) => [name, 'OFL 1.1']));
}

/** The same on the iPod's own small screen, one string per paragraph */
export const creditsLines = (text) => [text.creditsNote, ...models().map(({ title, author, license }) => [title, author, license]).flat(), `${text.fonts}${text.colon}${FONTS.join(', ')} (OFL 1.1)`];
