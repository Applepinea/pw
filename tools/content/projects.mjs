// Usage: node tools/content/projects.mjs
// Fetches language, stars, last push and latest release of the repositories listed in src/content/f1/projects.json with
// the GitHub command line (`gh`, signed in; read only) and writes src/content/f1/github.json. The site itself never
// calls GitHub. Repositories that are not public are refused.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../../src/content/f1/', import.meta.url);
const { owner, projects } = JSON.parse(readFileSync(new URL('projects.json', dir), 'utf8'));

function api(path) {
  try {
    return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  } catch (err) {
    if (/HTTP 404/.test(err.stderr)) return null;
    throw new Error(`gh api ${path}: ${err.stderr || err.message}`);
  }
}

const repos = {};
for (const { repo } of projects) {
  if (!repo) continue;
  const info = api(`repos/${owner}/${repo}`);
  if (!info) throw new Error(`${owner}/${repo} does not exist`);
  if (info.private) throw new Error(`${owner}/${repo} is not public; take it out of projects.json`);
  const release = api(`repos/${owner}/${repo}/releases/latest`);
  repos[repo] = {
    url: info.html_url,
    language: info.language,
    stars: info.stargazers_count,
    pushed: info.pushed_at,
    release: release && { tag: release.tag_name, date: release.published_at, url: release.html_url },
  };
  console.log(`${repo}: ${info.language}, ${info.stargazers_count} stars, ${info.pushed_at}, ${release?.tag_name ?? 'no release'}`);
}
writeFileSync(new URL('github.json', dir), `${JSON.stringify({ fetched: new Date().toISOString().slice(0, 10), repos }, null, 2)}\n`);
