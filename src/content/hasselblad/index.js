/** @param {import('../../ui/page.js').PageContext} ctx */
export function mount({ page, t }) {
  const dark = false;
  page.innerHTML = `<h1 style="margin:0;padding:40vh 24px;text-align:center;font-weight:500;color:${dark ? '#e8edf2' : '#1c1c1a'}">${t('nav.hasselblad')}</h1>`;
}
