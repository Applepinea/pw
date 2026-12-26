// Usage: node tools/pipeline/optimize.mjs <in.glb> <out.glb> [--size 1024] [--main-size 2048]
//        [--main <texture or material name regex>] [--texture ktx2|webp] [--quality 85 (webp)]
//        [--qlevel 255 (ETC1S)] [--normal-codec uastc|etc1s] [--color-codec etc1s|uastc] [--data-codec etc1s|uastc (roughness, occlusion)] [--normal-rdo 1 (UASTC, higher = smaller)]
// Not `gltf-transform optimize`: that flattens the scene, joins meshes and quantizes positions, which breaks
// pivots, empties such as wheel_center, and button origins. Positions stay float32 here; meshopt still packs them.
// UVs are kept even without a texture: the site puts a CanvasTexture on screen meshes.
// Textures become KTX2, which stays compressed in GPU memory: UASTC for normal maps (ETC1S makes them blocky),
// ETC1S for the rest (it tints plain white slightly green; --color-codec uastc avoids that). Needs KTX-Software; --texture webp is the fallback without it.
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { KTX } from './devices.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const [input, output] = args;
const size = Number(opt('size', 1024));
const mainSize = Number(opt('main-size', 2048));
const main = opt('main', null) && new RegExp(opt('main'), 'i');
const quality = Number(opt('quality', 85));
const format = opt('texture', 'ktx2');
const qlevel = opt('qlevel', '255');
const normalCodec = opt('normal-codec', 'uastc');
const colorCodec = opt('color-codec', 'etc1s');
const dataCodec = opt('data-codec', 'etc1s');
const normalRdo = opt('normal-rdo', '1');

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(input);

await doc.transform(
  dedup(),
  prune({ keepLeaves: true, keepExtras: true, keepAttributes: true }),
  weld(),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD_\d+|COLOR_\d+)$/ }),
);

// "Main" textures: base colour textures, or those matching --main by texture or material name.
const mainTextures = new Set();
for (const m of doc.getRoot().listMaterials()) {
  for (const t of [m.getBaseColorTexture(), m.getNormalTexture(), m.getMetallicRoughnessTexture()]) {
    if (!t) continue;
    const hit = main ? main.test(t.getName()) || main.test(m.getName()) : t === m.getBaseColorTexture();
    if (hit) mainTextures.add(t);
  }
}
doc.getRoot().listTextures().forEach((t, i) => { if (!t.getName()) t.setName(`tex_${i}`); });
const run = promisify(execFile);
const tmp = await mkdtemp(join(tmpdir(), 'pw-ktx-'));

async function toKtx2(img, i, { isNormal, isColor }) {
  const src = join(tmp, `${i}.png`);
  const dst = join(tmp, `${i}.ktx2`);
  const { isOpaque } = await sharp(await img.clone().png().toBuffer()).stats();
  await (isOpaque ? img.removeAlpha() : img.ensureAlpha()).toColourspace('srgb').png().toFile(src);
  const channels = isOpaque ? 'R8G8B8' : 'R8G8B8A8';
  await run(KTX, ['create', '--format', `${channels}_${isColor ? 'SRGB' : 'UNORM'}`,
    '--assign-tf', isColor ? 'srgb' : 'linear', '--generate-mipmap',
    ...((isNormal ? normalCodec : isColor ? colorCodec : dataCodec) === 'uastc'
      ? ['--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', normalRdo, '--zstd', '18']
      : ['--encode', 'basis-lz', '--clevel', '3', '--qlevel', qlevel]),
    src, dst]);
  return readFile(dst);
}

try {
  const materials = doc.getRoot().listMaterials();
  await Promise.all(doc.getRoot().listTextures().map(async (t, i) => {
    const max = mainTextures.has(t) ? mainSize : size;
    const isNormal = materials.some((m) => m.getNormalTexture() === t);
    const isColor = materials.some((m) => m.getBaseColorTexture() === t || m.getEmissiveTexture() === t);
    const meta = await sharp(t.getImage()).metadata();
    // Block compression needs multiples of 4.
    const scale = Math.min(1, max / Math.max(meta.width, meta.height));
    const [w, h] = [meta.width, meta.height].map((v) => Math.max(4, Math.round((v * scale) / 4) * 4));
    const img = sharp(t.getImage()).resize(w, h, { fit: 'fill' });
    const data = format === 'ktx2'
      ? await toKtx2(img, i, { isNormal, isColor })
      : await img.webp({ quality: isNormal ? Math.max(quality, 90) : quality, smartSubsample: true }).toBuffer();
    t.setImage(new Uint8Array(data)).setMimeType(`image/${format}`);
    if (t.getURI()) t.setURI(t.getURI().replace(/\.\w+$/, `.${format}`));
    console.log(`texture ${t.getName()}: ${meta.width}x${meta.height} -> ${w}x${h}, ${(data.length / 1024).toFixed(0)} KB`);
  }));
} finally {
  await rm(tmp, { recursive: true, force: true });
}

doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
doc.createExtension(format === 'ktx2' ? KHRTextureBasisu : EXTTextureWebP).setRequired(true);
await io.write(output, doc);
