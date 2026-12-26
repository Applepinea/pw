/**
 * Accessible Credits modal displaying attribution for each device in config.order.
 * @param {{
 *   config: { order: string[], devices: Record<string, { credit?: { title?: string, author?: string, license?: string, url?: string, noteKey?: string } }> },
 *   i18n?: { t: (key: string, vars?: Record<string, any>) => string },
 *   bus?: { on: (type: string, fn: (detail?: any) => void) => () => void },
 * }} options
 * @returns {{ open: () => void, close: () => void, toggle: () => void, isOpen: () => boolean, dispose: () => void }}
 */
export function createCredits({ config, i18n, bus } = {}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'credits-dialog';
  dialog.setAttribute('aria-labelledby', 'credits-dialog-title');

  const inner = document.createElement('div');
  inner.className = 'credits-inner';

  const header = document.createElement('div');
  header.className = 'credits-header';

  const titleEl = document.createElement('h2');
  titleEl.id = 'credits-dialog-title';
  titleEl.className = 'credits-title';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'credits-close';

  header.append(titleEl, closeBtn);

  const list = document.createElement('ul');
  list.className = 'credits-list';

  inner.append(header, list);
  dialog.appendChild(inner);
  document.body.appendChild(dialog);

  /** @param {string} key @param {string} fallback */
  function label(key, fallback) {
    if (!i18n) return fallback;
    const value = i18n.t(key);
    return value === key ? fallback : value;
  }

  function render() {
    titleEl.textContent = label('credits.title', 'Credits');
    closeBtn.textContent = label('credits.close', 'Close');
    closeBtn.setAttribute('aria-label', label('credits.close', 'Close'));

    list.textContent = '';
    const order = Array.isArray(config?.order) ? config.order : [];
    const devices = config?.devices || {};

    for (const id of order) {
      const credit = devices[id]?.credit;
      if (!credit) continue;

      const li = document.createElement('li');
      li.className = 'credits-item';

      const head = document.createElement('div');
      head.className = 'credits-item-head';

      const itemTitle = document.createElement('span');
      itemTitle.className = 'credits-item-title';
      itemTitle.textContent = credit.title || id;

      head.appendChild(itemTitle);

      if (credit.license) {
        const license = document.createElement('span');
        license.className = 'credits-item-license';
        license.textContent = credit.license;
        head.appendChild(license);
      }

      li.appendChild(head);

      const meta = document.createElement('p');
      meta.className = 'credits-item-meta';
      const authorLabel = label('credits.author', 'Author');
      const authorName = !credit.author || credit.author === 'Unknown' ? label('credits.unknown', 'Unknown') : credit.author;
      meta.textContent = `${authorLabel}: ${authorName}`;

      if (credit.url) {
        const sep = document.createTextNode(' · ');
        const link = document.createElement('a');
        link.href = credit.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = label('credits.source', 'Source');
        meta.append(sep, link);
      }

      li.appendChild(meta);

      if (credit.noteKey) {
        const noteText = i18n ? i18n.t(credit.noteKey) : credit.noteKey;
        if (noteText) {
          const note = document.createElement('p');
          note.className = 'credits-item-note';
          note.textContent = noteText;
          li.appendChild(note);
        }
      }

      list.appendChild(li);
    }
  }

  function isOpen() {
    return dialog.open || dialog.hasAttribute('open');
  }

  function open() {
    render();
    if (isOpen()) return;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function close() {
    if (!isOpen()) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  function toggle() {
    if (isOpen()) close();
    else open();
  }

  function onCloseClick() {
    close();
  }

  /** @param {MouseEvent} ev */
  function onBackdropClick(ev) {
    if (ev.target === dialog) close();
  }

  /** @param {KeyboardEvent} ev */
  function onKeyDown(ev) {
    if (ev.key === 'Escape' && isOpen()) {
      ev.preventDefault();
      close();
    }
  }

  closeBtn.addEventListener('click', onCloseClick);
  dialog.addEventListener('click', onBackdropClick);
  dialog.addEventListener('keydown', onKeyDown);

  const offLang = bus ? bus.on('lang:change', () => render()) : null;

  render();

  function dispose() {
    closeBtn.removeEventListener('click', onCloseClick);
    dialog.removeEventListener('click', onBackdropClick);
    dialog.removeEventListener('keydown', onKeyDown);
    if (offLang) offLang();
    if (isOpen()) close();
    dialog.remove();
  }

  return { open, close, toggle, isOpen, dispose };
}
