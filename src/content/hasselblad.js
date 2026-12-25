/**
 * Render placeholder content for the Hasselblad 500C/M device.
 * @param {(key: string) => string} t
 * @returns {string}
 */
export function render(t) {
  return `
    <article class="content-card" data-device="hasselblad">
      <p class="content-badge">${t('content.placeholderBadge')}</p>
      <h1>${t('content.hasselblad.title')}</h1>
      <p class="content-subtitle">${t('content.hasselblad.subtitle')}</p>
      <p>${t('content.hasselblad.body1')}</p>
      <p>${t('content.hasselblad.body2')}</p>
      <ul class="content-list">
        <li>${t('content.hasselblad.item1')}</li>
        <li>${t('content.hasselblad.item2')}</li>
        <li>${t('content.hasselblad.item3')}</li>
      </ul>
      <p class="content-hint">${t('content.backHint')}</p>
    </article>
  `;
}
