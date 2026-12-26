// Usage: node tools/content/covers.mjs [--force <id>] [--dry] [--redo]
// Fetches the covers for the library (src/content/ndsl/library.json) into public/covers/. Runs on the owner's computer
// only: the key for SteamGridDB must not get into the site or the repository. It is read from STEAMGRIDDB_API_KEY or
// from .env.local (ignored by git) and never printed.
// A picture in assets-src/covers/<id>.(jpg|png|webp) always wins, for every category. Next comes what
// tools/content/cover-sources.json names for a game, without a key:
//   "steam:620"              the upright picture of that shop page
//   "box:gba/Mother 3 (Japan)"  a scan of the box from github.com/libretro-thumbnails, used as it is:
//                            the site then leaves out the console's band it would draw itself (object.js)
// All other games are looked up on SteamGridDB, which only knows games.
// Every picture is made small in the same way, in two sizes: <id>.webp for the hand, <id>-s.webp for the shelf. What was
// fetched is kept in assets-src/covers-web/ (not in git), so --redo can make them all again without asking anyone.
// API: https://www.steamgriddb.com/api/v2 (version 2.10.0). STEAMGRIDDB_URL and COVERS_WEB point tests at a mock server.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { FORMATS } from '../../src/content/ndsl/formats.js';

const root = process.env.COVERS_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const at = (...p) => path.join(root, ...p);
const LIST = at('src/content/ndsl/library.json');
const INDEX = at('src/content/ndsl/covers.json');
const OUT = at('public/covers');
const LOCAL = at('assets-src/covers');
const KEPT = at('assets-src/covers-web');
const SOURCES = at('tools/content/cover-sources.json');
const API = (process.env.STEAMGRIDDB_URL || 'https://www.steamgriddb.com/api/v2').replace(/\/$/, '');
const SIZE = { tall: ['600x900'], square: ['1024x1024', '512x512'] };
const WEB = process.env.COVERS_WEB; // tests only
const STEAM_API = `${WEB || 'https://api.steampowered.com'}/IStoreBrowseService/GetItems/v1/`;
const STEAM_FILES = `${WEB || 'https://shared.akamai.steamstatic.com'}/store_item_assets/`;
const BOX_FILES = `${WEB || 'https://raw.githubusercontent.com'}/libretro-thumbnails/`;
const REPOS = { nes: 'Nintendo_-_Nintendo_Entertainment_System', snes: 'Nintendo_-_Super_Nintendo_Entertainment_System', n64: 'Nintendo_-_Nintendo_64', gb: 'Nintendo_-_Game_Boy', gbc: 'Nintendo_-_Game_Boy_Color', gba: 'Nintendo_-_Game_Boy_Advance', gc: 'Nintendo_-_GameCube', wii: 'Nintendo_-_Wii', wiiu: 'Nintendo_-_Wii_U', ds: 'Nintendo_-_Nintendo_DS', '3ds': 'Nintendo_-_Nintendo_3DS', ps1: 'Sony_-_PlayStation', ps2: 'Sony_-_PlayStation_2', ps3: 'Sony_-_PlayStation_3', psp: 'Sony_-_PlayStation_Portable', vita: 'Sony_-_PlayStation_Vita', saturn: 'Sega_-_Saturn', md: 'Sega_-_Mega_Drive_-_Genesis', dc: 'Sega_-_Dreamcast' };
const SIZES = { '': [480, 74], '-s': [260, 70] }; // width and quality: an opened box on a computer; one on the shelf
const PAUSE_MS = 350; // between games, to be a polite guest
const AT_ONCE = 6; // for the sources that serve plain files
const LARGEST = 20 * 1024 * 1024;

const args = process.argv.slice(2);
const force = args.includes('--force') ? args[args.indexOf('--force') + 1] : null;
const dry = args.includes('--dry');
const redo = args.includes('--redo');

/** Something the owner has to know about and that ends the run. */
class Stop extends Error {}

function readKey() {
  if (process.env.STEAMGRIDDB_API_KEY) return process.env.STEAMGRIDDB_API_KEY.trim();
  if (!existsSync(at('.env.local'))) return '';
  const line = readFileSync(at('.env.local'), 'utf8').split(/\r?\n/).find((l) => /^\s*STEAMGRIDDB_API_KEY\s*=/.test(l));
  return line ? line.slice(line.indexOf('=') + 1).trim().replace(/^(["'])(.*)\1$/, '$2') : '';
}

const key = readKey();
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

async function ask(route) {
  let res;
  try {
    res = await fetch(API + route, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  } catch (err) {
    throw new Stop(`连不上 SteamGridDB（${err.cause?.code || err.name}）。检查网络后再运行一次，已经下载好的不会重来。`);
  }
  if (res.status === 401 || res.status === 403) throw new Stop('SteamGridDB 不接受这个密钥。到 https://www.steamgriddb.com/profile/preferences 重新生成，再更新 .env.local。');
  if (res.status === 429) {
    const after = Number(res.headers.get('retry-after'));
    throw new Stop(`请求太多，被 SteamGridDB 限流了。${after ? `${Math.ceil(after / 60)} 分钟` : '过一会儿'}后再运行一次，会从没下载的接着来。`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`SteamGridDB 返回 ${res.status}`);
  const body = await res.json();
  return body.success ? body.data : null;
}

const textOf = (v, lang) => (v && typeof v === 'object' ? v[lang] : v);

/** The game's number and name on SteamGridDB: given by hand, or the first thing found. */
async function findGame(item) {
  if (Number.isInteger(item.sgdb)) return { id: item.sgdb, name: `#${item.sgdb}` };
  const words = [item.search, textOf(item.title, 'en'), textOf(item.title, 'zh')].filter(Boolean);
  for (const word of new Set(item.search ? [item.search] : words)) {
    const found = await ask(`/search/autocomplete/${encodeURIComponent(word)}`);
    const same = found?.find((g) => g.name.toLowerCase() === word.toLowerCase());
    if (found?.length) return same ?? found[0];
  }
  return null;
}

/** The best rated still picture in the wanted shape, or else in the other one. */
async function findGrid(game, square) {
  for (const sizes of square ? [SIZE.square, SIZE.tall] : [SIZE.tall, SIZE.square]) {
    const query = new URLSearchParams({ dimensions: sizes.join(), types: 'static', nsfw: 'false', humor: 'false' });
    const grids = await ask(`/grids/game/${game.id}?${query}`);
    // Filtered again here, in case the service ignores one of these.
    const good = grids?.filter((g) => !g.nsfw && !g.humor && !g.tags?.some((t) => t === 'nsfw' || t === 'humor'));
    if (good?.length) return good.reduce((a, b) => ((b.score ?? 0) > (a.score ?? 0) ? b : a));
  }
  return null;
}

async function download(address) {
  const url = new URL(address);
  if (!process.env.STEAMGRIDDB_URL && !(url.protocol === 'https:' && /(^|\.)(steamgriddb\.com|steamstatic\.com|raw\.githubusercontent\.com)$/.test(url.hostname))) throw new Error(`图片地址不对：${url.hostname}`);
  const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`图片下载失败（${res.status}）`);
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length > LARGEST) throw new Error('图片太大');
  return data;
}

/** Writes the pictures for the site and returns a short mark that changes with them. */
async function save(id, picture) {
  const flat = await sharp(picture, { limitInputPixels: 6e7 }).rotate().flatten({ background: '#fff' }).toColourspace('srgb').png({ compressionLevel: 1 }).toBuffer();
  mkdirSync(OUT, { recursive: true });
  const mark = createHash('sha256');
  for (const [end, [width, quality]] of Object.entries(SIZES)) {
    const webp = await sharp(flat).resize({ width, height: Math.round(width * 1.6), fit: 'inside', withoutEnlargement: true }).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
    writeFileSync(path.join(OUT, `${id}${end}.webp`), webp);
    mark.update(webp);
  }
  return mark.digest('hex').slice(0, 8);
}

/** What was fetched before, or what fetch() gets now. */
async function original(id, fetchIt) {
  const file = path.join(KEPT, id);
  if (existsSync(file) && force !== id) return readFileSync(file);
  const data = await fetchIt();
  mkdirSync(KEPT, { recursive: true });
  writeFileSync(file, data);
  return data;
}

/** Where Steam keeps the upright pictures of these shop pages. */
async function steamPictures(ids) {
  const found = {};
  for (let i = 0; i < ids.length; i += 40) {
    const ask = { ids: ids.slice(i, i + 40).map((appid) => ({ appid })), context: { language: 'english', country_code: 'US' }, data_request: { include_assets: true } };
    const res = await fetch(`${STEAM_API}?input_json=${encodeURIComponent(JSON.stringify(ask))}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Stop(`Steam 返回 ${res.status}，过一会儿再运行一次。`);
    for (const { id, assets } of (await res.json()).response?.store_items ?? []) {
      const file = assets?.library_capsule_2x ?? assets?.library_capsule;
      if (file) found[id] = STEAM_FILES + assets.asset_url_format.replace('${FILENAME}', file);
    }
  }
  return found;
}

const localOf = (id) => ['jpg', 'jpeg', 'png', 'webp'].map((e) => path.join(LOCAL, `${id}.${e}`)).find(existsSync);

async function main() {
  const library = JSON.parse(readFileSync(LIST, 'utf8'));
  const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};
  const sources = existsSync(SOURCES) ? JSON.parse(readFileSync(SOURCES, 'utf8')) : {};
  // In the order of the list and one to a line, so that a change is easy to see
  const store = () => {
    const there = all.map(({ id }) => id).filter((id) => index[id]);
    writeFileSync(INDEX, there.length ? `{\n${there.map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(index[id])}`).join(',\n')}\n}\n` : '{}\n');
  };
  const all = Object.entries(library).flatMap(([category, items]) => items.map((item) => ({ ...item, category })));
  const count = { local: 0, loaded: 0, kept: 0, missing: [] };

  const seen = new Set();
  for (const { id, format, platform } of all) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id ?? '')) throw new Stop(`id 只能用小写字母、数字和连字符：${JSON.stringify(id)}`);
    if (seen.has(id)) throw new Stop(`id 重复了：${id}`);
    if (!FORMATS[format]) throw new Stop(`${id} 的 format 不认识：${JSON.stringify(format)}。可以用的写在 src/content/ndsl/library.md。`);
    if (platform !== undefined && !FORMATS[platform]) throw new Stop(`${id} 的 platform 不认识：${JSON.stringify(platform)}。写法和 format 一样。`);
    seen.add(id);
  }

  const wanted = [];
  const named = [];
  for (const item of all) {
    const file = localOf(item.id);
    if (file) {
      if (dry) console.log(`本地图片  ${item.id}`);
      else {
        try {
          index[item.id] = { v: await save(item.id, readFileSync(file)), local: true };
        } catch {
          count.missing.push(`${item.id}：${path.relative(root, file)} 打不开，可能不是图片`);
          continue;
        }
        store();
      }
      count.local += 1;
    } else if (index[item.id] && Object.keys(SIZES).every((end) => existsSync(path.join(OUT, `${item.id}${end}.webp`))) && force !== item.id && !redo) count.kept += 1;
    else if (item.sample) continue;
    else if (sources[item.id]) named.push(item);
    else if (item.category === 'games') wanted.push(item);
    else count.missing.push(`${item.id}：SteamGridDB 只有游戏，请把图片放进 assets-src/covers/${item.id}.jpg`);
  }

  const pictures = named.length ? await steamPictures(named.map(({ id }) => sources[id].match(/^steam:(\d+)$/)?.[1]).filter(Boolean).map(Number)) : {};
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (named.length) {
      const { id } = named.shift();
      const [kind, ref] = [sources[id].slice(0, sources[id].indexOf(':')), sources[id].slice(sources[id].indexOf(':') + 1)];
      const [console_, name] = [ref.slice(0, ref.indexOf('/')), ref.slice(ref.indexOf('/') + 1)];
      const address = kind === 'steam' ? pictures[ref] : kind === 'box' && REPOS[console_] && `${BOX_FILES}${REPOS[console_]}/master/Named_Boxarts/${encodeURIComponent(`${name}.png`)}`;
      if (!address) count.missing.push(`${id}：${sources[id]} 没有竖版封面，在 cover-sources.json 里删掉这一项就会去 SteamGridDB 找`);
      else if (dry) console.log(`会下载  ${id}  ←  ${sources[id]}`);
      else {
        try {
          const picture = await original(id, async () => {
            const data = await download(address);
            const other = data.length < 300 && data.toString().match(/^[^/\n]+\.png$/)?.[0]; // the same box under another name
            return other ? download(new URL(encodeURIComponent(other), address).href) : data;
          });
          const v = await save(id, picture);
          index[id] = kind === 'steam' ? { v, steam: Number(ref) } : { v, box: REPOS[console_] };
          count.loaded += 1;
        } catch (err) {
          count.missing.push(`${id}：${sources[id]}，${err.message}`);
        }
      }
    }
  }));
  if (!dry) store();

  if (wanted.length && !key) {
    throw new Stop(`还有 ${wanted.length} 个游戏没有封面，但没找到 SteamGridDB 的密钥。
  1. 登录 https://www.steamgriddb.com，在 Preferences 的 API 页生成一个密钥
  2. 在项目根目录新建 .env.local，写一行：STEAMGRIDDB_API_KEY=你的密钥
  3. 再运行一次。这个文件不会进 git，也不要发给别人。`);
  }

  for (const item of wanted) {
    const name = textOf(item.title, 'zh') ?? textOf(item.title, 'en') ?? item.id;
    try {
      const game = await findGame(item);
      if (!game) {
        count.missing.push(`${item.id}：没搜到“${item.search ?? name}”。加一个 search（英文原名）或 sgdb（网址里的数字）再试`);
        continue;
      }
      const grid = await findGrid(game, FORMATS[item.format].square);
      if (!grid) {
        count.missing.push(`${item.id}：“${game.name}”没有合适的封面，请自己放一张到 assets-src/covers/`);
        continue;
      }
      console.log(`${dry ? '会下载' : '下载'}  ${item.id}  ←  ${game.name}（作者 ${grid.author?.name ?? '未知'}）`);
      if (!dry) {
        const v = await save(item.id, await original(item.id, () => download(grid.url)));
        index[item.id] = { v, grid: grid.id, author: grid.author?.name ?? 'SteamGridDB' };
        store();
      }
      count.loaded += 1;
    } catch (err) {
      if (err instanceof Stop) throw err;
      count.missing.push(`${item.id}：${err.message}`);
    }
    await wait(process.env.STEAMGRIDDB_URL ? 0 : PAUSE_MS);
  }

  console.log(`\n本地图片 ${count.local}，新下载 ${count.loaded}，已有 ${count.kept}，缺 ${count.missing.length}`);
  for (const line of count.missing) console.log(`  缺  ${line}`);
  if (count.loaded) console.log('搜索结果不一定对，请看一眼 public/covers/ 里的图。不对的话给那一项加 sgdb，再用 --force <id> 重下。');
}

try {
  await main();
} catch (err) {
  console.error(err instanceof Stop ? `\n${err.message}` : err);
  process.exitCode = 1;
}
