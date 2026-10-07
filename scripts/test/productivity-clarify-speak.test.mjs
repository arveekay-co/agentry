// Tests for the productivity plugin's clarify skill: scripts/clarify-speak.sh.
// The script reads a hook input on stdin and keeps its records under CLAUDE_PLUGIN_DATA, so each
// test is one bash run against a temp directory.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { SCRIPTS, tmpDir } from './fixture.mjs';

const SCRIPT = path.join(path.dirname(SCRIPTS), 'plugins/productivity/build/scripts/clarify-speak.sh');
const HOOKS = path.join(path.dirname(SCRIPTS), 'plugins/productivity/build/hooks/hooks.json');
const SESSION = '3ae360ac-c50c-4696-94a9-f362d8eeb069';

function run(mode, input, data) {
  const env = { ...process.env };
  delete env.CLAUDE_PLUGIN_DATA;
  if (data) env.CLAUDE_PLUGIN_DATA = data;
  const r = spawnSync('bash', [SCRIPT, mode], { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', env });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

// The input that Claude Code 2.1.292 sends for a typed plugin skill.
const typed = (args, name = 'productivity:clarify', session = SESSION) => ({
  session_id: session, cwd: '/work', hook_event_name: 'UserPromptExpansion', expansion_type: 'slash_command',
  command_name: name, command_args: args, command_source: 'plugin', prompt: `/${name} ${args}`,
});
const compacted = (session = SESSION) => ({ session_id: session, cwd: '/work', hook_event_name: 'SessionStart', source: 'compact' });
const record = (data, session = SESSION) => path.join(data, 'clarify-speak', session);

test('mark records a typed speak', () => {
  for (const args of ['speak', 'speak ', '  speak', 'speak and more text', 'speak\nnext line']) {
    const data = tmpDir();
    assert.deepEqual(run('mark', typed(args), data), { code: 0, out: '', err: '' }, args);
    assert.ok(fs.existsSync(record(data)), args);
  }
});

test('mark ignores write mode, other text, and other commands', () => {
  for (const input of [
    typed('write README.md'), typed('write speak.md'), typed('speaker'), typed(''), typed('"speak"'), typed('speak"x'), typed('speak\\dir'),
    typed('speak', 'productivity:git'), typed('speak', 'other:clarify'), typed('speak', 'clarify'),
    { session_id: SESSION, hook_event_name: 'UserPromptSubmit', prompt: '/productivity:clarify speak' },
  ]) {
    const data = tmpDir();
    assert.deepEqual(run('mark', input, data), { code: 0, out: '', err: '' }, JSON.stringify(input));
    assert.ok(!fs.existsSync(record(data)), JSON.stringify(input));
  }
});

test('remind prints the rules only for a session that has a record', () => {
  const data = tmpDir();
  assert.deepEqual(run('remind', compacted(), data), { code: 0, out: '', err: '' });
  run('mark', typed('speak'), data);
  const r = run('remind', compacted(), data);
  assert.equal(r.code, 0);
  const out = JSON.parse(r.out).hookSpecificOutput;
  assert.equal(out.hookEventName, 'SessionStart');
  assert.match(out.additionalContext, /clarify speak/);
  assert.match(out.additionalContext, /Keep the meaning/);
  assert.deepEqual(run('remind', compacted('another-session'), data), { code: 0, out: '', err: '' });
});

test('a write after a speak keeps the record', () => {
  const data = tmpDir();
  run('mark', typed('speak'), data);
  run('mark', typed('write README.md'), data);
  assert.ok(fs.existsSync(record(data)));
});

test('a session id that is not an id writes nothing', () => {
  for (const session of ['../../escape', 'a/b', 'a b', '']) {
    const data = tmpDir();
    assert.deepEqual(run('mark', typed('speak', 'productivity:clarify', session), data), { code: 0, out: '', err: '' }, session);
    assert.deepEqual(fs.readdirSync(data), [], session);
    assert.equal(run('remind', compacted(session), data).out, '', session);
  }
});

test('input that is not a hook input does nothing', () => {
  const data = tmpDir();
  for (const input of ['', 'not json', '{}']) assert.deepEqual(run('mark', input, data), { code: 0, out: '', err: '' }, input);
  assert.deepEqual(fs.readdirSync(data), []);
});

test('with no data directory both modes do nothing', () => {
  assert.deepEqual(run('mark', typed('speak')), { code: 0, out: '', err: '' });
  assert.deepEqual(run('remind', compacted()), { code: 0, out: '', err: '' });
});

test('mark removes the records of old sessions', () => {
  const data = tmpDir();
  const old = record(data, 'old-session');
  fs.mkdirSync(path.dirname(old), { recursive: true });
  fs.writeFileSync(old, '');
  const past = new Date(Date.now() - 40 * 24 * 3600 * 1000);
  fs.utimesSync(old, past, past);
  run('mark', typed('speak'), data);
  assert.ok(!fs.existsSync(old));
  assert.ok(fs.existsSync(record(data)));
});

test('--help prints the usage', () => {
  const r = spawnSync('bash', [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /clarify-speak\.sh mark/);
});

test('hooks.json runs the script for both events', () => {
  const { hooks } = JSON.parse(fs.readFileSync(HOOKS, 'utf8'));
  assert.match(hooks.UserPromptExpansion[0].hooks[0].command, /scripts\/clarify-speak\.sh" mark$/);
  assert.equal(hooks.SessionStart[0].matcher, 'compact');
  assert.match(hooks.SessionStart[0].hooks[0].command, /scripts\/clarify-speak\.sh" remind$/);
});
