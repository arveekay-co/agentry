// Tests for the productivity plugin's git skill: scripts/check-branch.sh.
// The script reads one name on stdin and needs no git, so each test is one bash run.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { SCRIPTS, tmpDir } from './fixture.mjs';

const SCRIPT = path.join(path.dirname(SCRIPTS), 'plugins/productivity/build/skills/git/scripts/check-branch.sh');
// The pattern that Conventional Branch 1.1.0 publishes, verbatim.
const SPEC = /^(?:main|master|develop|(?:feature|feat|bugfix|fix|hotfix|release|chore|ai|copilot|cursor|claude|codex)\/[a-z0-9]+(?:\.[a-z0-9]+)*(?:-[a-z0-9]+(?:\.[a-z0-9]+)*)*)$/;
const TYPES = ['feature', 'feat', 'bugfix', 'fix', 'hotfix', 'release', 'chore', 'ai', 'copilot', 'cursor', 'claude', 'codex'];

function check(name, { args = [], env = {}, cwd } = {}) {
  const r = spawnSync('bash', [SCRIPT, ...args], { input: name, encoding: 'utf8', cwd, env: { ...process.env, ...env } });
  return { code: r.status, out: r.stdout.trim(), err: r.stderr };
}

test('a trunk branch prints trunk', () => {
  for (const name of ['main', 'master', 'develop']) assert.deepEqual(check(name), { code: 0, out: 'trunk', err: '' });
});

test('every type of the specification is accepted', () => {
  for (const type of TYPES) assert.deepEqual(check(`${type}/add-login`), { code: 0, out: 'branch', err: '' }, type);
});

test('valid names print branch', () => {
  for (const name of [
    'feature/add-login-page', 'feature/issue-123-new-login', 'release/v1.2.0', 'chore/bump-lodash-from-4.17.20-to-4.17.21',
    'feature/2fa-login', 'bugfix/x', 'release/1.x', 'feature/a.b-c.d', 'hotfix/security-patch',
    // The examples of references/branch.md.
    'bugfix/reject-expired-refresh-tokens', 'feature/paginate-the-list-endpoints', 'chore/describe-greet-in-the-readme',
    'bugfix/require-libvirt-0.9.7', 'bugfix/issue-812-require-libvirt-0.9.7',
  ]) assert.deepEqual(check(name), { code: 0, out: 'branch', err: '' }, name);
});

test('each problem has its own line', () => {
  for (const [name, problem] of [
    ['', /the name is empty/],
    ['feature/a\nfeature/b', /more than one line/],
    ['login-page', /not <type>\/<branch description>/],
    ['task/login', /unknown type 'task'/],
    ['docs/readme', /unknown type 'docs'/],
    ['main/login', /unknown type 'main'/],
    ['feature/auth/login', /second \//],
    ['feature/', /branch description after \/ is empty/],
    ['feature/Login', /uppercase letter/],
    ['Feature/login', /uppercase letter/],
    ['feature/login_page', /character outside a-z, 0-9, - and \./],
    ['feature/add login', /character outside a-z, 0-9, - and \./],
    ['feature/café', /character outside a-z, 0-9, - and \./],
    ['feature/-login', /starts with - or \./],
    ['feature/.login', /starts with - or \./],
    ['feature/login-', /ends with - or \./],
    ['release/v1.2.', /ends with - or \./],
    ['feature/new--login', /two - or two \. in a row/],
    ['release/v1..2', /two - or two \. in a row/],
    ['feature/a.-b', /\. next to -/],
    ['feature/a-.b', /\. next to -/],
  ]) {
    const r = check(name);
    assert.equal(r.code, 1, JSON.stringify(name));
    assert.match(r.out, problem, JSON.stringify(name));
  }
});

test('one name can have several problems', () => {
  const r = check('Feature/Login_Page');
  assert.equal(r.code, 1);
  assert.match(r.out, /unknown type 'Feature'/);
  assert.match(r.out, /uppercase letter/);
  assert.match(r.out, /character outside/);
});

test('a name that is not valid and has no trunk exemption', () => {
  for (const name of ['trunk', 'staging', 'feature-x', 'Main', 'main ']) assert.equal(check(name).code, 1, name);
});

test('the verdict equals the pattern of the specification', () => {
  const parts = ['a', 'ab', '1', 'a1', 'v1.2.0', 'a.b', 'a-b', 'a--b', 'a.-b', 'a-.b', '-a', 'a-', '.a', 'a.', 'A', 'a_b', 'a b', 'a/b', '', 'é'];
  const names = ['main', 'master', 'develop', 'mainx', 'main/', 'feature', 'x'];
  for (const type of [...TYPES, 'docs', 'Feature', '']) for (const part of parts) names.push(`${type}/${part}`);
  for (const name of names) {
    const r = check(name);
    assert.equal(r.code === 0, SPEC.test(name), `${JSON.stringify(name)} -> ${r.code}: ${r.out}`);
    if (r.code === 1) assert.notEqual(r.out, '', `${JSON.stringify(name)} failed with no problem line`);
  }
});

test('a trailing newline is not part of the name, and a carriage return is a problem', () => {
  assert.deepEqual(check('feature/a\n'), { code: 0, out: 'branch', err: '' });
  const crlf = check('feature/a\r\n');
  assert.equal(crlf.code, 1);
  assert.match(crlf.out, /more than one line/);
});

test('the locale does not change a verdict', () => {
  for (const env of [{ LC_ALL: 'C' }, { LC_ALL: 'en_US.UTF-8' }, { LC_ALL: '', LANG: 'de_DE.UTF-8' }]) {
    assert.equal(check('feature/login', { env }).code, 0);
    assert.equal(check('feature/Login', { env }).code, 1);
    assert.equal(check('feature/café', { env }).code, 1);
    assert.equal(check('feature/ünder', { env }).code, 1);
  }
});

test('--help exits 0, and any other argument exits 2', () => {
  const help = check('', { args: ['--help'] });
  assert.equal(help.code, 0);
  assert.match(help.out, /Usage: check-branch\.sh/);
  for (const args of [['feature/x'], ['--fix'], ['', 'x']]) {
    const r = check('feature/x', { args });
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, /error:/);
  }
});

test('the script runs outside a repository', () => {
  assert.deepEqual(check('feature/x', { cwd: tmpDir() }), { code: 0, out: 'branch', err: '' });
});
