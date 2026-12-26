/**
 * The mark with its spinning ball, and a thin line for the progress. The markup is in index.html, so it shows before
 * the scripts have arrived. At the start it covers everything until the devices are ready (core/app.js, start); later
 * it only shows, small and on top of the scene, when a device has to be fetched again.
 * @param {{ el: HTMLElement, bus: import('../core/bus.js').EventBus, i18n: import('../i18n/index.js').I18n }} opts
 */
export function createLoading({ el, bus, i18n }) {
  const line = el.querySelector('.loading-track b');
  const label = el.querySelector('.sr-only');
  let first = true;
  let far = 0; // the line never goes back
  let timer = 0;

  function show(ratio) {
    window.clearTimeout(timer);
    if (el.hidden) far = 0;
    far = Math.max(far, Math.min(1, ratio || 0));
    label.textContent = i18n.t('loading.label');
    line.style.transform = `scaleX(${far})`;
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
      el.classList.remove('is-first');
      label.textContent = '';
    }, 420);
  }

  show(0.02);
  bus.on('app:progress', ({ ratio }) => { if (first) show(ratio); });
  bus.on('app:ready', () => {
    first = false;
    document.documentElement.classList.remove('is-starting');
    hide();
  });
  bus.on('device:loading', ({ ratio }) => { if (!first) (ratio >= 1 ? hide : show)(ratio); });
  bus.on('device:ready', () => { if (!first) hide(); });
}
