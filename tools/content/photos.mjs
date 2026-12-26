// Usage: node tools/content/photos.mjs [--empty] [--src assets-src/photos] [--out public/photos] [--json src/content/hasselblad/photos.json]
// Turns the owner's photos into what the Hasselblad page shows. How to name and describe them: src/content/hasselblad/photos.md
// Every picture is turned upright and written anew in up to three widths, as AVIF and WebP, without any metadata (no GPS,
// no camera data, no names). Can be run again at any time: unchanged pictures are skipped, texts are kept.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';
import { samples } from '../../src/content/hasselblad/samples.js';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const SRC = opt('src', 'assets-src/photos');
const OUT = opt('out', 'public/photos');
const JSON_FILE = opt('json', 'src/content/hasselblad/photos.json');
const empty = args.includes('--empty'); // take all photos down again

const SETTINGS = 1; // count up after changing anything below, so that every picture is written again
const WIDTHS = [640, 1280, 2048];
const MAX_HEIGHT = 2560;
const LIMIT_KB = { 640: 120, 1280: 320, 2048: 700 }; // per file; the quality goes down until it fits
const FORMATS = {
  avif: { from: 60, to: 36, step: 6, make: (img, quality) => img.avif({ quality, effort: 4 }) },
  webp: { from: 82, to: 50, step: 8, make: (img, quality) => img.webp({ quality, effort: 5 }) },
};
const PICTURE = /\.(jpe?g|png|webp|tiff?|hei[cf]|avif)$/i;
const [LARGE_MB, FULL_MB] = [300, 700]; // GitHub Pages sites should stay under 1 GB, the models and all older versions included

const KEYS = {
  标题: 'title', title: 'title', 名称: 'title', 地点: 'place', place: 'place', 日期: 'date', 时间: 'date', date: 'date',
  相机: 'camera', camera: 'camera', 胶片: 'film', film: 'film',
};
const TEXTS = ['title', 'place', 'date', 'camera', 'film'];

const sha = (data) => createHash('sha256').update(data).digest('hex').slice(0, 8);
const natural = new Intl.Collator('zh', { numeric: true }).compare;
const kb = (bytes) => Math.round(bytes / 1024);

/** "雨后 / After rain" -> both languages; one alone is used for both. */
function bilingual(value) {
  const [zh, en] = value.split(/\s+\/\s+/);
  return en ? { zh, en } : zh;
}

/** 2025年4月12日, 2025.4, 2025/04/12 -> 2025-04-12, 2025-04 */
function isoDate(value) {
  const parts = value.match(/\d+/g);
  return parts?.[0].length === 4 ? parts.slice(0, 3).map((n) => n.padStart(2, '0')).join('-') : '';
}

/** Notepad may save Chinese as UTF-8 or as GBK. */
function readText(file) {
  const data = readFileSync(file);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(data); } catch { return new TextDecoder('gb18030').decode(data); }
}

/** The text file of a folder: lines "key: value", first about the series, then under the name of each picture. */
function readTexts(dir, names) {
  const texts = { series: {}, photos: new Map() };
  const file = readdirSync(dir).find((f) => /\.txt$/i.test(f));
  if (!file) return texts;
  let into = texts.series;
  for (const raw of readText(join(dir, file)).split(/\r?\n/)) {
    const row = raw.trim();
    if (!row || row.startsWith('#')) continue;
    const wanted = row.replace(/^\[(.+)\]$/, '$1').toLowerCase();
    const name = names.find((n) => n.toLowerCase() === wanted || basename(n, extname(n)).toLowerCase() === wanted);
    if (name) {
      texts.photos.set(name, into = {});
      continue;
    }
    const [, key, value] = row.match(/^([^:：=]+?)\s*[:：=]\s*(.*)$/) || [];
    const field = KEYS[key?.toLowerCase()];
    if (field) into[field] = field === 'date' ? isoDate(value) : value && bilingual(value);
    else console.warn(`  看不懂 ${join(dir, file)} 里的这一行，已跳过：${row}`);
  }
  return texts;
}

async function encode(source, width, format) {
  const { from, to, step, make } = FORMATS[format];
  const image = sharp(source).autoOrient().resize({ width, height: MAX_HEIGHT, fit: 'inside', withoutEnlargement: true });
  const pixels = await image.flatten({ background: '#ffffff' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const limit = LIMIT_KB[WIDTHS.find((w) => w >= width) ?? 2048] * 1024;
  let data;
  for (let quality = from; quality >= to; quality -= step) {
    data = await make(sharp(pixels.data, { raw: pixels.info }), quality).toBuffer();
    if (data.length <= limit) break;
  }
  const left = await sharp(data).metadata();
  if (left.exif || left.xmp || left.iptc || left.icc || left.orientation) throw new Error('metadata left in the output');
  return { data, width: pixels.info.width };
}

async function convert(source, id) {
  const { autoOrient: { width, height } } = await sharp(source).metadata();
  const most = Math.min(WIDTHS.at(-1), width, Math.floor((MAX_HEIGHT * width) / height));
  const widths = [];
  for (const w of [...WIDTHS.filter((v) => v < most * 0.9), most]) {
    for (const format of Object.keys(FORMATS)) {
      const file = await encode(source, w, format);
      if (!widths.includes(file.width)) widths.push(file.width);
      writeFileSync(join(OUT, `${id}-${file.width}.${format}`), file.data);
    }
  }
  const upright = sharp(source).autoOrient().flatten({ background: '#ffffff' });
  const { dominant: c } = await sharp(await upright.clone().resize(48, 48, { fit: 'inside' }).png().toBuffer()).stats(); // small, so that grain does not count
  const tiny = await upright.clone().resize({ width: width >= height ? 24 : 16 }).webp({ quality: 45 }).toBuffer();
  return {
    width, height, widths,
    color: `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`,
    preview: `data:image/webp;base64,${tiny.toString('base64')}`,
  };
}

const filesOf = (photo) => (photo.widths || []).flatMap((w) => Object.keys(FORMATS).map((f) => `${photo.id}-${w}.${f}`));

if (!existsSync(SRC) && !empty) {
  console.error(`没有找到 ${SRC}。什么都没有改动。\n照片放进这个文件夹后再运行；要清空网站上的照片，加 --empty。`);
  process.exit(1);
}
const before = existsSync(JSON_FILE) ? JSON.parse(readFileSync(JSON_FILE, 'utf8')) : { series: [], photos: [] };
const old = before.photos.filter((p) => !p.sample);
const folders = empty ? [] : ['', ...readdirSync(SRC, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(natural)]
  .map((name) => ({ name, files: readdirSync(join(SRC, name)).filter((f) => PICTURE.test(f)).sort(natural) }))
  .filter(({ files }) => files.length);
if (!folders.length && !empty && old.length) {
  console.error(`${SRC} 里没有照片，而网站上现在有 ${old.length} 张。什么都没有改动。\n真的要全部拿掉，加 --empty 再运行。`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const [series, photos, failed] = [[], [], []];
for (const { name, files } of folders) {
  const dir = join(SRC, name);
  const texts = readTexts(dir, files);
  let group;
  for (const file of files) {
    const source = readFileSync(join(dir, file));
    const id = sha(`${name}/${file}`.toLowerCase()); // the file's own name stays private
    const hash = sha(Buffer.concat([source, Buffer.from(String(SETTINGS))]));
    const known = old.find((p) => p.id === id);
    const was = known ?? old.find((p) => p.hash === hash);
    let made = known?.hash === hash && filesOf(known).every((f) => existsSync(join(OUT, f))) ? known : null;
    if (!made) {
      process.stdout.write(`  ${join(name, file)} … `);
      try {
        made = await convert(source, id);
        console.log(`${made.width}×${made.height}，${kb(filesOf({ id, ...made }).reduce((n, f) => n + statSync(join(OUT, f)).size, 0))} KB`);
      } catch (err) {
        const heic = /\.hei[cf]$/i.test(file) ? '（sharp 读不了苹果的 HEIC，请先导出成 JPG）' : '';
        console.log(`失败${heic}：${err.message.split('\n')[0]}`);
        failed.push(join(name, file));
        if (!known) continue;
        made = known;
      }
    }
    if (name && group === undefined) {
      group = series.length;
      const shown = name.replace(/^\d+[\s._-]+/, '');
      series.push({ title: texts.series.title || bilingual(shown) });
    }
    const { width, height, widths, color, preview } = made;
    const photo = { id, hash: made === known ? known.hash : hash, series: group, width, height, widths, color, preview };
    const given = texts.photos.get(file) || {};
    for (const key of TEXTS) {
      const value = key in given ? given[key] : was?.[key]; // an empty line takes a text away
      if (value) photo[key] = value;
    }
    photos.push(photo);
  }
}

// Only what an earlier run has written is ever removed.
const wanted = new Set(photos.flatMap(filesOf));
let gone = 0;
for (const file of old.flatMap(filesOf)) {
  if (wanted.has(file) || !existsSync(join(OUT, file))) continue;
  rmSync(join(OUT, file));
  gone += 1;
}

const data = photos.length ? { series, photos } : { sample: true, series: [], photos: samples() };
writeFileSync(JSON_FILE, `${JSON.stringify(data, null, 1)}\n`);

const total = [...wanted].reduce((n, f) => n + statSync(join(OUT, f)).size, 0) / 1048576;
console.log(photos.length ? `${photos.length} 张照片，${series.length} 个系列，共 ${total.toFixed(1)} MB` : '还没有照片，页面显示占位图。');
if (gone) console.log(`删掉了 ${gone} 个不再需要的文件`);
if (total > FULL_MB) console.warn(`太大了：GitHub Pages 的网站不能超过 1 GB，请减少照片。`);
else if (total > LARGE_MB) console.warn(`有点大了：GitHub Pages 的网站最好远低于 1 GB，可以少放几张。`);
if (failed.length) {
  console.warn(`没有处理成功：${failed.join('、')}`);
  process.exitCode = 1;
}
