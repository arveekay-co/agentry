import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { gitInit, readJson, runScript, tmpDir, write } from './fixture.mjs';

// An upstream repo shaped unlike a plugin, and a wrapper that maps, patches, and overlays it.
function setup({ patch, overlay } = {}) {
  const upstream = tmpDir('agentry-upstream-');
  write(upstream, 'LICENSE', 'MIT License\n');
  write(upstream, 'tool/skill/SKILL.md', '---\nname: tool\ndescription: A tool.\n---\n\n# tool\n');
  write(upstream, 'tool/skill/scripts/run.py', 'print("hi")\n');
  write(upstream, 'tool/README.md', 'not vendored\n');
  gitInit(upstream);

  const repo = tmpDir();
  const root = 'plugins/vendor/tool';
  write(repo, `${root}/build/.claude-plugin/plugin.json`, { name: 'tool', version: '1.0.0', description: 'd', license: 'MIT' });
  write(repo, `${root}/build/.codex-plugin/plugin.json`, { name: 'tool', version: '1.0.0', description: 'd', license: 'MIT' });
  write(repo, `${root}/vendor.json`, {
    upstream,
    commit: 'unset',
    license: 'MIT',
    files: {
      'skills/tool/SKILL.md': 'tool/skill/SKILL.md',
      'skills/tool/scripts': 'tool/skill/scripts',
      'skills/tool/LICENSE': 'LICENSE',
    },
  });
  write(repo, `${root}/patches/0001-user-only.patch`, patch ?? [
    'Make it user-invoked.',
    '',
    '--- a/skills/tool/SKILL.md',
    '+++ b/skills/tool/SKILL.md',
    '@@ -1,4 +1,5 @@',
    ' ---',
    ' name: tool',
    ' description: A tool.',
    '+disable-model-invocation: true',
    ' ---',
    '',
  ].join('\n'));
  write(repo, `${root}/overlay/${overlay ?? 'skills/tool/agents/openai.yaml'}`, 'policy:\n  allow_implicit_invocation: false\n');
  const sync = (...a) => runScript('sync-vendored.mjs', ['--repo', repo, '--root', root, ...a]);
  return { repo, root, upstream, sync, build: path.join(repo, root, 'build') };
}

test('map → patch → overlay builds the expected tree and records a hash', () => {
  const { repo, root, sync, build } = setup();
  const r = sync();
  assert.equal(r.code, 0, r.out);
  assert.match(fs.readFileSync(path.join(build, 'skills/tool/SKILL.md'), 'utf8'), /disable-model-invocation: true/);
  assert.ok(fs.existsSync(path.join(build, 'skills/tool/agents/openai.yaml')));
  assert.ok(fs.existsSync(path.join(build, 'skills/tool/LICENSE')));
  assert.ok(!fs.existsSync(path.join(build, 'README.md')));
  assert.match(readJson(repo, `${root}/vendor.json`).treeHash, /^[0-9a-f]{64}$/);
  assert.equal(sync('--verify-integrity').code, 0);
});

test('an in-place edit fails the integrity check', () => {
  const { sync, build } = setup();
  sync();
  fs.appendFileSync(path.join(build, 'skills/tool/scripts/run.py'), '# edited\n');
  const r = sync('--verify-integrity');
  assert.equal(r.code, 1);
  assert.match(r.out, /differ from recorded treeHash/);
});

test('re-sync after an overlay change bumps every manifest', () => {
  const { repo, root, sync } = setup();
  sync();
  write(repo, `${root}/overlay/skills/tool/agents/extra.yaml`, 'x: 1\n');
  const r = sync();
  assert.equal(r.code, 0, r.out);
  assert.equal(readJson(repo, `${root}/build/.claude-plugin/plugin.json`).version, '1.1.0');
  assert.equal(readJson(repo, `${root}/build/.codex-plugin/plugin.json`).version, '1.1.0');
});

test('a patch that no longer applies aborts the sync', () => {
  const { sync } = setup({ patch: '--- a/skills/tool/SKILL.md\n+++ b/skills/tool/SKILL.md\n@@ -1,2 +1,3 @@\n ---\n-name: other\n+name: tool\n+x: y\n' });
  const r = sync();
  assert.equal(r.code, 1);
  assert.match(r.out, /does not apply to upstream/);
});

test('an overlay file may not overwrite a mapped upstream file', () => {
  const { sync } = setup({ overlay: 'skills/tool/scripts/run.py' });
  const r = sync();
  assert.equal(r.code, 1);
  assert.match(r.out, /would overwrite a mapped upstream file/);
});

test('a symlink in the managed tree fails the integrity check', () => {
  const { sync, build } = setup();
  sync();
  fs.symlinkSync('/etc/hosts', path.join(build, 'skills/tool/EVIL'));
  const r = sync('--verify-integrity');
  assert.equal(r.code, 1);
  assert.match(r.out, /symlink not allowed/);
});
