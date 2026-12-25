import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// "models/x.glb" -> short content hash, added to the URL in src/core/loader.js.
const models = readdirSync('public/models').filter((f) => f.endsWith('.glb'));
const versions = Object.fromEntries(
  models.map((f) => [
    `models/${f}`,
    createHash('sha256').update(readFileSync(`public/models/${f}`)).digest('hex').slice(0, 8),
  ]),
);

// Shown in the frame rate panel (?fps), so a recording says which version it is.
let build = 'dev';
try { build = execSync('git rev-parse --short HEAD').toString().trim(); } catch { /* not a checkout */ }

export default defineConfig({
  // Relative base: the same build works on GitHub Pages sub-paths and on a custom domain.
  base: './',
  define: { __MODEL_VERSIONS__: JSON.stringify(versions), __BUILD__: JSON.stringify(build) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
