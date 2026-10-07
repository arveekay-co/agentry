// Tests for the productivity plugin's git skill: scripts/detect-host.sh.
// Every run gets a PATH holding only the tools the script needs plus stub gh / twg / ssh,
// and an empty git configuration, so nothing installed on the machine changes a result.
// The exception is the contract tests at the end: they read the --help of the real gh and twg,
// and skip when the CLI is not installed.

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

// A repository whose origin is written straight into the configuration, for values `git remote add` would not take.
function rawRepo(fetch, ...push) {
  const dir = makeRepo();
  if (fetch !== null) git(dir, 'config', 'remote.origin.url', fetch);
  for (const url of push) git(dir, 'config', '--add', 'remote.origin.pushurl', url);
  return dir;
}

const detectRaw = (urls, opts) => detect(rawRepo(...[].concat(urls)), opts);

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
  assert.equal(lines.length, 1, r.stderr);
  if (pattern) assert.match(lines[0], pattern);
  assert.doesNotMatch(r.stderr.trimEnd(), /[^\n\x20-\x7e]/, 'stderr is printable ASCII');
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
  assertError(none, 2, /<remote> is required; see --help/);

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

test('push URL: ignored when it has no known host, exit 5 when it is on another known host', () => {
  const bin = makeBin(BOTH);
  const local = makeRepo();
  const gh = 'https://github.com/acme/widget.git';
  const bb = 'git@bitbucket.org:acme/widget.git';
  assertHost(detect(makeRepo({ origin: [gh, local] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: [gh, 'https://gitlab.com/acme/widget.git'] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: [bb, local] }), { bin }), 'bitbucket', 'acme/widget');
  assertHost(detect(makeRepo({ origin: [bb, 'https://gitlab.com/other/thing.git'] }), { bin }), 'bitbucket', 'acme/widget');

  const cross = detect(makeRepo({ origin: [gh, bb] }), { bin });
  assertError(cross, 5, /different hosts/);
  assert.ok(cross.stderr.includes(gh) && cross.stderr.includes('bitbucket.org:acme/widget.git'), cross.stderr);
  assertError(detect(makeRepo({ origin: [bb, gh] }), { bin }), 5, /different hosts/);
  // The path of the push URL does not have to parse for its host to count.
  assertError(detect(makeRepo({ origin: [gh, 'https://bitbucket.org/acme'] }), { bin }), 5, /different hosts/);
  assertError(detect(makeRepo({ origin: [bb, 'https://github.com/a/b/c'] }), { bin }), 5, /different hosts/);
  // Any one of several push URLs is enough.
  assertError(detectRaw([gh, gh, bb], { bin }), 5, /different hosts/);
});

test('push URL: github.com and a GitHub Enterprise host are different hosts', () => {
  const bin = makeBin({ gh: '[ "$*" = "auth status --hostname ghe.example" ] && exit 0\nexit 1' });
  const gh = 'https://github.com/acme/widget.git';
  const ghe = 'https://ghe.example/acme/widget.git';
  assertError(detect(makeRepo({ origin: [gh, ghe] }), { bin }), 5, /different hosts/);
  assertError(detect(makeRepo({ origin: [ghe, gh] }), { bin }), 5, /different hosts/);
  assertHost(detect(makeRepo({ origin: [ghe, 'git@ghe.example:fork/widget.git'] }), { bin }), 'github', 'acme/widget');
});

test('push URL on github: a fork or an unparseable path on the same host passes with the fetch repo', () => {
  const bin = makeBin(BOTH);
  const gh = 'https://github.com/acme/widget.git';
  for (const push of [
    'git@github.com:acme/fork.git',
    'git@github.com:alice/widget.git',
    'ssh://git@ssh.github.com:443/alice/fork.git',
    'https://github.com/alice',
    'https://github.com/a/b/c',
    'git@github.com:alice/$(touch PWNED)',
  ]) {
    assertHost(detect(makeRepo({ origin: [gh, push] }), { bin }), 'github', 'acme/widget');
  }
});

test('push URL on bitbucket: another or an unparseable repository exits 5', () => {
  const bin = makeBin(BOTH);
  const bb = 'https://bitbucket.org/acme/widget.git';
  for (const push of [
    'git@bitbucket.org:acme/fork.git',
    'git@bitbucket.org:other/widget.git',
    'ssh://git@altssh.bitbucket.org:443/other/widget.git',
    'https://bitbucket.org/acme',
    'https://bitbucket.org/acme/widget/extra',
    'git@bitbucket.org:acme/wid get',
  ]) {
    const r = detect(makeRepo({ origin: [bb, push] }), { bin });
    assertError(r, 5, /different Bitbucket repositories/);
    assert.ok(r.stderr.includes(bb), r.stderr);
  }
  assertHost(detect(makeRepo({ origin: [bb, 'git@bitbucket.org:ACME/Widget.git'] }), { bin }), 'bitbucket', 'acme/widget');
  assertError(detectRaw([bb, bb, 'git@bitbucket.org:acme/fork.git'], { bin }), 5, /different Bitbucket repositories/);
});

test('push URL: the same repository in another URL form passes', () => {
  const bin = makeBin(BOTH);
  assertHost(detect(makeRepo({ origin: ['https://github.com/acme/widget.git', 'git@github.com:acme/widget.git'] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: ['https://github.com/acme/widget', 'ssh://git@ssh.github.com:443/acme/widget.git/'] }), { bin }), 'github', 'acme/widget');
  assertHost(detect(makeRepo({ origin: ['https://alice@bitbucket.org/acme/widget.git', 'ssh://git@altssh.bitbucket.org:443/acme/widget.git'] }), { bin }), 'bitbucket', 'acme/widget');
});

test('control characters in a fetch or push URL exit 3 on one line', () => {
  const bin = makeBin(BOTH);
  const gh = 'https://github.com/acme/widget.git';
  for (const urls of [
    ['https://github.com/a/\nhost bitbucket'],
    ['https://github.com/acme/widget.git\n'],
    ['https://github.com/acme/wid\tget.git'],
    ['https://github.com/acme/widget\r'],
    ['https://us\x1b[31mer@github.com/acme/widget.git'],
    ['git@github.com:acme/widget\x7f.git'],
    [gh, 'https://github.com/a/\nhost bitbucket'],
    [gh, 'https://github.com/acme/widget.git\n'],
    [gh, 'git@bitbucket.org:acme/widget.git\nhttps://github.com/acme/widget.git'],
    [gh, gh, 'https://github.com/acme/wid\tget.git'],
    [gh, '/tmp/a\x1b[2Jb'],
  ]) {
    assertError(detectRaw(urls, { bin }), 3);
  }
  assertHost(detectRaw([gh, gh, 'git@github.com:acme/widget.git'], { bin }), 'github', 'acme/widget');
  assertError(detect(makeRepo({ origin: gh }), { bin, args: ['ori\x1b[31mgin\nhost github'] }), 2, /no remote named 'ori\?\[31mgin\?host github'/);
});

test('the locale of the caller does not change how a host is read', () => {
  const dir = makeRepo();
  const config = (host) => Buffer.concat([Buffer.from('[remote "origin"]\n\turl = https://'), host, Buffer.from('/a/b\n')]);
  fs.appendFileSync(path.join(dir, '.git/config'), config(Buffer.from('github.com\xff.evil.example', 'latin1')));
  const bin = makeBin(BOTH);
  // bash warns on stderr about a locale the machine does not have, so only installed ones are tried.
  const installed = (spawnSync('locale', ['-a'], { encoding: 'utf8' }).stdout || '').split('\n').map((l) => l.toLowerCase().replace('utf-8', 'utf8'));
  const locales = ['en_US.UTF-8', 'C.UTF-8', 'tr_TR.UTF-8'].filter((l) => installed.includes(l.toLowerCase().replace('utf-8', 'utf8')));
  for (const locale of ['C', ...locales]) {
    const env = { LC_ALL: locale, LANG: locale };
    assertError(detect(dir, { bin, env }), 3, /not on GitHub or Bitbucket Cloud/);
    assertHost(detectUrl('https://GITHUB.com/acme/widget.git', { bin, env }), 'github', 'acme/widget');
  }
});

test('the host ends at the first of / ? #, before the userinfo is stripped', () => {
  const bin = makeBin(BOTH);
  for (const url of [
    'https://evil.example#@github.com/a/b',
    'https://evil.example?@github.com/a/b',
    'https://evil.example/@github.com/a/b',
    'ssh://evil.example#git@bitbucket.org/a/b',
  ]) {
    const r = detectUrl(url, { bin });
    assertError(r, 3, /gh auth login --hostname evil\.example/);
  }
});

test('ssh alias: resolved only for ssh transports', () => {
  const bin = makeBin({ ...BOTH, ssh: 'echo "hostname github.com"' });
  for (const url of ['https://internal.example/a/b', 'http://internal.example/a/b', 'git://internal.example/a/b']) {
    assertError(detectUrl(url, { bin }), 3, /gh auth login --hostname internal\.example/);
  }
  for (const url of [
    'ssh://git@internal.example/a/b',
    'git+ssh://git@internal.example/a/b',
    'ssh+git://git@internal.example/a/b',
    'SSH://git@internal.example:22/a/b',
    'git@internal.example:a/b',
    'internal.example:a/b',
  ]) {
    assertHost(detectUrl(url, { bin }), 'github', 'a/b');
  }
  // A push URL follows the same rule: an https host is never resolved as an ssh alias.
  assertHost(detect(makeRepo({ origin: ['git@bitbucket.org:a/b.git', 'https://internal.example/x/y'] }), { bin }), 'bitbucket', 'a/b');
  // What ssh prints is a host only when it reads as one.
  for (const hostname of ['-oProxyCommand=x', 'github.com/x', '.github.com', '']) {
    assertError(detectUrl('lab:a/b', { bin: makeBin({ ...BOTH, ssh: `echo "hostname ${hostname}"` }) }), 3);
  }
});

test('a bracketed scp-style URL exits 3', () => {
  const bin = makeBin(BOTH);
  for (const url of ['[git@github.com:22]:a/b', '[github.com:22]:a/b', '[git@github.com]:a/b', 'ssh://git@[github.com]:22/a/b']) {
    assertError(detectUrl(url, { bin }), 3);
  }
});

test('host, owner and name hold only safe characters', () => {
  const bin = makeBin(BOTH);
  const cwd = [];
  for (const repo of [
    'acme/$(touch PWNED)', 'acme/`touch PWNED`', 'acme/a;touch PWNED', 'acme/wid get', 'acme/wid\\tget', 'acme/wid\\x1bget',
    'acme/"widget"', "acme/'widget'", 'acme/*', 'ac me/widget', 'acme/wid&get', 'acme/wid|get', 'acme/wid$get',
    '~u/b', '-x/--repo', 'acme/-rf', '../b', 'a/..', 'a/.', './b', 'a/.git', 'a/..git', 'a/b?x=1', 'a/b#frag', 'a%2Fb/c', 'a/b%2Fc',
    'a/b:c', 'a/b@c', 'a/wíd', 'a//b', 'a/b/c',
  ]) {
    for (const url of [`git@github.com:${repo}`, `https://bitbucket.org/${repo}`, `ssh://git@github.com/${repo}`]) {
      const dir = rawRepo(url);
      cwd.push(dir);
      assertError(detect(dir, { bin }), 3);
    }
  }
  for (const dir of cwd) assert.deepEqual(fs.readdirSync(dir).filter((f) => f !== '.git'), []);

  for (const host of ['-github.com', '.github.com', 'github.com_', 'git hub.com', 'github.com;x', 'github.com%2e', '$(touch PWNED)']) {
    assertError(detectRaw(`https://${host}/a/b`, { bin }), 3);
    assertError(detectRaw(`git@${host}:a/b`, { bin }), 3);
  }

  assertHost(detectUrl('https://github.com/Acme_Co/my-widget_2.js', { bin }), 'github', 'Acme_Co/my-widget_2.js');
  assertHost(detectUrl('https://github.com/acme/.github', { bin }), 'github', 'acme/.github');
  for (const suffix of ['.GIT', '.Git', '.git']) {
    assertHost(detectUrl(`git@bitbucket.org:acme/widget${suffix}`, { bin }), 'bitbucket', 'acme/widget');
  }
});

test('credentials in a malformed URL, a query or a fragment are never printed', () => {
  const bin = makeBin(BOTH);
  const leak = /SECRET|user/;
  for (const url of [
    'https://user:SECRET/x@github.com/a/b',
    'https://user:QSE#CRET@github.com/a/b',
    'https://user:QSE?CRET@github.com/a/b',
    'https://gitlab.com/a/b?access_token=QSECRET',
    'https://github.com/a/b?access_token=QSECRET',
    'https://gitlab.com/a/b#QSECRET',
    'git@gitlab.com:a/b?access_token=QSECRET',
    'ftp://user:SECRET@github.com/a/b',
  ]) {
    const r = detectUrl(url, { bin });
    assertError(r, 3);
    assert.doesNotMatch(r.stderr, leak, url);
  }
  const query = detectUrl('https://gitlab.com/a/b?access_token=QSECRET', { bin });
  assert.ok(query.stderr.includes('(https://gitlab.com/a/b)'), query.stderr);

  for (const urls of [
    ['https://user:SECRET@github.com/a/b', 'https://bitbucket.org/a/b?access_token=QSECRET'],
    ['https://github.com/a/b', 'https://user:SECRET@bitbucket.org/x@y/a/b'],
    ['https://bitbucket.org/a/b', 'https://bitbucket.org/a/c?access_token=QSECRET'],
    ['https://bitbucket.org/a/b', 'https://bitbucket.org/a/c#QSECRET'],
  ]) {
    const r = detect(makeRepo({ origin: urls }), { bin });
    assertError(r, 5);
    assert.doesNotMatch(r.stderr, leak, urls[1]);
  }
});

test('only https, http, ssh, git, git+ssh, ssh+git and scp-style URLs are read; a port is a number', () => {
  const bin = makeBin(BOTH);
  for (const url of [
    'ftp://github.com/a/b',
    'ftps://github.com/a/b',
    'foo::https://github.com/a/b',
    'FILE://github.com/a/b',
    'file://github.com/a/b',
    'rsync://github.com/a/b',
    '://github.com/a/b',
    'https://github.com:evil/a/b',
    'https://github.com:22x/a/b',
    'ssh://git@github.com:22:33/a/b',
    'ssh://git@github.com:-1/a/b',
  ]) {
    assertError(detectRaw(url, { bin }), 3);
  }
  for (const url of [
    'HTTPS://github.com/a/b',
    'http://github.com/a/b',
    'Git+SSH://git@github.com/a/b',
    'ssh+git://git@github.com:22/a/b',
    'https://github.com:/a/b',
  ]) {
    assertHost(detectUrl(url, { bin }), 'github', 'a/b');
  }
});

test('a CLI on PATH that is not executable is not there', () => {
  const plain = (name) => {
    const bin = makeBin({ gh: null, twg: null });
    fs.writeFileSync(path.join(bin, name), '#!/bin/sh\nexit 0\n', { mode: 0o644 });
    return bin;
  };
  assertError(detectUrl('git@bitbucket.org:acme/widget.git', { bin: plain('twg') }), 4, /twg, the Atlassian CLI/);
  assertError(detectUrl('git@github.com:acme/widget.git', { bin: plain('gh') }), 4, /gh, the GitHub CLI/);
  // A directory of that name does not count either.
  const bin = makeBin({ gh: null, twg: null });
  fs.mkdirSync(path.join(bin, 'twg'));
  assertError(detectUrl('git@bitbucket.org:acme/widget.git', { bin }), 4);
  // Nor does a plain file count as ssh or as a logged-in gh.
  assertError(detectUrl('lab:acme/widget.git', { bin: plain('ssh') }), 3);
  assertError(detectUrl('https://ghe.example/acme/widget.git', { bin: plain('gh') }), 3);
});

test('a remote without a fetch URL exits 2, and so do extra arguments', () => {
  const bin = makeBin(BOTH);
  const gh = 'https://github.com/acme/widget.git';
  assertError(detectRaw([null, gh], { bin }), 2, /remote 'origin' has no fetch URL/);
  assertError(detectRaw([''], { bin }), 2, /remote 'origin' has no fetch URL/);
  assertError(detectRaw(['', gh], { bin }), 2, /remote 'origin' has no fetch URL/);
  // An empty push URL is skipped.
  assertHost(detectRaw([gh, ''], { bin }), 'github', 'acme/widget');

  for (const args of [['origin', 'extra'], ['origin', 'origin'], ['origin', ''], ['origin', '--help']]) {
    const r = detect(makeRepo({ origin: gh }), { bin, args });
    assertError(r, 2, /expected one argument/);
  }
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
  assertFlags('twg', ['bitbucket', 'pull-requests', 'query'], ['--source', '--dest', '--state']);
  assertFlags('twg', ['bitbucket', 'pull-requests', 'merge'], ['--pull-request', '--merge-strategy', '--merge-message', '--keep-source-branch']);
  assertFlags('twg', ['bitbucket', 'pull-requests', 'create'], ['--source', '--dest', '--draft', '--title', '--description-file']);
  assertFlags('twg', ['bitbucket', 'pull-requests', 'update'], ['--pull-request', '--title', '--description-file', '--dest']);
});

test('contract: gh accepts the flags the skill uses', { skip: which('gh') ? false : 'gh is not on PATH' }, () => {
  assertFlags('gh', ['pr', 'create'], ['--base', '--draft', '--title', '--body-file']);
  assertFlags('gh', ['pr', 'edit'], ['--title', '--body-file', '--base']);
  assertFlags('gh', ['pr', 'list'], ['--head', '--base', '--state', '--json']);
  assertFlags('gh', ['pr', 'merge'], ['--squash', '--merge', '--match-head-commit', '--subject', '--body-file']);
  assertFlags('gh', ['repo', 'view'], ['--json', '--jq']);
});

test('a remote from a legacy .git/remotes file, and a URL list reset by an empty value, are read', () => {
  const bin = makeBin({ gh: 'exit 1', twg: 'exit 0' });
  const legacy = makeRepo();
  fs.mkdirSync(path.join(legacy, '.git', 'remotes'), { recursive: true });
  fs.writeFileSync(path.join(legacy, '.git', 'remotes', 'old'), 'URL: git@bitbucket.org:acme/widget.git\n');
  assertHost(detect(legacy, { bin, args: ['old'] }), 'bitbucket', 'acme/widget');

  // An empty value resets the list in git, so only the URL after it counts.
  const reset = makeRepo();
  for (const u of ['https://gitlab.example/x/y.git', '', 'git@github.com:acme/widget.git']) git(reset, 'config', '--add', 'remote.origin.url', u);
  assertHost(detect(reset, { bin }), 'github', 'acme/widget');
});

test('a newline in a push URL after a reset exits 3', () => {
  const bin = makeBin({ gh: 'exit 1', twg: 'exit 0' });
  const repo = makeRepo({ origin: 'git@bitbucket.org:acme/widget.git' });
  for (const u of ['', 'git@bitbucket.org:acme/widget.git\ngit@bitbucket.org:acme/widget.git']) git(repo, 'config', '--add', 'remote.origin.pushurl', u);
  assertError(detect(repo, { bin }), 3, /control character/);
  assertError(detect(repo, { bin, env: { BASHOPTS: 'xpg_echo' }, args: ['a\\nb'] }), 2, /no remote named/);
});
