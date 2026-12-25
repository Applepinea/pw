/**
 * Sync document theme attribute with prefers-color-scheme and emit theme:change.
 * @param {{ bus?: { emit: (type: string, detail?: any) => void } }} options
 * @returns {{ getMode: () => 'light' | 'dark', dispose: () => void }}
 */
export function initTheme({ bus } = {}) {
  const mq =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  /** @type {'light' | 'dark'} */
  let mode = mq && mq.matches ? 'dark' : 'light';

  function apply(next) {
    mode = next === 'dark' ? 'dark' : 'light';
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.theme = mode;
    }
    bus?.emit('theme:change', { mode });
  }

  /** @param {MediaQueryListEvent} ev */
  function onChange(ev) {
    apply(ev.matches ? 'dark' : 'light');
  }

  apply(mode);

  if (mq) {
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(onChange);
    }
  }

  function getMode() {
    return mode;
  }

  function dispose() {
    if (!mq) return;
    if (typeof mq.removeEventListener === 'function') {
      mq.removeEventListener('change', onChange);
    } else if (typeof mq.removeListener === 'function') {
      mq.removeListener(onChange);
    }
  }

  return { getMode, dispose };
}
