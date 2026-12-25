/**
 * Render placeholder content for the iPod device.
 * @param {(key: string) => string} t
 * @returns {string}
 */
export function render(t) {
  return `
    <article class="content-card" data-device="ipod">
      <p class="content-badge">${t('content.placeholderBadge')}</p>
      <h1>${t('content.ipod.title')}</h1>
      <p class="content-subtitle">${t('content.ipod.subtitle')}</p>
      <p>${t('content.ipod.body1')}</p>
      <p>${t('content.ipod.body2')}</p>
      <ul class="content-list">
        <li>${t('content.ipod.item1')}</li>
        <li>${t('content.ipod.item2')}</li>
        <li>${t('content.ipod.item3')}</li>
      </ul>
      <p class="content-hint">${t('content.backHint')}</p>
    </article>
  `;
}
