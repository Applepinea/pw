const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
export const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ESCAPES[c]);

/** Texts are one for both languages, or { zh, en }. */
const say = (value, lang) => (value && typeof value === 'object' ? value[lang] || value.zh || value.en : value) || '';

/** 2025, 2025-04 or 2025-04-12, as it is written in the language. */
function dateText(iso, lang) {
  if (!iso) return '';
  const [year, month, day] = String(iso).split('-').map(Number);
  if (!month) return lang === 'zh' ? `${year}年` : String(year);
  const date = new Date(Date.UTC(year, month - 1, day || 1));
  const style = { year: 'numeric', month: 'long', timeZone: 'UTC', ...(day && { day: 'numeric' }) };
  return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', style).format(date);
}

/**
 * The entries of photos.json (written by tools/content/photos.mjs), with everything the page says about them.
 * @typedef {{ index: number, number: string, ratio: number, name: string, where: string, gear: string, label: string,
 *   id: string, series?: number, width: number, height: number, widths?: number[], color: string, preview?: string, src?: string }} Photo
 * @returns {{ photos: Photo[], series: { title: string, count: number }[] }}
 */
export function readPhotos(data, lang, text) {
  const digits = Math.max(2, String(data.photos.length).length);
  const photos = data.photos.map((p, index) => {
    const number = String(index + 1).padStart(digits, '0');
    const name = say(p.title, lang) || (p.sample ? text.sample : '');
    return {
      ...p, index, number, name,
      ratio: p.width / p.height,
      where: [say(p.place, lang), dateText(p.date, lang)].filter(Boolean).join(text.comma),
      gear: [say(p.camera, lang), say(p.film, lang)].filter(Boolean).join(text.comma),
      label: name || `${text.photo} ${number}`,
    };
  });
  const series = data.series.map((s, i) => ({ title: say(s.title, lang), count: photos.filter((p) => p.series === i).length }));
  return { photos, series };
}

/**
 * The picture in the best format and size. Stand-ins carry their drawing with them (`src`).
 * @param {Photo} photo
 * @param {string} sizes How wide it is shown, as in the attribute
 * @param {boolean} [later] Do not download it before fetchPicture() is called
 */
export function pictureHtml(photo, sizes, later = false) {
  const rest = `width="${photo.width}" height="${photo.height}" alt="${escape(photo.label)}" decoding="async" draggable="false"`;
  if (photo.src) return `<img src="${photo.src}" ${rest}>`;
  const set = (type) => photo.widths.map((w) => `photos/${photo.id}-${w}.${type} ${w}w`).join(', ');
  const middle = photo.widths[Math.min(1, photo.widths.length - 1)];
  const hold = later ? 'data-' : '';
  return `<picture><source type="image/avif" ${hold}srcset="${set('avif')}" sizes="${sizes}"><img ${hold}srcset="${set('webp')}" sizes="${sizes}" ${hold}src="photos/${photo.id}-${middle}.webp" ${rest}></picture>`;
}

/** Starts the download of the pictures in there that were put off. */
export function fetchPicture(el) {
  for (const it of el.querySelectorAll('[data-srcset]')) {
    const { srcset, src } = it.dataset;
    it.srcset = srcset;
    if (src) it.src = src;
    delete it.dataset.srcset;
    delete it.dataset.src;
  }
}

/** What is seen until the picture is there. */
export const standIn = (photo) => `background:${photo.color}${photo.preview ? ` url(${photo.preview}) center/100% 100%` : ''}`;

export const captionHtml = (photo) => `<b>${photo.number}</b><span>${[photo.name, photo.where].filter(Boolean).map((s) => `<span>${escape(s)}</span>`).join('')}</span>`;
