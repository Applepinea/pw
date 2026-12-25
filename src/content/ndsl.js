/**
 * Render placeholder content for the NDSL device.
 * @param {(key: string) => string} t
 * @returns {string}
 */
export function render(t) {
  return `
    <article class="content-card" data-device="ndsl">
      <p class="content-badge">${t('content.placeholderBadge')}</p>
      <h1>${t('content.ndsl.title')}</h1>
      <p class="content-subtitle">${t('content.ndsl.subtitle')}</p>
      <p>${t('content.ndsl.body1')}</p>
      <p>${t('content.ndsl.body2')}</p>
      <ul class="content-list">
        <li>${t('content.ndsl.item1')}</li>
        <li>${t('content.ndsl.item2')}</li>
        <li>${t('content.ndsl.item3')}</li>
      </ul>
      <p class="content-hint">${t('content.backHint')}</p>
    </article>
  `;
}
