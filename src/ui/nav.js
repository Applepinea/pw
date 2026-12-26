const MUTE_KEY = 'pw.muted';

/**
 * Read persisted mute preference safely.
 * @returns {boolean}
 */
function readStoredMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Persist mute preference safely.
 * @param {boolean} muted
 */
function writeStoredMuted(muted) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

/**
 * Render persistent compact navigation bar.
 * @param {{
 *   el: HTMLElement | null,
 *   bus: { on: (type: string, fn: (detail?: any) => void) => () => void, emit: (type: string, detail?: any) => void },
 *   config: { order: string[], defaultDevice?: string },
 *   i18n?: { t: (key: string, vars?: Record<string, any>) => string, toggleLang: () => void, getLang: () => string },
 *   credits?: { toggle: () => void },
 *   onSelect?: (id: string) => void,
 * }} options
 * @returns {{ dispose: () => void }}
 */
export function createNav({ el, bus, config, i18n, credits, onSelect } = {}) {
  if (!el || !bus || !config) return { dispose: () => {} };

  const order = Array.isArray(config.order) ? config.order : [];
  let activeId = config.defaultDevice || order[0] || '';
  let muted = readStoredMuted();

  /** @param {string} key @param {string} fallback */
  function label(key, fallback) {
    if (!i18n) return fallback;
    const value = i18n.t(key);
    return value === key ? fallback : value;
  }

  const deviceGroup = document.createElement('div');
  deviceGroup.className = 'nav-group';

  /** @type {Map<string, HTMLButtonElement>} */
  const deviceButtons = new Map();
  const cleanups = [];

  for (const id of order) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-btn';
    btn.dataset.device = id;
    const onClick = () => {
      if (typeof onSelect === 'function') {
        onSelect(id);
      } else {
        bus.emit('device:change', { from: activeId, to: id, index: order.indexOf(id) });
      }
    };
    btn.addEventListener('click', onClick);
    cleanups.push(() => btn.removeEventListener('click', onClick));
    deviceButtons.set(id, btn);
    deviceGroup.appendChild(btn);
  }

  const sep = document.createElement('span');
  sep.className = 'nav-sep';
  sep.setAttribute('aria-hidden', 'true');

  const utilGroup = document.createElement('div');
  utilGroup.className = 'nav-group';

  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.className = 'nav-btn';
  const onMuteClick = () => {
    muted = !muted;
    writeStoredMuted(muted);
    updateMuteButton();
    bus.emit('sound:change', { muted });
  };
  muteBtn.addEventListener('click', onMuteClick);
  cleanups.push(() => muteBtn.removeEventListener('click', onMuteClick));

  const langBtn = document.createElement('button');
  langBtn.type = 'button';
  langBtn.className = 'nav-btn';
  const onLangClick = () => {
    i18n?.toggleLang();
  };
  langBtn.addEventListener('click', onLangClick);
  cleanups.push(() => langBtn.removeEventListener('click', onLangClick));

  const creditsBtn = document.createElement('button');
  creditsBtn.type = 'button';
  creditsBtn.className = 'nav-btn';
  const onCreditsClick = () => {
    credits?.toggle();
  };
  creditsBtn.addEventListener('click', onCreditsClick);
  cleanups.push(() => creditsBtn.removeEventListener('click', onCreditsClick));

  utilGroup.append(muteBtn, langBtn, creditsBtn);

  el.textContent = '';
  el.append(deviceGroup, sep, utilGroup);

  function updateActiveDevice() {
    for (const [id, btn] of deviceButtons) {
      const isActive = id === activeId;
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.removeAttribute('aria-current');
      }
    }
  }

  function updateMuteButton() {
    const visible = muted ? label('nav.muted', 'Muted') : label('nav.sound', 'Sound');
    const action = muted ? label('nav.unmute', 'Unmute audio') : label('nav.mute', 'Mute audio');
    muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteBtn.textContent = visible;
    muteBtn.setAttribute('aria-label', `${visible} — ${action}`);
  }

  function updateLabels() {
    el.setAttribute('aria-label', label('nav.label', 'Primary navigation'));
    for (const [id, btn] of deviceButtons) {
      btn.textContent = label(`nav.${id}`, id.toUpperCase());
    }
    updateMuteButton();
    langBtn.textContent = '中 / EN';
    langBtn.setAttribute('aria-label', `中 / EN — ${label('nav.langLabel', 'Switch language')}`);
    creditsBtn.textContent = label('nav.credits', 'Credits');
    const hintEl = document.getElementById('scroll-hint');
    if (hintEl) hintEl.textContent = label('nav.scrollHint', '');
    const sceneEl = document.getElementById('scene');
    if (sceneEl) sceneEl.setAttribute('aria-label', label('scene.label', 'Interactive 3D device showcase'));
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', label('site.description', ''));
  }

  updateLabels();
  updateActiveDevice();
  bus.emit('sound:change', { muted });

  const offs = [
    bus.on('device:change', (detail) => {
      if (detail?.to) {
        activeId = detail.to;
        updateActiveDevice();
      }
    }),
    bus.on('lang:change', () => {
      updateLabels();
    }),
    bus.on('enter:progress', ({ p } = {}) => {
      const hintEl = document.getElementById('scroll-hint');
      if (hintEl) hintEl.classList.toggle('is-hidden', (p ?? 0) > 0.03);
    }),
  ];

  function dispose() {
    for (const fn of cleanups) fn();
    for (const off of offs) off();
    el.textContent = '';
  }

  return { dispose };
}
