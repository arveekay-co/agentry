import assert from 'node:assert/strict';
import { test } from 'node:test';
import { editJson, git, gitInit, makeRepo, runScript } from './fixture.mjs';

const release = (root, ...extra) => runScript('release.mjs', ['--no-push', '--repo', root, ...extra]);
const tags = (root) => git(root, 'tag', '--list').split('\n').filter(Boolean).sort();

test('dry run plans every untagged plugin and creates nothing', () => {
  const root = makeRepo();
  gitInit(root);
  const r = release(root, '--dry-run');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /plan\s+alpha--v1\.0\.0 \+ move alpha--stable/);
  assert.match(r.out, /plan\s+beta--v1\.0\.0 \+ move beta--stable/);
  assert.deepEqual(tags(root), []);
});

test('first run tags every plugin, a re-run is a no-op', () => {
  const root = makeRepo();
  gitInit(root);
  assert.equal(release(root).code, 0);
  assert.deepEqual(tags(root), ['alpha--stable', 'alpha--v1.0.0', 'beta--stable', 'beta--v1.0.0']);
  const again = release(root);
  assert.equal(again.code, 0, again.out);
  assert.match(again.out, /nothing to release/);
});

test('a bump tags only that plugin; an rc never moves --stable', () => {
  const root = makeRepo();
  gitInit(root);
  release(root);
  const firstStable = git(root, 'rev-parse', 'beta--stable');

  editJson(root, 'plugins/alpha/build/.claude-plugin/plugin.json', (m) => (m.version = '1.1.0'));
  editJson(root, 'plugins/vendor/beta/build/.claude-plugin/plugin.json', (m) => (m.version = '2.0.0-rc.1'));
  git(root, 'commit', '-qam', 'bump');
  const r = release(root);
  assert.equal(r.code, 0, r.out);

  const head = git(root, 'rev-parse', 'HEAD');
  assert.equal(git(root, 'rev-parse', 'alpha--stable'), head);
  assert.equal(git(root, 'rev-parse', 'beta--v2.0.0-rc.1'), head);
  assert.equal(git(root, 'rev-parse', 'beta--stable'), firstStable);
});

test('a plugin absent from the stable catalogs is never tagged', () => {
  const root = makeRepo();
  editJson(root, '.claude-plugin/marketplace.json', (c) => (c.plugins = c.plugins.filter((p) => p.name !== 'alpha')));
  gitInit(root);
  release(root);
  assert.deepEqual(tags(root), ['beta--stable', 'beta--v1.0.0']);
});
