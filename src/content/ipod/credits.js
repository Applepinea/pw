/**
 * Who made the 3D models, and under which licence (config.js). Shown on the iPod's page.
 * @param {typeof import('../../config.js').config} config
 * @param {{ author: string, license: string, source: string, unknown: string, changed: string }} text
 * @returns {string} HTML
 */
export function creditsHtml(config, text) {
  return config.order.map((id) => {
    const { title, author, license, url, noteKey } = config.devices[id].credit;
    const name = author === 'Unknown' ? text.unknown : author;
    const link = url ? ` · <a href="${url}" target="_blank" rel="noopener noreferrer">${text.source}</a>` : '';
    return `<li><b>${title}</b><br>${text.author} ${name} · ${text.license} ${license}${link}${noteKey ? `<br>${text.changed}` : ''}</li>`;
  }).join('');
}
