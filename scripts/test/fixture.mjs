// Builds a minimal, valid agentry-shaped repo in a temp dir for the script tests.
// `alpha` is a Claude-only plugin; `beta` is a dual-host plugin with one user-invoked skill.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCRIPTS = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const URL = 'https://github.com/arveekay-co/agentry.git';

export function write(root, rel, content) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n');
}

export function readJson(root, rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

export function editJson(root, rel, fn) {
  const data = readJson(root, rel);
  fn(data);
  write(root, rel, data);
}

export function tmpDir(prefix = 'agentry-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

export function makeRepo() {
  const root = tmpDir();
  const manifest = (name, version = '1.0.0') => ({ name, version, description: `${name} plugin`, license: 'MIT', author: { name: 'test' } });
  write(root, 'plugins/alpha/build/.claude-plugin/plugin.json', manifest('alpha'));
  write(root, 'plugins/vendor/beta/build/.claude-plugin/plugin.json', manifest('beta'));
  write(root, 'plugins/vendor/beta/build/.codex-plugin/plugin.json', { ...manifest('beta'), skills: './skills/' });
  write(root, 'plugins/vendor/beta/build/skills/beta-skill/SKILL.md', '---\nname: beta-skill\ndescription: >-\n  Does beta things.\ndisable-model-invocation: true\n---\n\n# beta\n');
  write(root, 'plugins/vendor/beta/build/skills/beta-skill/agents/openai.yaml', 'policy:\n  allow_implicit_invocation: false\n');

  const stable = (name, p) => ({ name, source: { source: 'git-subdir', url: URL, path: p, ref: `${name}--stable` }, description: `${name} plugin` });
  const policy = { installation: 'AVAILABLE', authentication: 'ON_INSTALL' };
  write(root, '.claude-plugin/marketplace.json', {
    name: 'agentry',
    owner: { name: 'test' },
    plugins: [stable('alpha', 'plugins/alpha/build'), stable('beta', 'plugins/vendor/beta/build')],
  });
  write(root, 'plugins/.claude-plugin/marketplace.json', {
    name: 'agentry-dev',
    owner: { name: 'test' },
    plugins: [{ name: 'alpha', source: './alpha/build' }, { name: 'beta', source: './vendor/beta/build' }],
  });
  write(root, '.agents/plugins/marketplace.json', {
    name: 'agentry',
    plugins: [{ ...stable('beta', 'plugins/vendor/beta/build'), description: undefined, policy }],
  });
  write(root, 'plugins/.agents/plugins/marketplace.json', {
    name: 'agentry-dev',
    plugins: [{ name: 'beta', source: { source: 'local', path: './vendor/beta/build' }, policy }],
  });
  return root;
}

export function runScript(script, args, opts = {}) {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, script), ...args], { encoding: 'utf8', ...opts });
  return { code: r.status, out: r.stdout + r.stderr };
}

export function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

export function gitInit(root) {
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.name', 'test');
  git(root, 'config', 'user.email', 'test@example.com');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'init');
}
