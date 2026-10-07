// Tests for the productivity plugin's git skill: scripts/detect-host.sh.
// Every run gets a PATH holding only the tools the script needs plus stub gh / twg / ssh,
// and an empty git configuration, so nothing installed on the machine changes a result.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { SCRIPTS, tmpDir } from './fixture.mjs';

const SCRIPT = path.join(path.dirname(SCRIPTS), 'plugins/productivity/build/skills/git/scripts/detect-host.sh');
const TOOLS = ['bash', 'git', 'tr', 'awk', 'cat'];
const OK = 'exit 0';
const FAIL = 'exit 1';

function which(tool) {
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    const file = path.join(dir, tool);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (fs.statSync(file).isFile()) return file;
    } catch {}
  }
  return null;
}

const BASH = which('bash');

// A PATH directory: real tools as symlinks, stubs as `sh` scripts. A null body leaves the CLI out.
function makeBin(stubs = {}) {
  const bin = tmpDir('agentry-bin-');
  for (const tool of TOOLS) fs.symlinkSync(which(tool), path.join(bin, tool));
  for (const [name, body] of Object.entries({ gh: FAIL, twg: OK, ...stubs })) {
    if (body === null) continue;
    fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  }
  return bin;
}

const cleanEnv = (extra = {}) => {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...extra };
  for (const k of Object.keys(env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$/.test(k) && !(k in extra)) delete env[k];
  return env;
};

function git(cwd, ...args) {
  const env = cleanEnv({
    GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@example.com',
  });
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
}

// A repository with the given remotes: { name: url } or { name: [fetchUrl, pushUrl] }.
function makeRepo(remotes = {}, dir = tmpDir('agentry-git-')) {
  fs.mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q', '-b', 'main');
  for (const [name, url] of Object.entries(remotes)) {
    const [fetch, push] = [].concat(url);
    git(dir, 'remote', 'add', name, fetch);
    if (push) git(dir, 'remote', 'set-url', '--push', name, push);
  }
  return dir;
}

function commit(dir) {
  fs.writeFileSync(path.join(dir, 'file.txt'), 'x\n');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'init');
}

function detect(cwd, { args = ['origin'], bin = makeBin(), env = {}, script = SCRIPT } = {}) {
  const r = spawnSync(BASH, [script, ...args], {
    cwd,
    encoding: 'utf8',
    env: { PATH: bin, HOME: bin, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', ...env },
  });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

const detectUrl = (url, opts) => detect(makeRepo({ origin: url }), opts);

function assertHost(r, host, repo) {
  assert.equal(r.code, 0, r.stderr);
  assert.equal(r.stdout, `host ${host}\nrepo ${repo}\n`);
  assert.equal(r.stderr, '');
}

function assertError(r, code, pattern) {
  assert.equal(r.code, code, r.stdout + r.stderr);
  assert.equal(r.stdout, '');
  const lines = r.stderr.trimEnd().split('\n');
  assert.match(lines[0], /^error: /);
  if (code !== 2 || !/Usage:/.test(r.stderr)) assert.equal(lines.length, 1, r.stderr);
  if (pattern) assert.match(lines[0], pattern);
}

// Both CLIs on PATH; gh is logged in to no extra host.
const BOTH = { gh: FAIL, twg: OK };

const MATRIX = {
  github: [
    'git@github.com:acme/widget.git',
    'ssh://git@github.com/acme/widget.git',
    'ssh://git@github.com:22/acme/widget.git',
    'ssh://git@ssh.github.com:443/acme/widget.git',
    'git@ssh.github.com:acme/widget.git',
    'https://github.com/acme/widget.git',
    'https://alice@github.com/acme/widget.git',
    'https://alice:TOKEN@github.com/acme/widget.git',
    'https://github.com:443/acme/widget.git',
    'git://github.com/acme/widget.git',
    'https://github.com/acme/widget',
    'git@github.com:acme/widget',
    'https://github.com/acme/widget/',
    'https://github.com/acme/widget.git/',
    'git@github.com:acme/widget/',
    'https://GitHub.COM/acme/widget.git',
    'git@GITHUB.com:acme/widget.git',
  ],
  bitbucket: [
    'git@bitbucket.org:acme/widget.git',
    'ssh://git@bitbucket.org/acme/widget.git',
    'ssh://git@bitbucket.org:22/acme/widget.git',
    'ssh://git@altssh.bitbucket.org:443/acme/widget.git',
    'https://bitbucket.org/acme/widget.git',
    'https://alice@bitbucket.org/acme/widget.git',
    'https://alice:TOKEN@bitbucket.org/acme/widget.git',
    'https://bitbucket.org:443/acme/widget.git',
    'git://bitbucket.org/acme/widget.git',
    'https://bitbucket.org/acme/widget',
    'git@bitbucket.org:acme/widget',
    'https://bitbucket.org/acme/widget/',
    'https://bitbucket.org/acme/widget.git/',
    'git@bitbucket.org:acme/widget/',
    'https://Bitbucket.ORG/acme/widget.git',
    'git@BITBUCKET.org:acme/widget.git',
  ],
};

for (const [host, urls] of Object.entries(MATRIX)) {
  test(`URL matrix: every ${host} URL form resolves to ${host} acme/widget`, () => {
    const bin = makeBin(BOTH);
    for (const url of urls) {
      const r = detectUrl(url, { bin });
      assert.equal(r.code, 0, `${url}: ${r.stderr}`);
      assert.equal(r.stdout, `host ${host}\nrepo acme/widget\n`, url);
      assert.doesNotMatch(r.stdout + r.stderr, /TOKEN/, url);
    }
  });
}

test('owner and name keep their case and inner dots', () => {
  assertHost(detectUrl('git@github.com:Acme-Co/my.widget.js.git', { bin: makeBin(BOTH) }), 'github', 'Acme-Co/my.widget.js');
});

test('the script location does not matter: only the repository of the cwd decides', () => {
  const home = makeRepo({ origin: 'git@github.com:plugins/install.git' });
  const script = path.join(home, 'skills/git/scripts/detect-host.sh');
  fs.mkdirSync(path.dirname(script), { recursive: true });
  fs.copyFileSync(SCRIPT, script);
  const work = makeRepo({ origin: 'git@bitbucket.org:acme/widget.git' });
  assertHost(detect(work, { script, bin: makeBin(BOTH) }), 'bitbucket', 'acme/widget');
  assertHost(detect(home, { script, bin: makeBin(BOTH) }), 'github', 'plugins/install');
});

test('cwd in a subdirectory', () => {
  const root = makeRepo({ origin: 'git@bitbucket.org:acme/widget.git' });
  const sub = path.join(root, 'a/b/c');
  fs.mkdirSync(sub, { recursive: true });
  assertHost(detect(sub), 'bitbucket', 'acme/widget');
});

test('nested repository: the innermost repository wins', () => {
  const outer = makeRepo({ origin: 'git@github.com:acme/outer.git' });
  const inner = makeRepo({ origin: 'git@bitbucket.org:acme/inner.git' }, path.join(outer, 'vendor/inner'));
  const bin = makeBin(BOTH);
  assertHost(detect(inner, { bin }), 'bitbucket', 'acme/inner');
  assertHost(detect(outer, { bin }), 'github', 'acme/outer');
  assertHost(detect(path.join(outer, 'vendor'), { bin }), 'github', 'acme/outer');
});

test('submodule: cwd in the submodule reads the submodule remote', () => {
  const source = makeRepo();
  commit(source);
  const outer = makeRepo({ origin: 'git@github.com:acme/outer.git' });
  git(outer, '-c', 'protocol.file.allow=always', 'submodule', '--quiet', 'add', source, 'sub');
  const sub = path.join(outer, 'sub');
  assert.ok(fs.statSync(path.join(sub, '.git')).isFile(), 'the submodule has a .git file');
  git(sub, 'remote', 'set-url', 'origin', 'git@bitbucket.org:acme/sub.git');
  const bin = makeBin(BOTH);
  assertHost(detect(sub, { bin }), 'bitbucket', 'acme/sub');
  assertHost(detect(outer, { bin }), 'github', 'acme/outer');
});

test('linked worktree', () => {
  const root = makeRepo({ origin: 'git@bitbucket.org:acme/widget.git' });
  commit(root);
  const wt = path.join(tmpDir('agentry-wt-'), 'wt');
  git(root, 'worktree', 'add', '-q', '-b', 'side', wt);
  assertHost(detect(wt), 'bitbucket', 'acme/widget');
  fs.mkdirSync(path.join(wt, 'deep'));
  assertHost(detect(path.join(wt, 'deep')), 'bitbucket', 'acme/widget');
});

test('GIT_DIR set with the cwd elsewhere', () => {
  const root = makeRepo({ origin: 'git@bitbucket.org:acme/widget.git' });
  const env = { GIT_DIR: path.join(root, '.git') };
  const bin = makeBin(BOTH);
  assertHost(detect(tmpDir(), { env, bin }), 'bitbucket', 'acme/widget');
  const other = makeRepo({ origin: 'git@github.com:acme/other.git' });
  assertHost(detect(other, { env, bin }), 'bitbucket', 'acme/widget');
});

test('cwd inside .git', () => {
  const root = makeRepo({ origin: 'git@bitbucket.org:acme/widget.git' });
  assertHost(detect(path.join(root, '.git')), 'bitbucket', 'acme/widget');
  assertHost(detect(path.join(root, '.git/refs')), 'bitbucket', 'acme/widget');
});

test('two remotes on different hosts: the named remote decides', () => {
  const root = makeRepo({ origin: 'git@github.com:acme/widget.git', mirror: 'https://bitbucket.org/team/widget-mirror.git' });
  const bin = makeBin(BOTH);
  assertHost(detect(root, { bin, args: ['origin'] }), 'github', 'acme/widget');
  assertHost(detect(root, { bin, args: ['mirror'] }), 'bitbucket', 'team/widget-mirror');
});

test('usage: not a git repository, unknown remote and no argument exit 2; --help exits 0', () => {
  const plain = tmpDir();
  assertError(detect(plain, { env: { GIT_CEILING_DIRECTORIES: path.dirname(plain) } }), 2, /not inside a git repository/);
  assertError(detect(makeRepo({ origin: 'git@github.com:acme/widget.git' }), { args: ['upstream'] }), 2, /upstream/);

  const none = detect(makeRepo(), { args: [] });
  assertError(none, 2, /<remote> is required/);
  assert.match(none.stderr, /Usage: detect-host\.sh <remote>/);

  for (const flag of ['--help', '-h']) {
    const help = detect(plain, { args: [flag] });
    assert.equal(help.code, 0);
    assert.match(help.stdout, /^Usage: detect-host\.sh <remote>/);
    assert.equal(help.stderr, '');
  }
});

test('other hosts exit 3: GitLab, a local path, file://, Bitbucket Data Center', () => {
  const bin = makeBin(BOTH);
  const local = makeRepo();
  for (const url of [
    'git@gitlab.com:acme/widget.git',
    'https://gitlab.com/acme/widget.git',
    local,
    `file://${local}`,
    '../somewhere/else.git',
    'https://bitbucket.example.com/scm/proj/widget.git',
    'ssh://git@bitbucket.example.com:7999/proj/widget.git',
    'https://github.com/acme',
  ]) {
    const r = detectUrl(url, { bin });
    assertError(r, 3, /not on GitHub or Bitbucket Cloud/);
    assert.match(r.stderr, /gh auth login --hostname /, url);
  }
  const r = detectUrl('https://gitlab.com/acme/widget.git', { bin });
  assert.ok(r.stderr.includes('https://gitlab.com/acme/widget.git'), r.stderr);
  assert.ok(r.stderr.includes('gh auth login --hostname gitlab.com'), r.stderr);
});

test('credentials in a URL are never printed', () => {
  const bin = makeBin(BOTH);
  const other = detectUrl('https://user:SECRET@gitlab.example/x/y.git', { bin });
  assertError(other, 3);
  assert.doesNotMatch(other.stdout + other.stderr, /SECRET/);
  assert.ok(other.stderr.includes('(https://gitlab.example/x/y.git)'), other.stderr);

  const split = detect(makeRepo({ origin: ['https://user:SECRET@github.com/a/b.git', 'https://user:SECRET@bitbucket.org/a/b.git'] }), { bin });
  assertError(split, 5);
  assert.doesNotMatch(split.stdout + split.stderr, /SECRET|user/);

  const fine = detectUrl('https://user:SECRET@github.com/a/b.git', { bin });
  assertHost(fine, 'github', 'a/b');
});

test('ssh alias: resolved with ssh -G', () => {
  const ssh = [
    '[ "$1" = "-G" ] || exit 1',
    'case "$2" in',
    '  gh-work) echo "user git"; echo "hostname ssh.github.com"; echo "port 443" ;;',
    '  bb-work) echo "hostname BitBucket.org" ;;',
    '  lab) echo "hostname git.internal.example" ;;',
    '  *) echo "hostname $2" ;;',
    'esac',
  ].join('\n');
  const bin = makeBin({ ...BOTH, ssh });
  assertHost(detectUrl('gh-work:acme/widget.git', { bin }), 'github', 'acme/widget');
  assertHost(detectUrl('git@gh-work:acme/widget.git', { bin }), 'github', 'acme/widget');
  assertHost(detectUrl('ssh://git@bb-work/acme/widget.git', { bin }), 'bitbucket', 'acme/widget');
  assertError(detectUrl('lab:acme/widget.git', { bin }), 3, /lab:acme\/widget\.git/);
  assertError(detectUrl('git@gitlab.com:acme/widget.git', { bin }), 3);
  // Without ssh on PATH the alias stays unresolved.
  assertError(detectUrl('gh-work:acme/widget.git', { bin: makeBin({ gh: FAIL }) }), 3);
});

test('GitHub Enterprise: a host gh is logged in to counts as github', () => {
  const gh = (code) => `[ "$*" = "auth status --hostname ghe.example" ] && exit ${code}\nexit 1`;
  assertHost(detectUrl('https://ghe.example/acme/widget.git', { bin: makeBin({ gh: gh(0) }) }), 'github', 'acme/widget');
  assertHost(detectUrl('git@GHE.example:acme/widget.git', { bin: makeBin({ gh: gh(0) }) }), 'github', 'acme/widget');
  assertError(detectUrl('https://ghe.example/acme/widget.git', { bin: makeBin({ gh: gh(1) }) }), 3, /gh auth login --hostname ghe\.example/);
  assertError(detectUrl('https://other.example/acme/widget.git', { bin: makeBin({ gh: gh(0) }) }), 3);
});

test('the CLI of the detected host must be on PATH, and only that one', () => {
  const bb = 'git@bitbucket.org:acme/widget.git';
  const gh = 'git@github.com:acme/widget.git';
  const noTwg = detectUrl(bb, { bin: makeBin({ gh: OK, twg: null }) });
  assertError(noTwg, 4, /Bitbucket.*twg, the Atlassian CLI/);
  assertHost(detectUrl(bb, { bin: makeBin({ gh: null, twg: OK }) }), 'bitbucket', 'acme/widget');

  const noGh = detectUrl(gh, { bin: makeBin({ gh: null, twg: OK }) });
  assertError(noGh, 4, /GitHub.*gh, the GitHub CLI/);
  assertHost(detectUrl(gh, { bin: makeBin({ gh: OK, twg: null }) }), 'github', 'acme/widget');
});

test('push URL: ignored when it has no known host, exit 5 when it names another repository', () => {
  const bin = makeBin(BOTH);
  const local = makeRepo();
  const gh = 'https://github.com/acme/widget.git';
  assertHost(detect(makeRepo({ origin: [gh, local] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: [gh, 'https://gitlab.com/acme/widget.git'] }), { bin }), 'github', 'acme/widget');

  const cross = detect(makeRepo({ origin: [gh, 'git@bitbucket.org:acme/widget.git'] }), { bin });
  assertError(cross, 5, /different repositories/);
  assert.ok(cross.stderr.includes(gh) && cross.stderr.includes('bitbucket.org:acme/widget.git'), cross.stderr);

  assertError(detect(makeRepo({ origin: [gh, 'git@github.com:acme/fork.git'] }), { bin }), 5);
  assertError(detect(makeRepo({ origin: [gh, 'git@github.com:other/widget.git'] }), { bin }), 5);
  assertError(detect(makeRepo({ origin: ['git@bitbucket.org:acme/widget.git', gh] }), { bin }), 5);
});

test('push URL: the same repository in another URL form passes', () => {
  const bin = makeBin(BOTH);
  assertHost(detect(makeRepo({ origin: ['https://github.com/acme/widget.git', 'git@github.com:acme/widget.git'] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: ['https://github.com/acme/widget', 'ssh://git@ssh.github.com:443/acme/widget.git/'] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: ['https://alice@bitbucket.org/acme/widget.git', 'ssh://git@altssh.bitbucket.org:443/acme/widget.git'] }), { bin }), 'bitbucket', 'acme/widget');
});

// Contract: the real CLIs still accept the flags the skill passes.
function assertFlags(cli, args, flags) {
  const r = spawnSync(which(cli), [...args, '--help'], { encoding: 'utf8', timeout: 60_000 });
  const help = `${r.stdout}${r.stderr}`;
  for (const flag of flags) {
    assert.match(help, new RegExp(`(^|[^\\w-])${flag}([^\\w-]|$)`, 'm'), `${cli} ${args.join(' ')} --help lists ${flag}`);
  }
}

test('contract: twg accepts the flags the skill uses', { skip: which('twg') ? false : 'twg is not on PATH' }, () => {
  assertFlags('twg', [], ['--output', '--output-summary', '--select']);
  assertFlags('twg', ['bitbucket', 'repo', 'get'], ['--workspace', '--repo']);
  assertFlags('twg', ['bitbucket', 'pull-requests', 'query'], ['--source', '--state']);
  assertFlags('twg', ['bitbucket', 'pull-requests', 'create'], ['--source', '--dest', '--draft', '--title', '--description-file']);
  assertFlags('twg', ['bitbucket', 'pull-requests', 'update'], ['--pull-request', '--title', '--description-file', '--dest']);
});

test('contract: gh accepts the flags the skill uses', { skip: which('gh') ? false : 'gh is not on PATH' }, () => {
  assertFlags('gh', ['pr', 'create'], ['--base', '--draft', '--title', '--body-file']);
  assertFlags('gh', ['pr', 'edit'], ['--title', '--body-file', '--base']);
  assertFlags('gh', ['pr', 'list'], ['--head', '--state', '--json']);
  assertFlags('gh', ['repo', 'view'], ['--json', '--jq']);
});
