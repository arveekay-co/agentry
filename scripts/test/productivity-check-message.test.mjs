// Tests for the productivity plugin's git skill: scripts/check-message.sh.
// The script reads a draft on stdin and needs no git, so each test is one bash run.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { SCRIPTS } from './fixture.mjs';

const SCRIPT = path.join(path.dirname(SCRIPTS), 'plugins/productivity/build/skills/git/scripts/check-message.sh');

function check(message, ...args) {
  const r = spawnSync('bash', [SCRIPT, ...args], { input: message, encoding: 'utf8' });
  return { code: r.status, out: r.stdout.trim(), err: r.stderr };
}
const passes = (message, ...args) => assert.deepEqual(check(message, ...args), { code: 0, out: '', err: '' }, message);
const fails = (message, problem, ...args) => {
  const r = check(message, ...args);
  assert.equal(r.code, 1, message);
  assert.match(r.out, problem, message);
};

test('a header line in the Conventional Commits form passes', () => {
  for (const m of [
    'fix: use UTC timestamps', 'feat(api): add the list endpoint', 'docs(readme): describe `greet()`',
    'revert: paginate the list endpoints', 'chore: ignore .env.local', 'fix(compute): require libvirt 0.9.7 or newer',
  ]) passes(m);
});

test('a header line outside the form is a problem', () => {
  for (const m of ['Feat: x', 'feature: x', 'fix:x', 'fix : x', 'fix:  x', 'feat(): x', 'feat(my scope): x', 'feat!(api): x', 'add login'])
    fails(m, /header is not <type>\(<scope>\)!: <description>/);
});

test('the header line has 72 characters or fewer and no end punctuation', () => {
  passes(`fix: ${'a'.repeat(67)}`);
  fails(`fix: ${'a'.repeat(68)}`, /73 characters, more than 72/);
  for (const end of ['.', '!', '?']) fails(`fix: use UTC${end}`, /ends with punctuation/);
  passes('fix: call `greet()`');
});

test('one blank line follows the header line', () => {
  passes('fix: x\n\nThe body.');
  fails('fix: x\nThe body.', /one blank line after the header/);
});

test('a breaking change has ! and a footer, in both directions', () => {
  passes('feat!: x\n\nThe reason.\n\nBREAKING CHANGE: read `items`.');
  passes('feat(api)!: x\n\nBREAKING CHANGE: read `items`.');
  fails('feat!: x', /header has ! but the last paragraph has no 'BREAKING CHANGE: <description>' footer/);
  fails('feat!: x\n\nThe reason.', /header has ! but the last paragraph has no/);
  fails('feat: x\n\nBREAKING CHANGE: read `items`.', /footer but the header has no ! before the colon/);
});

test('BREAKING-CHANGE is the same token', () => {
  passes('feat!: x\n\nBREAKING-CHANGE: read `items`.');
  fails('feat: x\n\nBREAKING-CHANGE: read `items`.', /footer but the header has no !/);
});

test('a breaking-change footer needs a value', () => {
  fails('feat!: x\n\nBREAKING CHANGE: ', /header has ! but the last paragraph has no/);
  fails('feat!: x\n\nBREAKING CHANGE:', /header has ! but the last paragraph has no/);
});

test('the footer counts only in the last paragraph', () => {
  passes('docs: describe the footer\n\nWrite it on its own line:\nBREAKING CHANGE: what breaks\n\nThen give the migration path.');
  fails('feat!: x\n\nBREAKING CHANGE: read `items`.\n\nMore text.', /header has ! but the last paragraph has no/);
});

test('all footers are one paragraph, so an attribution footer does not hide the breaking change', () => {
  passes('feat!: x\n\nThe reason.\n\nBREAKING CHANGE: read `items`.\nCloses #12\nCo-Authored-By: A <a@example.com>');
  fails('feat!: x\n\nBREAKING CHANGE: read `items`.\n\nCo-Authored-By: A <a@example.com>', /keep all footers in one paragraph/);
});

test('a wrapped footer value passes', () => {
  passes('feat!: x\n\nBREAKING CHANGE: list endpoints return `{items, nextCursor}` instead\nof a bare array. Read `items` for the previous payload.');
});

test('--title checks only the header line', () => {
  passes('feat(api)!: drop the v1 endpoints', '--title');
  passes('fix: x\nsecond line', '--title');
  fails('Fix the thing', /header is not/, '--title');
  fails(`fix: ${'a'.repeat(68)}`, /more than 72/, '--title');
});

test('--help exits 0, and an unknown option exits 2', () => {
  assert.equal(check('', '--help').code, 0);
  const r = check('fix: x', '--body');
  assert.equal(r.code, 2);
  assert.match(r.err, /unknown option/);
});
