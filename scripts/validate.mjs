#!/usr/bin/env node
// validate.mjs — repo-wide consistency gate for plugins and catalogs, for both hosts.
//
// Checks plugin manifests (.claude-plugin always, .codex-plugin when present, same version),
// the four catalogs (stable + dev, per host), skill frontmatter, vendored-tree integrity, and —
// when the `claude` CLI is on PATH — `claude plugin validate --strict`. Reports every problem in
// one run; exits 1 on any error. Rules: AGENTS.md §Per-plugin contract and §Host support.
//
// Usage (from the repo root):
//   node scripts/validate.mjs            # claude CLI optional (warns when missing)
//   node scripts/validate.mjs --ci       # claude CLI required
//   node scripts/validate.mjs --skip-claude --repo <dir>   # tests

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_URL = 'https://github.com/arveekay-co/agentry.git';
const STABLE = 'agentry';
const DEV = 'agentry-dev';
const SEMVER = /^\d+\.\d+\.\d+(-rc\.\d+)?$/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const repoIdx = args.indexOf('--repo');
const repoRoot = repoIdx >= 0 ? path.resolve(args[repoIdx + 1]) : path.dirname(scriptsDir);

const errors = [];
const warnings = [];
const rel = (p) => path.relative(repoRoot, p) || '.';
const error = (file, msg) => errors.push([rel(file), msg]);
const warn = (file, msg) => warnings.push([rel(file), msg]);

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    error(file, fs.existsSync(file) ? `invalid JSON: ${e.message}` : 'missing');
    return null;
  }
}

const dirsAt = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
        .map((e) => path.join(dir, e.name))
        .sort()
    : [];

// ---------- plugins ----------

// Plugins live at plugins/<name>/build or plugins/<category>/<name>/build.
const pluginsDir = path.join(repoRoot, 'plugins');
const buildDirs = dirsAt(pluginsDir)
  .flatMap((d) => [d, ...dirsAt(d)])
  .map((d) => path.join(d, 'build'))
  .filter((b) => fs.existsSync(b));

const plugins = new Map(); // buildDir -> { name, version, codex }

for (const build of buildDirs) {
  const ccPath = path.join(build, '.claude-plugin', 'plugin.json');
  if (!fs.existsSync(ccPath)) {
    error(build, 'build/ has no .claude-plugin/plugin.json — every plugin ships one');
    continue;
  }
  const cc = readJson(ccPath);
  if (!cc) continue;
  for (const f of ['name', 'version', 'description', 'license']) {
    if (typeof cc[f] !== 'string' || !cc[f]) error(ccPath, `missing required field: ${f}`);
  }
  if (!cc.author) warn(ccPath, 'missing recommended field: author');
  if (cc.name && !KEBAB.test(cc.name)) error(ccPath, `name "${cc.name}" is not kebab-case`);
  if (cc.version && !SEMVER.test(cc.version)) error(ccPath, `version "${cc.version}" is not MAJOR.MINOR.PATCH[-rc.N]`);

  const cxPath = path.join(build, '.codex-plugin', 'plugin.json');
  let codex = false;
  if (fs.existsSync(cxPath)) {
    const cx = readJson(cxPath);
    if (cx) {
      codex = true;
      if (cx.name !== cc.name) error(cxPath, `name "${cx.name}" differs from .claude-plugin name "${cc.name}"`);
      if (cx.version !== cc.version) error(cxPath, `version "${cx.version}" differs from .claude-plugin version "${cc.version}" — bump both`);
      for (const f of ['skills', 'mcpServers', 'apps', 'hooks']) {
        const v = cx[f];
        for (const p of typeof v === 'string' ? [v] : Array.isArray(v) ? v : []) {
          if (!p.startsWith('./')) error(cxPath, `${f} path "${p}" must start with ./`);
        }
      }
    }
  }
  plugins.set(build, { name: cc.name, version: cc.version, codex, cc });
}
// A gate whose pass signal is silence must prove it looked at something.
if (!plugins.size) error(pluginsDir, 'no plugins found under plugins/*/build or plugins/*/*/build');

// ---------- skills ----------

function frontmatter(file) {
  const text = fs.readFileSync(file, 'utf8');
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!m) return null;
  const out = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(lines[i]);
    if (!kv) continue;
    let value = kv[2].trim();
    if (value === '' || /^[>|][-+]?$/.test(value)) {
      // block scalar or nested map: gather the indented continuation lines
      const block = [];
      // Blank lines belong to the block; it ends at the first non-indented, non-blank line.
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === '')) block.push(lines[++i].trim());
      value = block.join(value.startsWith('|') ? '\n' : ' ').replace(/ {2,}/g, ' ').trim();
    }
    out[kv[1]] = value.replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

function skillDirs(build, cc) {
  const roots = ['./skills/'];
  if (cc.skills) roots.push(...(Array.isArray(cc.skills) ? cc.skills : [cc.skills]));
  const out = new Set();
  for (const r of roots) {
    const abs = path.join(build, r);
    if (fs.existsSync(path.join(abs, 'SKILL.md'))) out.add(abs);
    for (const d of dirsAt(abs)) if (fs.existsSync(path.join(d, 'SKILL.md'))) out.add(d);
  }
  return [...out];
}

for (const [build, p] of plugins) {
  for (const dir of skillDirs(build, p.cc)) {
    const file = path.join(dir, 'SKILL.md');
    const fm = frontmatter(file);
    if (!fm) {
      error(file, 'no YAML frontmatter');
      continue;
    }
    const base = path.basename(dir);
    if (!fm.name) error(file, 'frontmatter missing name');
    else {
      if (fm.name !== base) error(file, `name "${fm.name}" must equal its directory name "${base}"`);
      if (fm.name.length > 64 || !KEBAB.test(fm.name)) error(file, `name "${fm.name}" must be kebab-case, ≤ 64 chars, no "--"`);
    }
    if (!fm.description) error(file, 'frontmatter missing description');
    else if (fm.description.length > 1024) error(file, `description is ${fm.description.length} chars (max 1024)`);

    if (p.codex) {
      const userOnly = fm['disable-model-invocation'] === 'true';
      const yaml = path.join(dir, 'agents', 'openai.yaml');
      const codexUserOnly = fs.existsSync(yaml) && /allow_implicit_invocation:\s*false\b/.test(fs.readFileSync(yaml, 'utf8'));
      if (userOnly && !codexUserOnly) error(file, 'user-invoked skill in a Codex plugin needs agents/openai.yaml with policy.allow_implicit_invocation: false');
      if (!userOnly && codexUserOnly) error(yaml, 'Codex marks this skill user-invoked but SKILL.md lacks disable-model-invocation: true');
    }
  }
}

// ---------- catalogs ----------

const byName = new Map();
for (const [build, p] of plugins) {
  if (byName.has(p.name)) error(build, `duplicate plugin name "${p.name}" — also at ${rel(byName.get(p.name).build)}`);
  else byName.set(p.name, { build, ...p });
}

function checkCatalog({ file, host, channel }) {
  const cat = readJson(file);
  if (!cat) return null;
  const expected = channel === 'stable' ? STABLE : DEV;
  if (cat.name !== expected) error(file, `catalog name "${cat.name}" must be "${expected}"`);
  if (!Array.isArray(cat.plugins)) {
    error(file, 'plugins must be an array');
    return null;
  }
  const names = new Set();
  for (const [i, e] of cat.plugins.entries()) {
    if (!e || typeof e !== 'object') {
      error(file, `plugins[${i}]: not an object`);
      continue;
    }
    const at = `plugins[${i}] (${e.name ?? '?'})`;
    if (names.has(e.name)) error(file, `${at}: duplicate entry`);
    names.add(e.name);

    let buildDir;
    if (channel === 'stable') {
      const s = e.source;
      if (s?.source !== 'git-subdir') {
        error(file, `${at}: stable source must be git-subdir (both hosts resolve it; Codex skips "github")`);
        continue;
      }
      if (s.url !== REPO_URL) error(file, `${at}: url must be ${REPO_URL}`);
      if (s.ref !== `${e.name}--stable`) error(file, `${at}: ref must be "${e.name}--stable"`);
      buildDir = path.join(repoRoot, s.path ?? '');
    } else {
      const p = typeof e.source === 'string' ? e.source : e.source?.source === 'local' ? e.source.path : null;
      if (!p?.startsWith('./')) {
        error(file, `${at}: dev source must be a ./ path relative to plugins/`);
        continue;
      }
      buildDir = path.join(pluginsDir, p);
    }
    const target = plugins.get(buildDir);
    if (!target) {
      error(file, `${at}: source does not resolve to a plugin build/ dir (${rel(buildDir)})`);
      continue;
    }
    if (target.name !== e.name) error(file, `${at}: entry name differs from manifest name "${target.name}"`);
    if (host === 'claude' && channel === 'stable' && e.description !== target.cc.description) {
      error(file, `${at}: description differs from its plugin.json description — copy it across`);
    }
    if (host === 'codex') {
      if (!target.codex) error(file, `${at}: listed for Codex but ${rel(buildDir)} has no .codex-plugin/plugin.json`);
      if (!e.policy?.installation) warn(file, `${at}: missing policy.installation`);
    }
  }
  return names;
}

const catalogs = {
  ccStable: { file: path.join(repoRoot, '.claude-plugin', 'marketplace.json'), host: 'claude', channel: 'stable' },
  ccDev: { file: path.join(pluginsDir, '.claude-plugin', 'marketplace.json'), host: 'claude', channel: 'dev' },
  cxStable: { file: path.join(repoRoot, '.agents', 'plugins', 'marketplace.json'), host: 'codex', channel: 'stable' },
  cxDev: { file: path.join(pluginsDir, '.agents', 'plugins', 'marketplace.json'), host: 'codex', channel: 'dev' },
};
const sets = Object.fromEntries(Object.entries(catalogs).map(([k, c]) => [k, checkCatalog(c)]));

const same = (a, b) => a && b && a.size === b.size && [...a].every((x) => b.has(x));
const list = (s) => [...s].sort().join(', ') || '(none)';
if (sets.ccStable && sets.ccDev && !same(sets.ccStable, sets.ccDev)) {
  error(catalogs.ccDev.file, `Claude dev catalog lists {${list(sets.ccDev)}} but stable lists {${list(sets.ccStable)}}`);
}
if (sets.cxStable && sets.cxDev && !same(sets.cxStable, sets.cxDev)) {
  error(catalogs.cxDev.file, `Codex dev catalog lists {${list(sets.cxDev)}} but stable lists {${list(sets.cxStable)}}`);
}
if (sets.ccStable) {
  for (const name of byName.keys()) {
    if (!sets.ccStable.has(name)) error(catalogs.ccStable.file, `plugin "${name}" is missing from the Claude catalogs — unlisted plugins never release`);
  }
}
if (sets.cxStable) {
  for (const [name, p] of byName) {
    if (p.codex && !sets.cxStable.has(name)) error(catalogs.cxStable.file, `plugin "${name}" ships .codex-plugin/plugin.json but is missing from the Codex catalogs`);
  }
}

// ---------- vendored integrity ----------

const vendored = spawnSync(process.execPath, [path.join(scriptsDir, 'sync-vendored.mjs'), '--all', '--verify-integrity', '--repo', repoRoot], { encoding: 'utf8' });
process.stdout.write(vendored.stdout);
if (vendored.status !== 0) error(pluginsDir, `vendored integrity failed:\n${vendored.stderr.trim()}`);

// ---------- claude plugin validate ----------

if (!flag('--skip-claude')) {
  let haveClaude = true;
  try {
    execFileSync('claude', ['--version'], { stdio: 'ignore' });
  } catch {
    haveClaude = false;
  }
  if (!haveClaude) {
    (flag('--ci') ? error : warn)(repoRoot, 'claude CLI not found — skipped `claude plugin validate --strict` (install: npm i -g @anthropic-ai/claude-code)');
  } else {
    for (const target of [...plugins.keys(), catalogs.ccStable.file, catalogs.ccDev.file]) {
      if (!fs.existsSync(target)) continue;
      const r = spawnSync('claude', ['plugin', 'validate', '--strict', target], { encoding: 'utf8' });
      if (r.status !== 0) error(target, `claude plugin validate --strict failed:\n${(r.stdout + r.stderr).trim()}`);
    }
  }
}

// ---------- report ----------

const gha = !!process.env.GITHUB_ACTIONS;
for (const [file, msg] of warnings) console.log(gha ? `::warning file=${file}::${msg.replace(/\n/g, '%0A')}` : `WARN  ${file}: ${msg}`);
for (const [file, msg] of errors) console.log(gha ? `::error file=${file}::${msg.replace(/\n/g, '%0A')}` : `ERROR ${file}: ${msg}`);
console.log(`validate: ${plugins.size} plugin(s), ${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
