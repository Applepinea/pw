// Usage: node tools/pipeline/optimize.mjs <in.glb> <out.glb> [--size 1024] [--main-size 2048]
//        [--main <texture or material name regex>] [--quality 85]
// Not `gltf-transform optimize`: that flattens the scene, joins meshes and quantizes positions, which breaks
// pivots, empties such as wheel_center, and button origins. Positions stay float32 here; meshopt still packs them.
// UVs are kept even without a texture: the site puts a CanvasTexture on screen meshes.
// Textures become WebP. KTX2 can be added here once KTX-Software is installed.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const [input, output] = args;
const size = Number(opt('size', 1024));
const mainSize = Number(opt('main-size', 2048));
const main = opt('main', null) && new RegExp(opt('main'), 'i');
const quality = Number(opt('quality', 85));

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
for (const t of doc.getRoot().listTextures()) {
  const max = mainTextures.has(t) ? mainSize : size;
  const isNormal = doc.getRoot().listMaterials().some((m) => m.getNormalTexture() === t);
  const meta = await sharp(t.getImage()).metadata();
  const img = sharp(t.getImage()).resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true });
  t.setImage(new Uint8Array(await img.webp({ quality: isNormal ? Math.max(quality, 90) : quality, smartSubsample: true }).toBuffer()))
    .setMimeType('image/webp');
  if (t.getURI()) t.setURI(t.getURI().replace(/\.\w+$/, '.webp'));
  console.log(`texture ${t.getName()}: ${meta.width}x${meta.height} -> max ${max}, ${(t.getImage().length / 1024).toFixed(0)} KB`);
}

doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
doc.createExtension(EXTTextureWebP).setRequired(true);
await io.write(output, doc);
