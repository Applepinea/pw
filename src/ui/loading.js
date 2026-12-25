/**
 * Loading overlay showing spinner and progress bar for device loads.
 * @param {{
 *   el: HTMLElement | null,
 *   bus: { on: (type: string, fn: (detail?: any) => void) => () => void },
 *   i18n?: { t: (key: string, vars?: Record<string, any>) => string },
 * }} options
 * @returns {{ dispose: () => void }}
 */
export function createLoading({ el, bus, i18n } = {}) {
  if (!el || !bus) return { dispose: () => {} };

  const spinner = document.createElement('div');
  spinner.className = 'loading-spinner';
  spinner.setAttribute('aria-hidden', 'true');

  const track = document.createElement('div');
  track.className = 'loading-track';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', '0');

  const bar = document.createElement('div');
  bar.className = 'loading-bar';
  track.appendChild(bar);

  const label = document.createElement('div');
  label.className = 'loading-label';

  el.textContent = '';
  el.append(spinner, track, label);

  let activeId = null;
  let hideTimer = 0;

  function labelText() {
    if (!i18n) return 'Loading...';
    const text = i18n.t('loading.label');
    return text === 'loading.label' ? 'Loading...' : text;
  }

  function updateLabel() {
    label.textContent = labelText();
  }

  function setProgress(ratio) {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const pct = Math.round(clamped * 100);
    bar.style.width = `${pct}%`;
    track.setAttribute('aria-valuenow', String(pct));
  }

  function show(id, ratio) {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    activeId = id ?? activeId;
    updateLabel();
    setProgress(ratio);
    el.classList.remove('is-hiding');
    el.hidden = false;
  }

  function hide() {
    if (el.hidden) return;
    setProgress(1);
    el.classList.add('is-hiding');
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      el.hidden = true;
      el.classList.remove('is-hiding');
      hideTimer = 0;
    }, 220);
  }

  updateLabel();

  const offs = [
    bus.on('device:loading', (detail) => {
      const id = detail?.id ?? null;
      const ratio = detail?.ratio ?? 0;
      show(id, ratio);
    }),
    bus.on('device:ready', (detail) => {
      if (activeId == null || detail?.id == null || detail.id === activeId) {
        activeId = null;
        hide();
      }
    }),
    bus.on('lang:change', () => {
      updateLabel();
    }),
  ];

  function dispose() {
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    for (const off of offs) off();
    el.textContent = '';
    el.hidden = true;
    el.classList.remove('is-hiding');
  }

  return { dispose };
}
