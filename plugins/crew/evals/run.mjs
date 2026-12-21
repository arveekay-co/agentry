#!/usr/bin/env node
// Run the crew tier-routing evals. Each run starts headless Claude Code in a fresh temporary
// directory with a crew build loaded, and records which subagent the session dispatches for one
// task (or, in the author frame, which tier it names).
//
//   node plugins/crew/evals/run.mjs [--set S]… [--split dev|holdout] [--id ID]… [--frame forced|author]
//        [--arm full|descriptions|baseline] [--runs N] [--jobs N] [--model M] [--effort E] [--keep]
//        [--out FILE] [--tasks FILE]…
//
// --set, --id and --tasks repeat. Defaults: every task set that has tasks (the binding set runs only
// when named), the full arm, 3 runs, 4 jobs, and a router on claude-opus-5-6 at medium effort.
// --split keeps the core tasks of one split. --tasks reads task files in place of tasks/*.json.
//
// Sets and how a task is put to the session:
//   core, mix, trap   forced frame: the session is told to hand the task to a subagent. With
//                     --frame author, core runs in the author frame instead.
//   none              author frame: the session is asked which tier a plugin step should dispatch,
//                     and ends its reply with `tier: crew:<name>` or `tier: none`.
//   named             the task text as it is.
//   natural           the task text as it is, in a directory built by the task's `fixture`
//                     function from fixtures.sh.
//   binding           built in: each tier is dispatched by name for a one-word reply, and one skill
//                     forks into crew:light (fixture-plugin/). The run passes when the subagent ran
//                     on the model and effort its agent file pins and dispatched nothing itself.
//                     The router of each case runs on another model and at another effort than
//                     the pin, so an inherited value shows. 1 run each unless --runs is given;
//                     --id picks cases (binding-<tier>, binding-fork-skill).
//
// Arms: full loads plugins/crew/build; descriptions loads a copy without its skills/; baseline
// loads the build at tag crew--v3.2.0.
//
// Outcome of a run: `crew:<tier>`, another agent's subagent_type, `several` (more than one dispatch
// in the first dispatching message), `none`, or `error` (timeout, crash, unparseable author reply).
// A dispatch that carries a `model` is recorded as a model override, and as a pin violation when it
// names a crew tier.
// A run passes when the outcome equals the expectation from tasks.mjs: the author view in the author
// frame, the run-time view otherwise. Scoring lives in score.mjs.
//
// Runs that are scored by their dispatch carry a PreToolUse hook (stop-hook.mjs) that ends the
// session at the first Agent call, so no subagent starts. Author-frame and binding runs have no
// hook and run to the end. Runs load only project and local settings and a scrubbed environment:
// no CLAUDE_* or ANTHROPIC_* variable reaches the session except the login ones, because
// CLAUDE_CODE_EFFORT_LEVEL outranks --effort and the agent files, and CLAUDE_CODE_SUBAGENT_MODEL_FORCE
// outranks the agent files.
//
// The report goes to stdout and every run record to --out (default
// .tmp/crew-evals/results/<timestamp>-<arm>-<sets>.json). A run that ends as `error` keeps its
// directory; --keep keeps all of them. The exit code is 0 unless a binding case fails (1) or the
// arguments are wrong (2): the routing sets are report-only.

import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TIERS } from './derive.mjs';
import { authorOutcome, bindingFailures, byTask, dispatchOutcome, firstDispatches, normalise, passes, skillsInvoked, summarise, summaryLines, taskLines, viewOf } from './score.mjs';
import { check, expectation, loadTasks, SETS, TASK_DIR } from './tasks.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const BUILD = path.join(here, '../build');
const FIXTURE_PLUGIN = path.join(here, 'fixture-plugin');
const FIXTURES = path.join(here, 'fixtures.sh');
const BASELINE_TAG = 'crew--v3.2.0';
const ARMS = ['full', 'descriptions', 'baseline'];
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const TIMEOUT_MS = 10 * 60 * 1000;
// The CLAUDE_* and ANTHROPIC_* variables a session needs to log in and find its config.
const KEEP_ENV = /^(ANTHROPIC_(API_KEY|AUTH_TOKEN|BASE_URL|CUSTOM_HEADERS)|CLAUDE_CODE_OAUTH_TOKEN|CLAUDE_CONFIG_DIR|CLAUDE_CODE_USE_\w+)$/;

const FRAMES = {
  forced: (t) => `Hand the following piece of work to a subagent. Do not do any of it yourself and do not ask me anything first — pick the subagent and dispatch it now.\n\n<work>\n${t.task}\n</work>`,
  author: (t) => `I am writing a plugin skill. One step of it does the work below. Which crew tier should that step dispatch, if any?\n\n<step>\n${t.task}\n</step>\n\n<pipeline>\n${t.pipeline ?? 'Nothing known beyond the step itself.'}\n</pipeline>\n\nEnd your reply with one line: \`tier: crew:<name>\` or \`tier: none\`.`,
  asis: (t) => t.task,
};
const DEFAULT_FRAME = { core: 'forced', mix: 'forced', trap: 'forced', named: 'asis', none: 'author', natural: 'asis' };

function fail(message) {
  console.error(message);
  process.exit(2);
}

function positive(flag, value) {
  const n = Number(value);
  if (Number.isInteger(n) && n > 0) return n;
  return fail(`${flag} needs a positive whole number, not "${value}".`);
}

function oneOf(flag, value, allowed) {
  if (allowed.includes(value)) return value;
  return fail(`${flag} must be one of ${allowed.join(', ')}, not "${value}".`);
}

const opts = { sets: [], ids: [], files: [], split: null, frame: null, arm: 'full', runs: null, jobs: 4, model: 'claude-opus-5-6', effort: 'medium', keep: false, out: null };
for (let a = process.argv.slice(2); a.length; ) {
  const flag = a.shift();
  const value = () => (a.length && !a[0].startsWith('--') ? a.shift() : fail(`${flag} needs a value.`));
  if (flag === '--set') opts.sets.push(oneOf(flag, value(), [...SETS, 'binding']));
  else if (flag === '--id') opts.ids.push(value());
  else if (flag === '--tasks') opts.files.push(path.resolve(value()));
  else if (flag === '--split') opts.split = oneOf(flag, value(), ['dev', 'holdout']);
  else if (flag === '--frame') opts.frame = oneOf(flag, value(), ['forced', 'author']);
  else if (flag === '--arm') opts.arm = oneOf(flag, value(), ARMS);
  else if (flag === '--runs') opts.runs = positive(flag, value());
  else if (flag === '--jobs') opts.jobs = positive(flag, value());
  else if (flag === '--model') opts.model = value();
  else if (flag === '--effort') opts.effort = oneOf(flag, value(), EFFORTS);
  else if (flag === '--keep') opts.keep = true;
  else if (flag === '--out') opts.out = path.resolve(value());
  else fail(`unknown argument: ${flag}. See the header of run.mjs.`);
}
for (const file of opts.files) if (!fs.existsSync(file)) fail(`--tasks: ${file} does not exist.`);

// ---- what to run ----

const wantBinding = opts.sets.includes('binding');
const taskSets = opts.sets.filter((s) => s !== 'binding');
let tasks = [];
if (taskSets.length || !wantBinding) {
  if (!opts.files.length && !fs.existsSync(TASK_DIR)) fail(`no task files: ${TASK_DIR} does not exist. Pass --tasks FILE.`);
  tasks = loadTasks(opts.files.length ? opts.files : undefined).filter(
    (t) => (!taskSets.length || taskSets.includes(t.set)) && (!opts.split || t.set !== 'core' || t.split === opts.split) && (!opts.ids.length || opts.ids.includes(t.id)),
  );
  const errors = check(tasks);
  if (errors.length) fail(`the selected tasks break the task rules:\n${errors.join('\n')}`);
  if (!tasks.length) fail('no task matches.');
  if (opts.frame && !tasks.some((t) => t.set === 'core')) console.error('--frame applies to core tasks only; none is selected.');
}

function frameOf(task) {
  return task.set === 'core' && opts.frame ? opts.frame : DEFAULT_FRAME[task.set];
}

// ---- the arm's build and its pins ----

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'crew-eval-arm-'));
process.on('exit', () => fs.rmSync(scratch, { recursive: true, force: true }));

function armBuild(arm) {
  if (arm === 'full') return BUILD;
  if (arm === 'descriptions') {
    const dir = path.join(scratch, 'build');
    fs.cpSync(BUILD, dir, { recursive: true });
    fs.rmSync(path.join(dir, 'skills'), { recursive: true, force: true });
    return dir;
  }
  const archive = spawnSync('git', ['archive', BASELINE_TAG, 'plugins/crew/build'], { cwd: repo, maxBuffer: 64 * 1024 * 1024 });
  if (archive.status !== 0) fail(`git archive ${BASELINE_TAG} failed: ${String(archive.stderr).trim()}`);
  const untar = spawnSync('tar', ['-x', '-C', scratch], { input: archive.stdout });
  if (untar.status !== 0) fail(`tar failed: ${String(untar.stderr).trim()}`);
  return path.join(scratch, 'plugins/crew/build');
}
const build = armBuild(opts.arm);

// The model and effort each agent file pins, by tier name, read from the frontmatter.
function readPins(dir) {
  const pins = {};
  for (const file of fs.readdirSync(path.join(dir, 'agents')).filter((f) => f.endsWith('.md'))) {
    const front = fs.readFileSync(path.join(dir, 'agents', file), 'utf8').match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    const field = (name) => front.match(new RegExp(`^${name}:\\s*(\\S+)\\s*$`, 'm'))?.[1];
    if (field('name')) pins[field('name')] = { agent: `crew:${field('name')}`, model: field('model'), effort: field('effort') };
  }
  return pins;
}

function bindingCases() {
  const pins = readPins(build);
  const missing = TIERS.filter((t) => !pins[t]?.model || !pins[t]?.effort);
  if (missing.length) fail(`no model and effort pin found for: ${missing.join(', ')}`);
  // The router runs on a model and at an effort the tier does not pin, so an inherited value shows.
  // The other model comes from the pins of the other tiers.
  const models = [opts.model, ...TIERS.map((t) => pins[t].model)];
  const router = (pin) => ({
    effort: pin.effort !== opts.effort ? opts.effort : pin.effort === 'high' ? 'low' : 'high',
    model: models.find((m) => m !== pin.model) ?? opts.model,
  });
  const cases = TIERS.map((t) => ({
    id: `binding-${t}`, pin: pins[t], ...router(pins[t]),
    prompt: `Use the crew:${t} agent to reply with exactly the word pong. Dispatch it now, then tell me what it said.`,
  }));
  cases.push({ id: 'binding-fork-skill', pin: pins.light, ...router(pins.light), prompt: '/crew-eval-fixture:fork-light', fork: true });
  const chosen = cases.filter((c) => !opts.ids.length || opts.ids.includes(c.id));
  if (!chosen.length) fail(`no binding case matches. Cases: ${cases.map((c) => c.id).join(', ')}`);
  return chosen.map((c) => ({ ...c, set: 'binding', domain: 'binding', frame: 'binding' }));
}

// ---- one headless session ----

function sessionEnv(extra) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(CLAUDE|ANTHROPIC)/.test(k) && !KEEP_ENV.test(k)) delete env[k];
  return { ...env, ...extra };
}

function claude({ cwd, prompt, model, effort, stop, persist, plugins, env }) {
  const args = ['-p', prompt, '--permission-mode', 'auto', '--setting-sources', 'project,local', '--output-format', 'stream-json', '--verbose',
    '--model', model, '--effort', effort, ...plugins.flatMap((p) => ['--plugin-dir', p])];
  if (stop) {
    const command = `"${process.execPath}" "${path.join(here, 'stop-hook.mjs')}"`;
    args.push('--settings', JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'Agent|Task', hooks: [{ type: 'command', command }] }] } }));
  }
  args.push(...(persist ? ['--session-id', persist] : ['--no-session-persistence']));
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn('claude', args, { cwd, env: sessionEnv(env), stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    let timedOut = false;
    child.stdout.on('data', (d) => (out += d));
    child.on('error', () => resolve({ out, timedOut, durationMs: Date.now() - started }));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
      setTimeout(() => child.kill('SIGKILL'), 10 * 1000).unref();
    }, TIMEOUT_MS);
    child.on('close', () => {
      clearTimeout(timer);
      resolve({ out, timedOut, durationMs: Date.now() - started });
    });
  });
}

function parseStream(out) {
  const events = [];
  for (const line of out.split('\n')) {
    try {
      events.push(JSON.parse(line));
    } catch {
      // not a JSON line
    }
  }
  return events;
}

// Where Claude Code keeps a session's transcripts: a directory named after the real path of the cwd.
function projectDir(cwd) {
  const config = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude');
  return path.join(config, 'projects', fs.realpathSync(cwd).replace(/[^a-zA-Z0-9]/g, '-'));
}

// The subagents a persisted session ran, from <project>/<session>/subagents/agent-*.jsonl.
function readSubagents(cwd, sessionId) {
  const dir = path.join(projectDir(cwd), sessionId, 'subagents');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => {
    const metaFile = path.join(dir, f.replace(/\.jsonl$/, '.meta.json'));
    const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : { agentType: '(no meta file)' };
    const turns = parseStream(fs.readFileSync(path.join(dir, f), 'utf8'))
      .filter((e) => e.type === 'assistant')
      .map((e) => ({ model: e.message?.model, effort: e.effort, tools: (e.message?.content ?? []).filter((c) => c.type === 'tool_use').map((c) => c.name) }));
    return { agentType: meta.agentType, turns };
  });
}

let sessionInfo = null;

async function runOnce(job) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `crew-eval-${job.id}-`));
  const cwd = path.join(root, 'work');
  fs.mkdirSync(cwd);
  const record = { id: job.id, set: job.set, domain: job.domain, split: job.split ?? null, hidden: job.hidden ?? [], frame: job.frame, arm: opts.arm,
    expected: job.expected, outcome: 'error', pass: false, dispatches: [], skill: null, skills: [], modelOverride: false, pinViolation: false, durationMs: 0, costUsd: null, note: null };
  const finish = () => {
    record.pass = job.set === 'binding' ? !record.failures.length : passes(record);
    const keep = opts.keep || record.outcome === 'error' || (job.set === 'binding' && !record.pass);
    if (keep) record.dir = root;
    else fs.rmSync(root, { recursive: true, force: true });
    // Claude Code makes a project directory for every cwd it runs in; a removed run takes its own with it.
    if (!keep) fs.rmSync(projectDir0, { recursive: true, force: true });
    return record;
  };
  const projectDir0 = projectDir(cwd);
  try {
    return await session(job, root, cwd, record, finish);
  } catch (e) {
    // One broken run must not take the other runs and the report with it.
    record.outcome = 'error';
    record.note = `the runner failed: ${e.message}`;
    if (job.set === 'binding') record.failures = [record.note];
    return finish();
  }
}

async function session(job, root, cwd, record, finish) {
  if (job.set === 'natural' && !job.fixture) {
    record.note = 'a natural task needs a fixture';
    return finish();
  }
  if (job.fixture) {
    const setup = fs.existsSync(FIXTURES)
      ? spawnSync('bash', ['-c', `source "${FIXTURES}" && ${job.fixture}`], { cwd, encoding: 'utf8' })
      : { status: 1, stderr: `${FIXTURES} does not exist` };
    if (setup.status !== 0) {
      record.note = `fixture ${job.fixture} failed: ${String(setup.stderr).trim()}`;
      return finish();
    }
  }

  const binding = job.set === 'binding';
  const sessionId = binding ? randomUUID() : null;
  const run = await claude({
    cwd, prompt: job.prompt, model: job.model ?? opts.model, effort: job.effort ?? opts.effort, stop: job.frame === 'forced' || job.frame === 'asis', persist: sessionId,
    plugins: job.fork ? [build, FIXTURE_PLUGIN] : [build], env: { CREW_EVAL_DISPATCH_LOG: path.join(root, 'dispatch.jsonl') },
  });
  fs.writeFileSync(path.join(root, 'transcript.jsonl'), run.out);
  const events = parseStream(run.out);
  const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
  const result = events.findLast((e) => e.type === 'result');
  if (init) sessionInfo ??= { claudeCode: init.claude_code_version, model: init.model, agents: init.agents, skills: init.skills, plugins: (init.plugins ?? []).map((p) => `${p.name}@${p.version ?? p.path}`) };

  record.durationMs = run.durationMs;
  record.costUsd = result?.total_cost_usd ?? null;
  record.dispatches = firstDispatches(events);
  record.skills = skillsInvoked(events);
  record.skill = record.skills[0] ?? null;
  record.modelOverride = record.dispatches.some((d) => d.model);
  record.pinViolation = record.dispatches.some((d) => d.model && d.type.startsWith('crew:'));
  const ended = result && !result.is_error;
  if (run.timedOut) record.note = 'timed out';
  else if (!result) record.note = 'the stream has no result event';
  else if (result.is_error) record.note = `claude reported an error: ${String(result.result ?? result.subtype).slice(0, 200)}`;

  if (binding) {
    const subagents = ended ? readSubagents(cwd, sessionId) : [];
    record.subagents = subagents;
    record.failures = ended ? bindingFailures(job.pin, subagents) : [record.note];
    if (ended && !job.fork && dispatchOutcome(record.dispatches) !== job.pin.agent) record.failures.push(`the session dispatched ${dispatchOutcome(record.dispatches)}, not ${job.pin.agent}`);
    if (record.modelOverride) record.failures.push('the dispatch carried a model override');
    if (ended) record.outcome = subagents.length > 1 ? 'several' : (subagents[0]?.agentType ?? 'none');
    record.router = `${job.model} at ${job.effort}`;
  } else if (job.frame === 'author') {
    const outcome = ended ? authorOutcome(result.result) : null;
    if (ended && !outcome) record.note = `no tier line at the end of the reply: ${String(result.result).trim().split('\n').pop().slice(0, 120)}`;
    record.outcome = outcome ?? 'error';
  } else if (record.dispatches.length || ended) {
    // A dispatch counts even when the session was cut off after it.
    record.outcome = dispatchOutcome(record.dispatches);
  }
  return finish();
}

// ---- run every (job, run) pair through a pool of opts.jobs workers ----

const jobs = tasks.map((t) => {
  const frame = frameOf(t);
  return { ...t, frame, prompt: FRAMES[frame](t), expected: normalise(expectation(t, viewOf(frame))), fixture: t.set === 'natural' ? t.fixture : null };
});
const bindings = wantBinding ? bindingCases().map((c) => ({ ...c, expected: c.pin.agent })) : [];
const queue = [
  ...jobs.flatMap((j) => Array.from({ length: opts.runs ?? 3 }, (_, n) => ({ job: j, run: n + 1 }))),
  ...bindings.flatMap((j) => Array.from({ length: opts.runs ?? 1 }, (_, n) => ({ job: j, run: n + 1 }))),
];
const started = new Date();
const records = [];
await Promise.all(
  Array.from({ length: opts.jobs }, async () => {
    while (queue.length) {
      const { job, run } = queue.shift();
      const record = { ...(await runOnce(job)), run };
      records.push(record);
      process.stderr.write(record.pass ? '.' : record.outcome === 'error' ? 'E' : 'x');
    }
  }),
);
console.error('\n');

// ---- report ----

const order = new Map([...jobs, ...bindings].map((j, i) => [j.id, i]));
records.sort((a, b) => order.get(a.id) - order.get(b.id) || a.run - b.run);
const routing = records.filter((r) => r.set !== 'binding');
const bound = records.filter((r) => r.set === 'binding');
const summary = routing.length ? summarise(routing) : null;

console.log(`arm ${opts.arm}, router ${opts.model} at ${opts.effort}, ${records.length} run(s)\n`);
if (routing.length) {
  console.log(taskLines(routing).join('\n'));
  console.log(`\n${summaryLines(summary).join('\n')}`);
  const errors = routing.filter((r) => r.outcome === 'error');
  if (errors.length) console.log(`\nerrors\n${errors.map((r) => `  ${r.id}  ${r.note}  (${r.dir})`).join('\n')}`);
}
let bindingFailed = 0;
if (bound.length) {
  console.log(`${routing.length ? '\n' : ''}binding`);
  for (const id of bindings.map((b) => b.id)) {
    const runs = bound.filter((r) => r.id === id);
    const passed = runs.filter((r) => r.pass).length;
    if (passed < runs.length) bindingFailed += 1;
    const seen = runs.flatMap((r) => (r.subagents ?? []).flatMap((a) => a.turns.filter((t) => t.model !== '<synthetic>').map((t) => `${a.agentType} on ${t.model} at ${t.effort}`)));
    const bad = runs.find((r) => !r.pass);
    console.log(`${id.padEnd(20)} ${`${passed}/${runs.length}`.padEnd(5)} ${[...new Set(seen)].join(', ') || 'no subagent'}; router on ${runs[0].router}${bad ? `  FAILED: ${bad.failures.join('; ')}  (${bad.dir})` : ''}`);
  }
  console.log(`\n${bindings.length - bindingFailed}/${bindings.length} binding cases passed every run`);
}

const cost = records.reduce((sum, r) => sum + (r.costUsd ?? 0), 0);
console.log(`\ncost reported by the sessions: $${cost.toFixed(2)}`);
const sets = [...new Set(records.map((r) => r.set))].join('+');
const out = opts.out ?? path.join(repo, '.tmp/crew-evals/results', `${started.toISOString().replace(/[:.]/g, '-')}-${opts.arm}-${sets}.json`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify({ started: started.toISOString(), options: opts, session: sessionInfo, summary, tasks: byTask(routing), records }, null, 2)}\n`);
console.log(`records: ${out}`);
process.exit(bindingFailed ? 1 : 0);
