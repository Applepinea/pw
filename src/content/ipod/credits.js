/**
 * Who made the 3D models, and under which licence (config.js). Shown on the iPod's page; the licences ask for the
 * names, the links and a note that the models were changed.
 * @param {typeof import('../../config.js').config} config
 * @param {typeof import('./text.js').default.zh} text
 * @returns {string} HTML
 */
export function creditsHtml(config, text) {
  return config.order.map((id) => {
    const { title, author, license, url, noteKey } = config.devices[id].credit;
    const facts = [
      [text.author, author === 'Unknown' ? text.unknown : author],
      [text.license, license],
      url && [text.source, `<a href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${text.source}${text.colon}${title} (${text.newTab})">Sketchfab</a>`],
      url && [text.note, noteKey ? text.changedNc : text.changed],
    ].filter(Boolean);
    return `<li><h3>${title}</h3><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></li>`;
  }).join('');
}
