// Usage: node tools/pipeline/build.mjs <id> [--skip-blender] [optimize options]
// Blender script -> .tmp/<id>/raw.glb -> remove what is never seen (.tmp/<id>/seen.glb) -> optimize -> public/models/<id>.glb -> check. Repeatable.
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLENDER, ROOT, devices } from './devices.mjs';

const [id, ...more] = process.argv.slice(2);
const rest = more.filter((a) => a !== '--skip-blender'); // reuse raw.glb from the last time
const def = devices[id];
if (!def) { console.error(`Unknown id. Use one of: ${Object.keys(devices).join(', ')}`); process.exit(2); }

const cwd = fileURLToPath(ROOT);
const raw = `.tmp/${id}/raw.glb`;
mkdirSync(new URL(`.tmp/${id}`, ROOT), { recursive: true });
mkdirSync(new URL('public/models', ROOT), { recursive: true });
const again = rest.length === more.length;
if (again) rmSync(new URL(raw, ROOT), { force: true });

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (r.error) throw r.error;
  return r.status;
}
const blender = again && run(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1',
  '-P', `tools/blender/process_${id}.py`, '--', def.source, raw]);
if (blender || !existsSync(new URL(raw, ROOT))) { console.error('Blender step failed'); process.exit(1); }
const seen = `.tmp/${id}/seen.glb`;
if (run(process.execPath, ['tools/pipeline/cull-hidden.mjs', id, raw, seen])) process.exit(1);
// Each device keeps its own optimize options in def.optimize; the command line adds to them.
if (run(process.execPath, ['tools/pipeline/optimize.mjs', seen, `public/models/${id}.glb`, ...(def.optimize ?? []), ...rest])) process.exit(1);
process.exit(run(process.execPath, ['tools/pipeline/check-model.mjs', `public/models/${id}.glb`]));
