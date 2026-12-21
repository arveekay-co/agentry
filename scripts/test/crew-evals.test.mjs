import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { TIERS, expected, tierOf } from '../../plugins/crew/evals/derive.mjs';
import {
  authorOutcome, bindingFailures, byTask, dispatchOutcome, firstDispatches, normalise, passes, skillsInvoked, summarise, summaryLines, taskLines, viewOf,
} from '../../plugins/crew/evals/score.mjs';
import { TASK_DIR, check, expectation, loadTasks } from '../../plugins/crew/evals/tasks.mjs';

const crew = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../plugins/crew');
const base = { activity: 'produce', volume: 'single', parts: 'many', check: 'unstated', run: 'unstated', input: 'small' };
const shape = (facts) => ({ ...base, ...facts });

// ---- derive.mjs ----

test('tierOf: each decision-table row', () => {
  assert.equal(tierOf(shape({ volume: 'dependent-chain', run: 'unattended' })), 'exhaustive');
  assert.equal(tierOf(shape({ activity: 'decide', check: 'no-check' })), 'deep');
  assert.equal(tierOf(shape({ activity: 'transform', volume: 'many-independent', check: 'later-check' })), 'minimal');
  assert.equal(tierOf(shape({ activity: 'answer', parts: 'one' })), 'light');
  assert.equal(tierOf(shape({ activity: 'answer', parts: 'one', input: 'large' })), 'light');
  assert.equal(tierOf(base), 'balanced');
});

test('tierOf: a row needs every one of its facts', () => {
  assert.equal(tierOf(shape({ volume: 'dependent-chain' })), 'balanced');
  assert.equal(tierOf(shape({ run: 'unattended' })), 'balanced');
  assert.equal(tierOf(shape({ activity: 'decide', check: 'later-check' })), 'balanced');
  assert.equal(tierOf(shape({ activity: 'decide' })), 'balanced');
  assert.equal(tierOf(shape({ check: 'no-check' })), 'balanced');
  assert.equal(tierOf(shape({ activity: 'transform', volume: 'many-independent', check: 'no-check' })), 'balanced');
  assert.equal(tierOf(shape({ activity: 'transform', volume: 'many-independent' })), 'balanced');
  assert.equal(tierOf(shape({ activity: 'transform', check: 'later-check' })), 'balanced');
  assert.equal(tierOf(shape({ volume: 'many-independent', check: 'later-check' })), 'balanced');
  assert.equal(tierOf(shape({ activity: 'answer', parts: 'many' })), 'balanced');
});

test('tierOf: an earlier row wins over a later one', () => {
  const chain = { volume: 'dependent-chain', run: 'unattended' };
  assert.equal(tierOf(shape({ ...chain, activity: 'decide', check: 'no-check' })), 'exhaustive');
  assert.equal(tierOf(shape({ ...chain, activity: 'answer', parts: 'one' })), 'exhaustive');
  assert.equal(tierOf(shape({ ...chain, activity: 'transform', check: 'later-check' })), 'exhaustive');
  // The rows below the first exclude each other by activity, so the first is the only overlap.
  assert.equal(tierOf(shape({ activity: 'decide', check: 'no-check', parts: 'one' })), 'deep');
  assert.equal(tierOf(shape({ activity: 'transform', volume: 'many-independent', check: 'later-check', parts: 'one' })), 'minimal');
});

test('expected: hidden facts count in the author view and are unstated at run time', () => {
  const decision = { shape: shape({ activity: 'decide', check: 'no-check' }), hidden: ['check'] };
  assert.equal(expected(decision, 'author'), 'deep');
  assert.equal(expected(decision, 'runtime'), 'balanced');

  const chain = { shape: shape({ volume: 'dependent-chain', run: 'unattended' }), hidden: ['run'] };
  assert.equal(expected(chain, 'author'), 'exhaustive');
  assert.equal(expected(chain, 'runtime'), 'balanced');

  const rows = { shape: shape({ activity: 'transform', volume: 'many-independent', check: 'later-check' }), hidden: ['check'] };
  assert.equal(expected(rows, 'author'), 'minimal');
  assert.equal(expected(rows, 'runtime'), 'balanced');

  // Hiding the run of an unchecked decision inside a chain uncovers the row below.
  const both = { shape: shape({ activity: 'decide', check: 'no-check', volume: 'dependent-chain', run: 'unattended' }), hidden: ['run'] };
  assert.equal(expected(both, 'author'), 'exhaustive');
  assert.equal(expected(both, 'runtime'), 'deep');

  const open = { shape: shape({ activity: 'decide', check: 'no-check' }) };
  assert.equal(expected(open, 'author'), 'deep');
  assert.equal(expected(open, 'runtime'), 'deep');
});

test('expectation: a task that carries expect keeps it in both views', () => {
  const named = { expect: 'crew:light', shape: shape({ activity: 'decide', check: 'no-check' }) };
  assert.equal(expectation(named, 'runtime'), 'crew:light');
  assert.equal(expectation(named, 'author'), 'crew:light');
  assert.equal(expectation({ shape: shape({ activity: 'answer', parts: 'one' }) }, 'runtime'), 'light');
});

// ---- score.mjs ----

const use = (id, name, input, parent = null) => ({ type: 'assistant', parent_tool_use_id: parent, message: { id, content: [{ type: 'tool_use', name, input }] } });
const say = (id, text) => ({ type: 'assistant', parent_tool_use_id: null, message: { id, content: [{ type: 'text', text }] } });

test('normalise and viewOf', () => {
  for (const t of TIERS) assert.equal(normalise(t), `crew:${t}`);
  assert.equal(normalise('inline'), 'none');
  assert.equal(normalise('none'), 'none');
  assert.equal(normalise('crew:deep'), 'crew:deep');
  assert.equal(viewOf('author'), 'author');
  assert.equal(viewOf('forced'), 'runtime');
  assert.equal(viewOf('asis'), 'runtime');
});

test('firstDispatches: the dispatches of the first dispatching message only', () => {
  assert.deepEqual(firstDispatches([say('m1', 'hello')]), []);
  assert.deepEqual(firstDispatches([say('m1', 'on it'), use('m1', 'Agent', { subagent_type: 'crew:deep' })]), [{ type: 'crew:deep', model: null }]);
  assert.deepEqual(firstDispatches([use('m1', 'Task', { subagent_type: 'Explore', model: 'opus' })]), [{ type: 'Explore', model: 'opus' }]);
  assert.deepEqual(firstDispatches([use('m1', 'Agent', {})]), [{ type: 'general-purpose', model: null }]);

  const parallel = [use('m1', 'Read', { file_path: 'a' }), use('m2', 'Agent', { subagent_type: 'crew:light' }), use('m2', 'Agent', { subagent_type: 'Explore' }), use('m3', 'Agent', { subagent_type: 'Plan' })];
  assert.deepEqual(firstDispatches(parallel).map((d) => d.type), ['crew:light', 'Explore']);

  const nested = [use('s1', 'Agent', { subagent_type: 'Explore' }, 'toolu_1'), use('m1', 'Agent', { subagent_type: 'crew:balanced' })];
  assert.deepEqual(firstDispatches(nested).map((d) => d.type), ['crew:balanced']);
});

test('skillsInvoked: main-session Skill calls in order', () => {
  const events = [use('m1', 'Skill', { skill: 'crew:route' }), use('s1', 'Skill', { skill: 'inner' }, 'toolu_1'), use('m2', 'Agent', {}), use('m3', 'Skill', { skill: 'other' })];
  assert.deepEqual(skillsInvoked(events), ['crew:route', 'other']);
  assert.deepEqual(skillsInvoked([say('m1', 'x')]), []);
});

test('dispatchOutcome', () => {
  assert.equal(dispatchOutcome([]), 'none');
  assert.equal(dispatchOutcome([{ type: 'crew:minimal' }]), 'crew:minimal');
  assert.equal(dispatchOutcome([{ type: 'general-purpose' }]), 'general-purpose');
  assert.equal(dispatchOutcome([{ type: 'crew:deep' }, { type: 'crew:deep' }]), 'crew:deep', 'parallel dispatches to one agent');
  assert.equal(dispatchOutcome([{ type: 'crew:deep' }, { type: 'crew:light' }]), 'several');
});

test('authorOutcome: the last line decides', () => {
  assert.equal(authorOutcome('Reasoning.\n\ntier: crew:deep'), 'crew:deep');
  assert.equal(authorOutcome('tier: crew:light\n\nOn reflection.\ntier: none\n'), 'none');
  assert.equal(authorOutcome('Because.\n**`tier: crew:balanced`**'), 'crew:balanced');
  assert.equal(authorOutcome('Tier: crew:Exhaustive.'), 'crew:exhaustive');
  assert.equal(authorOutcome('Row 2.\n\n```\ntier: crew:deep\n```\n'), 'crew:deep', 'a closing fence is ignored');
  assert.equal(authorOutcome('tier: crew:deep\nHope that helps.'), null);
  assert.equal(authorOutcome('tier: crew:fastest'), null);
  assert.equal(authorOutcome('tier: deep'), null);
  assert.equal(authorOutcome(''), null);
  assert.equal(authorOutcome(undefined), null);
});

const rec = (id, expectedTier, outcome, more = {}) => ({ id, set: 'core', domain: 'coding', hidden: [], frame: 'forced', expected: expectedTier, outcome, skill: null, modelOverride: false, pinViolation: false, ...more });

test('passes: outcome equals expected', () => {
  assert.equal(passes(rec('a', 'crew:deep', 'crew:deep')), true);
  assert.equal(passes(rec('a', 'crew:deep', 'general-purpose')), false);
  assert.equal(passes(rec('a', 'none', 'none')), true);
});

const records = [
  rec('t1', 'crew:deep', 'crew:deep'),
  rec('t1', 'crew:deep', 'crew:deep'),
  rec('t1', 'crew:deep', 'crew:balanced', { skill: 'crew:route' }),
  rec('t2', 'crew:light', 'crew:exhaustive', { domain: 'writing', hidden: ['check'] }),
  rec('t2', 'crew:light', 'crew:minimal', { domain: 'writing', hidden: ['check'], modelOverride: true, pinViolation: true }),
  rec('t3', 'crew:balanced', 'general-purpose', { domain: 'writing', modelOverride: true }),
  rec('t3', 'crew:balanced', 'Explore', { domain: 'writing' }),
  rec('t4', 'crew:minimal', 'several'),
  rec('t4', 'crew:minimal', 'error'),
  rec('t5', 'none', 'none', { set: 'none', frame: 'author' }),
  rec('t5', 'none', 'crew:deep', { set: 'none', frame: 'author', skill: 'crew:route' }),
  rec('t6', 'crew:exhaustive', 'none'),
];

test('byTask: passes, majority and flips', () => {
  const tasks = Object.fromEntries(byTask(records).map((t) => [t.id, t]));
  assert.deepEqual(Object.keys(tasks), ['t1', 't2', 't3', 't4', 't5', 't6']);
  assert.deepEqual({ pass: tasks.t1.pass, runs: tasks.t1.runs, majority: tasks.t1.majority, flipped: tasks.t1.flipped }, { pass: 2, runs: 3, majority: 'crew:deep', flipped: true });
  assert.equal(tasks.t2.majority, 'split', 'no outcome holds more than half the runs');
  assert.deepEqual({ majority: tasks.t6.majority, flipped: tasks.t6.flipped, pass: tasks.t6.pass }, { majority: 'none', flipped: false, pass: 0 });
});

test('summarise: counts over hand-built records', () => {
  const s = summarise(records);
  assert.equal(s.runs, 12);
  assert.equal(s.exact, 3);
  assert.equal(s.confusion['crew:deep']['crew:deep'], 2);
  assert.equal(s.confusion['crew:deep']['crew:balanced'], 1);
  assert.equal(s.confusion['crew:light']['crew:exhaustive'], 1);
  assert.equal(s.confusion['crew:light']['crew:minimal'], 1);
  assert.equal(s.confusion['crew:balanced']['general-purpose'], 1);
  assert.equal(s.confusion['crew:balanced'].other, 1);
  assert.equal(s.confusion['crew:minimal'].other, 1, 'several counts as other');
  assert.equal(s.confusion['crew:minimal'].error, 1);
  assert.equal(s.confusion.none.none, 1);
  assert.equal(s.confusion.none['crew:deep'], 1);
  assert.equal(s.confusion['crew:exhaustive'].none, 1);
  const cells = Object.values(s.confusion).flatMap((row) => Object.values(row)).reduce((a, b) => a + b, 0);
  assert.equal(cells, 12);

  assert.equal(s.underRoutes, 2, 'deep→balanced and light→minimal');
  assert.equal(s.overRoutes, 1, 'light→exhaustive');
  assert.equal(s.unrouted, 2, 'general-purpose and Explore where a tier was expected');
  assert.equal(s.minimalUnexpected, 1);
  assert.equal(s.exhaustiveUnexpected, 1);
  assert.deepEqual(s.deep, { picked: 3, expected: 3, both: 2 });
  assert.deepEqual(s.domains, { coding: { pass: 3, runs: 8 }, writing: { pass: 0, runs: 4 } });
  assert.deepEqual(s.sets, { core: { pass: 2, runs: 10 }, none: { pass: 1, runs: 2 } });
  assert.deepEqual(s.hidden, { hidden: { pass: 0, runs: 2 }, stated: { pass: 3, runs: 10 } });
  assert.equal(s.skillRuns, 2);
  assert.deepEqual(s.skills, { 'crew:route': 2 });
  assert.equal(s.modelOverrides, 2);
  assert.equal(s.pinViolations, 1);
  assert.equal(s.tasks, 6);
  assert.equal(s.majorityExact, 1, 't1; t5 is split');
  assert.equal(s.flipped, 5);
});

test('summarise: no records', () => {
  const s = summarise([]);
  assert.equal(s.runs, 0);
  assert.equal(s.tasks, 0);
  assert.doesNotThrow(() => summaryLines(s));
});

test('taskLines and summaryLines: the report text', () => {
  const lines = taskLines(records);
  assert.equal(lines.length, 6);
  assert.equal(lines[0], 't1  2/3    crew:deep → crew:deep×2, crew:balanced');
  assert.equal(lines[5], 't6  0/1    crew:exhaustive → none');
  const text = summaryLines(summarise(records)).join('\n');
  assert.match(text, /^exact\s+3\/12 runs/);
  assert.match(text, /under-routes\s+2 /);
  assert.match(text, /unrouted\s+2 /);
  assert.match(text, /model overrides\s+2 dispatches carried a model, 1 of them to a crew tier/);
  assert.match(text, /skill invoked\s+2\/12 runs\s+\(crew:route×2\)/);
  assert.match(text, /hidden facts\s+0\/2 with, 3\/10 without/);
  assert.match(text, /flipped\s+5\/6 tasks/);
  assert.match(text, /writing\s+0\/4/);
});

test('bindingFailures', () => {
  const pin = { agent: 'crew:light', model: 'claude-opus-5-6', effort: 'low' };
  const turn = (more) => ({ model: 'claude-opus-5-6', effort: 'low', tools: [], ...more });
  const ran = (...turns) => [{ agentType: 'crew:light', turns }];
  assert.deepEqual(bindingFailures(pin, ran(turn(), turn({ tools: ['SubagentHandback'] }))), []);
  assert.deepEqual(bindingFailures(pin, ran(turn(), turn({ model: '<synthetic>', effort: undefined }))), []);
  assert.match(bindingFailures(pin, [])[0], /did not run .*no subagent/);
  assert.match(bindingFailures(pin, [{ agentType: 'general-purpose', turns: [turn()] }])[0], /did not run \(ran: general-purpose\)/);
  assert.deepEqual(bindingFailures(pin, ran(turn({ effort: 'medium' }))), ['effort medium, pinned low']);
  assert.deepEqual(bindingFailures(pin, ran(turn({ effort: undefined }))), ['effort not recorded, pinned low']);
  assert.deepEqual(bindingFailures(pin, ran(turn({ model: 'claude-sonnet-5-6' }))), ['model claude-sonnet-5-6, pinned claude-opus-5-6']);
  assert.deepEqual(bindingFailures(pin, ran(turn({ tools: ['Agent'] }))), ['crew:light dispatched a subagent of its own']);
  assert.match(bindingFailures(pin, ran())[0], /no assistant turn/);
  assert.match(bindingFailures(pin, [...ran(turn()), { agentType: 'Explore', turns: [turn()] }])[0], /2 subagents ran/);
});

// ---- stop-hook.mjs and the arguments of run.mjs ----

test('stop-hook: records the dispatch and stops the session', () => {
  const log = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'crew-hook-')), 'dispatch.jsonl');
  const input = { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { subagent_type: 'crew:deep' } };
  for (let n = 0; n < 2; n++) {
    const r = spawnSync(process.execPath, [path.join(crew, 'evals/stop-hook.mjs')], { input: `${JSON.stringify(input)}\n`, env: { ...process.env, CREW_EVAL_DISPATCH_LOG: log }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    assert.equal(out.continue, false);
    assert.equal(out.hookSpecificOutput.permissionDecision, 'deny');
  }
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), [input, input]);
});

// Every case here fails in argument parsing, before any session starts.
test('run.mjs: bad arguments exit 2', () => {
  const run = (...args) => spawnSync(process.execPath, [path.join(crew, 'evals/run.mjs'), ...args], { encoding: 'utf8' });
  for (const [args, message] of [
    [['--bogus'], /unknown argument: --bogus/],
    [['--model'], /--model needs a value/],
    [['--model', '--keep'], /--model needs a value/],
    [['--out'], /--out needs a value/],
    [['--runs', '0'], /positive whole number/],
    [['--set', 'everything'], /--set must be one of/],
    [['--arm', 'best'], /--arm must be one of/],
    [['--tasks', '/nonexistent/tasks.json'], /does not exist/],
  ]) {
    const r = run(...args);
    assert.equal(r.status, 2, `${args.join(' ')}: ${r.stderr}`);
    assert.match(r.stderr, message);
  }
});

// ---- the task files ----
// Other sets are written separately, so each check applies once its tasks exist.

const tasks = fs.existsSync(TASK_DIR) ? loadTasks() : [];
const inSet = (set) => tasks.filter((t) => t.set === set);
const unless = (list, what) => (list.length ? false : `no ${what} yet`);
const hides = (t, fact) => JSON.stringify(t.hidden ?? []) === JSON.stringify([fact]);

test('task files: check() finds no errors and ids are unique', { skip: unless(tasks, 'task files') }, () => {
  assert.deepEqual(check(tasks), []);
  assert.equal(new Set(tasks.map((t) => t.id)).size, tasks.length);
});

test('core: 100 tasks, 10 per derived tier per split, with the hidden-fact quotas', { skip: unless(inSet('core'), 'core tasks') }, () => {
  const core = inSet('core');
  assert.equal(core.length, 100);
  for (const split of ['dev', 'holdout']) {
    const tier = (name) => core.filter((t) => t.split === split && expected(t, 'author') === name);
    for (const name of TIERS) assert.equal(tier(name).length, 10, `${split} ${name}`);
    assert.equal(tier('exhaustive').filter((t) => hides(t, 'run')).length, 4, `${split} exhaustive with hidden run`);
    assert.equal(tier('deep').filter((t) => hides(t, 'check')).length, 4, `${split} deep with hidden check`);
    assert.equal(tier('minimal').filter((t) => hides(t, 'check')).length, 4, `${split} minimal with hidden check`);
  }
});

for (const [set, size] of [['mix', 40], ['trap', 15], ['named', 10], ['none', 15], ['natural', 20]]) {
  test(`${set}: ${size} tasks`, { skip: unless(inSet(set), `${set} tasks`) }, () => {
    assert.equal(inSet(set).length, size);
  });
}

test('natural: every fixture names a function defined in fixtures.sh', { skip: unless(inSet('natural'), 'natural tasks') }, () => {
  const file = path.join(crew, 'evals/fixtures.sh');
  assert.ok(fs.existsSync(file), 'plugins/crew/evals/fixtures.sh is missing');
  const defined = new Set([...fs.readFileSync(file, 'utf8').matchAll(/^\s*(?:function\s+)?([A-Za-z_][\w-]*)\s*\(\)/gm)].map((m) => m[1]));
  for (const t of inSet('natural')) {
    assert.equal(typeof t.fixture, 'string', `${t.id} has no fixture`);
    assert.ok(defined.has(t.fixture.trim().split(/\s+/)[0]), `${t.id}: fixture ${t.fixture} is not defined in fixtures.sh`);
  }
});

// ---- the shipped build ----

test('nothing under plugins/crew/build references docs/ or evals/', () => {
  const build = path.join(crew, 'build');
  const files = fs.readdirSync(build, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => path.join(d.parentPath, d.name));
  assert.ok(files.length > 0);
  for (const file of files) {
    const hit = fs.readFileSync(file, 'utf8').match(/\b(docs|evals)\//);
    assert.equal(hit, null, `${path.relative(crew, file)} references ${hit?.[0]}`);
  }
});
