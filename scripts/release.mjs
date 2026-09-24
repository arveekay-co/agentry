#!/usr/bin/env node
// release.mjs — tag every shipping plugin whose current version has no release tag yet.
//
// Stateless and idempotent: for each plugin in either stable catalog, read the version from
// build/.claude-plugin/plugin.json; if tag <name>--v<version> is missing, create it on HEAD and,
// unless the version is a -rc.N pre-release, force-move <name>--stable (the ref both stable
// catalogs pin) to HEAD. Re-running on the same commit is a no-op. CI runs this on every push
// to main; flow: plugins/README.md > ## Releasing a plugin.
//
// Usage (from the repo root):
//   node scripts/release.mjs --dry-run   # print the plan, touch nothing
//   node scripts/release.mjs             # tag and push to origin
//   node scripts/release.mjs --no-push   # tag locally only (tests)
//   --repo <dir>                         # repo root (default: the directory above scripts/)

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const push = !args.includes('--no-push');
const repoIdx = args.indexOf('--repo');
const repoRoot = repoIdx >= 0 ? path.resolve(args[repoIdx + 1]) : path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const git = (...a) => execFileSync('git', a, { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tagExists = (t) => {
  try {
    git('rev-parse', '-q', '--verify', `refs/tags/${t}`);
    return true;
  } catch {
    return false;
  }
};

// Stable catalogs are the release fence: a plugin absent from both never ships.
const catalogs = [path.join('.claude-plugin', 'marketplace.json'), path.join('.agents', 'plugins', 'marketplace.json')];
const shipping = new Map(); // name -> build path
for (const c of catalogs) {
  const file = path.join(repoRoot, c);
  if (!fs.existsSync(file)) continue;
  for (const e of JSON.parse(fs.readFileSync(file, 'utf8')).plugins ?? []) {
    if (e.source?.path) shipping.set(e.name, e.source.path);
  }
}
if (!shipping.size) {
  console.error('release: no plugins found in the stable catalogs');
  process.exit(1);
}

const plan = [];
for (const [name, buildPath] of [...shipping].sort()) {
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, buildPath, '.claude-plugin', 'plugin.json'), 'utf8'));
  if (manifest.name !== name) {
    console.error(`release: catalog entry "${name}" points at manifest "${manifest.name}" — run scripts/validate.mjs`);
    process.exit(1);
  }
  const tag = `${name}--v${manifest.version}`;
  if (tagExists(tag)) {
    console.log(`skip  ${tag} exists`);
    continue;
  }
  plan.push({ tag, stable: /-rc\.\d+$/.test(manifest.version) ? null : `${name}--stable` });
}

if (!plan.length) {
  console.log('release: nothing to release');
  process.exit(0);
}

if (process.env.GITHUB_ACTIONS && !dryRun) {
  git('config', 'user.name', 'github-actions[bot]');
  git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
}

for (const { tag, stable } of plan) {
  console.log(`${dryRun ? 'plan ' : 'tag  '} ${tag}${stable ? ` + move ${stable}` : ' (pre-release: --stable unchanged)'}`);
  if (dryRun) continue;
  git('tag', tag, 'HEAD');
  if (stable) git('tag', '-f', stable, 'HEAD');
  if (push) {
    git('push', 'origin', `refs/tags/${tag}`);
    if (stable) git('push', '-f', 'origin', `refs/tags/${stable}`);
  }
}
