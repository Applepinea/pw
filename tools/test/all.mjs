// Usage: node tools/test/all.mjs [e2e | pages]
// Runs the whole test suite in parts, five at a time, and prints only what failed plus one line for each part.
// Full output: .tmp/test-<n>.txt. Exit code 1 when anything failed.
import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, readFileSync } from 'node:fs';

const which = process.argv[2];
const e2e = ['mobile-real', 'desktop-real'].flatMap((run) => [
  ['e2e', '--only', run, '--part', 'devices', '--ids', 'f1'],
  ['e2e', '--only', run, '--part', 'devices', '--ids', 'ipod,ndsl,hasselblad'],
  ['e2e', '--only', run, '--part', 'page'],
  ['e2e', '--only', run, '--part', 'home'],
]).concat([['e2e', '--only', 'mobile-placeholder'], ['e2e', '--only', 'desktop-placeholder']]);
const pages = [['ipod'], ['ndsl', '--part', 'shelf'], ['ndsl', '--part', 'boxes1'], ['ndsl', '--part', 'boxes2'], ['f1'], ['hasselblad']].filter(([id]) => existsSync(`tools/test/${id}.mjs`));
const queue = [...(which === 'e2e' ? [] : pages), ...(which === 'pages' ? [] : e2e)]; // the longest first
let failed = 0;
let n = 0;

async function worker() {
  for (let job = queue.shift(); job; job = queue.shift()) {
    n += 1;
    const file = `.tmp/test-${n}.txt`;
    const start = Date.now();
    const code = await new Promise((done) => {
      const out = createWriteStream(file);
      const child = spawn(process.execPath, [`tools/test/${job[0]}.mjs`, ...job.slice(1), ...(job[0] === 'e2e' ? ['--shots', `.tmp/shots-${n}`] : [])]);
      child.stdout.pipe(out);
      child.stderr.pipe(out);
      child.on('close', (c) => out.end(() => done(c)));
    });
    if (code) failed += 1;
    const lines = readFileSync(file, 'utf8').split('\n').filter((l, i, all) => /FAIL|rror:/.test(l) || (i && /console errors/.test(all[i - 1]) && /FAIL/.test(all[i - 1])));
    console.log(`${code ? 'FAILED' : 'passed'}  ${job.join(' ')}  ${((Date.now() - start) / 1000).toFixed(0)} s  ${file}${lines.length ? `\n  ${lines.join('\n  ')}` : ''}`);
  }
}

await Promise.all([0, 1, 2, 3, 4].map(async (k) => { await new Promise((r) => { setTimeout(r, k * 1500); }); await worker(); }));
process.exit(failed ? 1 : 0);
