/**
 * Render placeholder content for the F1 steering wheel device.
 * @param {(key: string) => string} t
 * @returns {string}
 */
export function render(t) {
  return `
    <article class="content-card" data-device="f1">
      <p class="content-badge">${t('content.placeholderBadge')}</p>
      <h1>${t('content.f1.title')}</h1>
      <p class="content-subtitle">${t('content.f1.subtitle')}</p>
      <p>${t('content.f1.body1')}</p>
      <p>${t('content.f1.body2')}</p>
      <ul class="content-list">
        <li>${t('content.f1.item1')}</li>
        <li>${t('content.f1.item2')}</li>
        <li>${t('content.f1.item3')}</li>
      </ul>
      <p class="content-hint">${t('content.backHint')}</p>
    </article>
  `;
}
