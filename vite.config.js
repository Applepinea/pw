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

/** Lets the browser fetch the models while the scripts are still on their way: all are needed at the start, the iPod first. */
const fetchEarly = {
  name: 'fetch-early',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'script',
    injectTo: 'head',
    children: `if(!navigator.connection?.saveData)for(const [i,u] of ${JSON.stringify([
      ...Object.entries(versions).sort(([a]) => (a.includes('ipod') ? -1 : 0)).map(([url, v]) => `${url}?v=${v}`), 'basis/basis_transcoder.js', 'basis/basis_transcoder.wasm',
    ])}.entries()){const l=document.createElement('link');l.rel='preload';l.as='fetch';l.crossOrigin='anonymous';if(i)l.fetchPriority='low';l.href=u;document.head.append(l)}`,
  }],
};

export default defineConfig({
  plugins: [fetchEarly],
  // Relative base: the same build works on GitHub Pages sub-paths and on a custom domain.
  base: './',
  define: { __MODEL_VERSIONS__: JSON.stringify(versions), __BUILD__: JSON.stringify(build) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined), // fonts stay out of the styles
  },
});
