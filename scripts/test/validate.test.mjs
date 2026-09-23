import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { editJson, makeRepo, runScript, write } from './fixture.mjs';

const validate = (root) => runScript('validate.mjs', ['--skip-claude', '--repo', root]);

function expectError(mutate, pattern) {
  const root = makeRepo();
  mutate(root);
  const r = validate(root);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, pattern);
}

test('a clean repo passes', () => {
  const r = validate(makeRepo());
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /2 plugin\(s\), 0 error\(s\)/);
});

test('an empty plugins/ fails rather than passing silently', () => {
  expectError((root) => {
    fs.rmSync(path.join(root, 'plugins/alpha'), { recursive: true });
    fs.rmSync(path.join(root, 'plugins/vendor'), { recursive: true });
  }, /no plugins found/);
});

test('codex manifest version must match the claude manifest', () => {
  expectError((root) => editJson(root, 'plugins/vendor/beta/build/.codex-plugin/plugin.json', (m) => (m.version = '1.0.1')), /differs from \.claude-plugin version/);
});

test('a Codex catalog entry needs a .codex-plugin manifest', () => {
  expectError((root) => fs.rmSync(path.join(root, 'plugins/vendor/beta/build/.codex-plugin'), { recursive: true }), /has no \.codex-plugin\/plugin\.json/);
});

test('stable ref must be <name>--stable', () => {
  expectError((root) => editJson(root, '.claude-plugin/marketplace.json', (c) => (c.plugins[0].source.ref = 'main')), /ref must be "alpha--stable"/);
});

test('catalog entry name must match the manifest name', () => {
  expectError((root) => editJson(root, 'plugins/.claude-plugin/marketplace.json', (c) => (c.plugins[0].name = 'alfa')), /entry name differs from manifest name "alpha"/);
});

test('dev and stable catalogs must list the same plugins', () => {
  expectError((root) => editJson(root, 'plugins/.claude-plugin/marketplace.json', (c) => c.plugins.pop()), /Claude dev catalog lists/);
});

test('an unlisted plugin fails', () => {
  expectError((root) => write(root, 'plugins/gamma/build/.claude-plugin/plugin.json', { name: 'gamma', version: '1.0.0', description: 'g', license: 'MIT' }), /"gamma" is missing from the Claude catalogs/);
});

test('user-invoked skill in a Codex plugin needs openai.yaml', () => {
  expectError((root) => fs.rmSync(path.join(root, 'plugins/vendor/beta/build/skills/beta-skill/agents'), { recursive: true }), /needs agents\/openai\.yaml/);
});

test('skill name must equal its directory', () => {
  expectError((root) => fs.renameSync(path.join(root, 'plugins/vendor/beta/build/skills/beta-skill'), path.join(root, 'plugins/vendor/beta/build/skills/other')), /must equal its directory name "other"/);
});

test('non-semver version fails', () => {
  expectError((root) => editJson(root, 'plugins/alpha/build/.claude-plugin/plugin.json', (m) => (m.version = '1.0')), /is not MAJOR\.MINOR\.PATCH/);
});
