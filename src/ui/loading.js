/**
 * The mark with its spinning ball, and a thin line for the progress. The markup is in index.html, so it shows before
 * the scripts have arrived.
 * @param {{ el: HTMLElement, bus: import('../core/bus.js').EventBus, i18n: import('../i18n/index.js').I18n }} opts
 */
export function createLoading({ el, bus, i18n }) {
  const line = el.querySelector('.loading-track b');
  const label = el.querySelector('.sr-only');
  let timer = 0;

  function show(ratio) {
    window.clearTimeout(timer);
    label.textContent = i18n.t('loading.label');
    line.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio || 0))})`;
    el.classList.remove('is-hiding');
    el.hidden = false;
  }

  function hide() {
    if (el.hidden) return;
    line.style.transform = 'scaleX(1)';
    el.classList.add('is-hiding');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      el.hidden = true;
      label.textContent = '';
    }, 280);
  }

  bus.on('device:loading', ({ ratio }) => (ratio >= 1 ? hide() : show(ratio)));
  bus.on('device:ready', hide);
}
