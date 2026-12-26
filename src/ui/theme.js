import { config } from '../config.js';

const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

/**
 * Light unless the visitor chose otherwise: dark, or whatever the system has (core/settings.js). Sets data-theme on <html> and sends
 * theme:change. index.html does the first half before anything is drawn.
 * @param {{ bus: import('../core/bus.js').EventBus, settings: ReturnType<typeof import('../core/settings.js').createSettings> }} opts
 */
export function initTheme({ bus, settings }) {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const bars = Array.from(document.querySelectorAll('meta[name="theme-color"]'));

  function apply() {
    const wish = settings.get('theme');
    const mode = wish === 'system' ? (system.matches ? 'dark' : 'light') : wish;
    document.documentElement.dataset.theme = mode;
    for (const bar of bars) bar.setAttribute('content', css(config.bg[wish === 'system' && bar.media.includes('dark') ? 'dark' : wish === 'system' ? 'light' : mode]));
    bus.emit('theme:change', { mode });
  }

  apply();
  system.addEventListener('change', apply);
  bus.on('settings:change', ({ key }) => { if (key === 'theme') apply(); });
}
