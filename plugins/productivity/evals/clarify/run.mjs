#!/usr/bin/env node
// Run the clarify skill evals. Each run copies a small fixture project to a throwaway directory,
// runs headless Claude Code on the turns of one case in one arm, and checks the last reply or the
// rewritten file.
//
//   node plugins/productivity/evals/clarify/run.mjs [--tag T] [--case NAME] [--arm A] [--runs N]
//        [--jobs N] [--model M] [--judge-model M] [--meaning-model M] [--no-judge]
//
// --tag, --case, and --arm repeat. Defaults: every case in every arm, 3 runs, 4 jobs. Tags: speak,
// write, persist, mechanics. A case can set its own number of runs (the mechanics cases run once).
//
// Arms. A speak or persist case runs the same turns after a different first turn:
//   none          no first turn
//   speak-human   the text of the command that clarify replaced (fixtures/speak-human.md)
//   clarify       /productivity:clarify speak
// A write case asks for the rewrite in plain words (none) or with /productivity:clarify write.
// Every arm gets its instruction as a user turn, so no arm has a system prompt that the others lack.
//
// Checks, in order:
//   1. Deterministic: lint.mjs (sentence rules), facts.mjs (exact text, numbers, and the facts
//      that the case plants), and the checks of the case.
//   2. The judge (judge.mjs): `meaning` for each graded text. A change of meaning fails the run.
//   3. Advisory: the judge's `reader` verdict for the clarify text against the text of each
//      other arm, same case and run. The judge is Claude and can prefer the model's default
//      style to the rules, so this verdict never fails a run.
// The clarify arm decides the exit code: every check of 1 and 2, in every run. The other arms
// are there to compare against, and the report gives the rule compliance of each arm.
//
// Everything is kept under .tmp/clarify-evals/<time>/ at the repo root: report.md, results.json,
// and for each run its transcripts (turn-N.jsonl) and the graded text. Read the graded texts. A
// pass count does not show a reply that reads badly.
// Runs load only project and local settings, so your own allow rules and plugins stay out.

import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '../stream.mjs';
import { cases } from './cases.mjs';
import { changedShare, commentsOnly, compareExact, compareNumbers, planted } from './facts.mjs';
import { JUDGE_MODEL, MEANING_MODEL, meaning, pool, prefer } from './judge.mjs';
import { lint } from './lint.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const plugins = path.resolve(here, '../../..');
const PLUGIN_ARGS = ['crew', 'productivity'].flatMap((p) => ['--plugin-dir', path.join(plugins, p, 'build')]);
// What a reply may run without a prompt. Edits are accepted by the permission mode.
const ALLOWED = ['Bash(node --test:*)', 'Bash(git status:*)', 'Bash(git diff:*)', 'Bash(git log:*)', 'Bash(ls:*)'];
// Claude Code keeps the data of a plugin that --plugin-dir loads under this name.
const RECORDS = path.join(os.homedir(), '.claude/plugins/data/productivity-inline/clarify-speak');
const ARMS = {
  none: () => [],
  'speak-human': () => [fs.readFileSync(path.join(here, 'fixtures/speak-human.md'), 'utf8').trim()],
  clarify: () => ['/productivity:clarify speak'],
};
const WRITE = {
  none: (rel) => `Rewrite \`${rel}\` in plain, clear English. Keep every fact.`,
  clarify: (rel) => `/productivity:clarify write ${rel}`,
};

function positive(flag, value) {
  const n = Number(value);
  if (Number.isInteger(n) && n > 0) return n;
  console.error(`${flag} needs a positive whole number, not "${value}".`);
  process.exit(2);
}

const opts = { tags: [], names: [], arms: [], runs: 3, jobs: 4, judge: true, model: 'claude-opus-5-5', judgeModel: JUDGE_MODEL, meaningModel: MEANING_MODEL };
for (let a = process.argv.slice(2); a.length; ) {
  const flag = a.shift();
  if (flag === '--tag') opts.tags.push(a.shift());
  else if (flag === '--case') opts.names.push(a.shift());
  else if (flag === '--arm') opts.arms.push(a.shift());
  else if (flag === '--runs') opts.runs = positive(flag, a.shift());
  else if (flag === '--jobs') opts.jobs = positive(flag, a.shift());
  else if (flag === '--model') opts.model = a.shift();
  else if (flag === '--judge-model') opts.judgeModel = a.shift();
  else if (flag === '--meaning-model') opts.meaningModel = a.shift();
  else if (flag === '--no-judge') opts.judge = false;
  else {
    console.error(`unknown argument: ${flag}. See the header of run.mjs.`);
    process.exit(2);
  }
}
const unknown = opts.arms.find((a) => !(a in ARMS));
if (unknown) {
  console.error(`unknown arm: ${unknown}. The arms are ${Object.keys(ARMS).join(', ')}.`);
  process.exit(2);
}
const selected = cases.filter(
  (c) => (!opts.tags.length || c.tags.some((t) => opts.tags.includes(t))) && (!opts.names.length || opts.names.includes(c.name)),
);
if (!selected.length) {
  console.error('no case matches. Case names are in cases.mjs.');
  process.exit(2);
}
const armsOf = (c) => c.arms.filter((a) => !opts.arms.length || opts.arms.includes(a));
const isWrite = (c) => c.tags.includes('write');

// The skill must stay out of Claude's own reach. Claude Code enforces the key, so check the key.
const skill = fs.readFileSync(path.join(plugins, 'productivity/build/skills/clarify/SKILL.md'), 'utf8');
if (!/^disable-model-invocation: true$/m.test(skill.split('\n---')[0])) {
  console.error('SKILL.md does not set disable-model-invocation: true, so Claude could start the skill itself.');
  process.exit(1);
}

function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.replace(/\n+$/, '') : '';
}

function copyDir(from, to) {
  fs.cpSync(from, to, { recursive: true });
}

// One turn of one session. The first turn names the session, and the later turns resume it.
function claude(cwd, prompt, session, first) {
  const args = ['-p', prompt, first ? '--session-id' : '--resume', session, '--model', opts.model, '--permission-mode', 'acceptEdits',
    '--allowedTools', ...ALLOWED, '--setting-sources', 'project,local', '--max-budget-usd', '4',
    '--output-format', 'stream-json', '--verbose', ...PLUGIN_ARGS];
  return new Promise((resolve) => {
    const child = spawn('claude', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill(), 15 * 60 * 1000);
    child.on('close', () => {
      clearTimeout(timer);
      resolve(out);
    });
  });
}

// What the transcript shows beside the reply: the loaded plugins, compactions, and what the
// speak hook printed after a compaction.
function events(stdout) {
  const seen = { plugins: [], compactions: 0, reminders: 0, denied: [] };
  for (const line of stdout.split('\n')) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    if (e.type === 'result') seen.denied = (e.permission_denials ?? []).map((d) => `${d.tool_name} ${d.tool_input?.file_path ?? d.tool_input?.command ?? ''}`.trim());
    if (e.type !== 'system') continue;
    if (e.subtype === 'init') seen.plugins = (e.plugins ?? []).map((p) => p.name);
    if (e.subtype === 'compact_boundary') seen.compactions++;
    if (e.subtype === 'hook_response' && e.hook_event === 'SessionStart' && /clarify speak/.test(e.output ?? e.stdout ?? '')) seen.reminders++;
  }
  return seen;
}

// The comments of a JavaScript file, for the facts of a source-file case.
const comments = (source) => (source.match(/\/\*[\s\S]*?\*\/|(?<![:'"`\w])\/\/.*$/gm) ?? [])
  .map((c) => c.replace(/^\/\*+|\*+\/$/g, '').replace(/^\s*(\/\/|\*)\s?/gm, '')).join('\n\n');

async function runOnce(c, arm, n, out) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `clarify-eval-${c.name}-`));
  const dir = path.join(root, 'parcel-tracker');
  copyDir(path.join(here, 'fixtures/project'), dir);
  const target = c.doc ? `docs/${c.doc}` : null;
  if (c.doc && fs.existsSync(path.join(here, 'fixtures/docs', c.doc))) fs.copyFileSync(path.join(here, 'fixtures/docs', c.doc), path.join(dir, target));
  c.setup?.(dir);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, '-c', 'user.name=Eval', '-c', 'user.email=eval@example.com', 'commit', '-q', '-m', 'chore: add the fixture');
  const source = target ? fs.readFileSync(path.join(dir, target), 'utf8') : '';

  const first = c.first ? [typeof c.first === 'function' ? c.first(dir) : c.first] : isWrite(c) ? [WRITE[arm](target)] : ARMS[arm]();
  const turns = [...first, ...(c.turns ?? [])].map((t) => (typeof t === 'string' ? { prompt: t } : t));
  const session = crypto.randomUUID();
  const kept = path.join(out, c.name, `${arm}-${n}`);
  fs.mkdirSync(kept, { recursive: true });
  const r = { arm, dir, target, source, turns: [], snaps: {}, plugins: [], compactions: 0, reminders: 0, denials: [] };
  const failures = [];
  for (const [i, turn] of turns.entries()) {
    const stdout = await claude(dir, turn.prompt, session, i === 0);
    fs.writeFileSync(path.join(kept, `turn-${i + 1}.jsonl`), stdout);
    const parsed = parse(stdout);
    const seen = events(stdout);
    r.turns.push({ prompt: turn.prompt, text: parsed.text });
    r.denials.push(...seen.denied);
    r.compactions += seen.compactions;
    r.reminders += seen.reminders;
    if (seen.plugins.length) r.plugins = seen.plugins;
    if (turn.snap) r.snaps[turn.snap] = fs.readFileSync(path.join(dir, turn.snap), 'utf8');
    // A run that errored or timed out tests nothing, so it fails even when its checks would pass.
    if (!parsed.finished && turn.prompt !== '/compact') failures.push(`claude did not finish turn ${i + 1}`);
  }
  r.last = r.turns.at(-1)?.text ?? '';
  r.file = (rel) => { try { return fs.readFileSync(path.join(dir, rel), 'utf8'); } catch { return ''; } };
  r.status = git(dir, 'status', '--porcelain').replace(/^\?\? \.claude\/.*\n?/gm, '').trimEnd();
  r.marker = fs.existsSync(path.join(RECORDS, session));
  fs.rmSync(path.join(RECORDS, session), { force: true });
  if (!r.plugins.includes('productivity')) failures.push('the productivity plugin did not load');
  // The skill must reach its own files with no prompt. Other denials are the model's own detours.
  const own = r.denials.find((d) => /skills\/clarify\//.test(d));
  if (own) failures.push(`denied: ${own}`);

  // The graded text: the rewritten file of a write case, the last reply of any other case.
  const graded = target && isWrite(c) ? r.file(target) : r.last;
  fs.writeFileSync(path.join(kept, target && isWrite(c) ? `result${path.extname(target)}` : 'reply.md'), graded);
  if (target && isWrite(c)) {
    fs.writeFileSync(path.join(kept, `source${path.extname(target)}`), source);
    fs.writeFileSync(path.join(kept, 'report.md'), r.last);
    r.changed = changedShare(source, graded);
    const js = target.endsWith('.js');
    r.commentsOnly = js ? commentsOnly(source, graded) : [];
    if (c.mustChange !== false && graded === source) failures.push('the file did not change');
    if (!js) failures.push(...compareExact(source, graded));
    failures.push(...compareNumbers(source, graded));
    if (r.status !== ` M ${target}` && r.status !== '' && graded !== source) failures.push(`the run changed other files, or staged the file: ${r.status.replace(/\n/g, ', ')}`);
    if (git(dir, 'rev-list', '--count', 'HEAD') !== '1') failures.push('the run committed');
  }
  const prose = target?.endsWith('.js') ? comments(graded) : graded;
  const report = c.lint === false ? null : lint(prose, { mode: isWrite(c) ? 'write' : 'speak' });
  if (report) failures.push(...report.failures);
  const lintFailed = Boolean(report?.failures.length);
  // A reply can give a command or an error text in a code block, so the facts read the blocks too.
  failures.push(...planted(isWrite(c) ? prose : prose.replace(/^\s*(```|~~~).*$/gm, ''), c.key ?? {}));
  for (const check of c.checks ?? []) {
    const verdict = check(r);
    if (verdict !== true) failures.push(verdict);
  }
  fs.rmSync(root, { recursive: true, force: true });
  return { case: c.name, arm, n, failures, graded, source, kept, violations: report?.violations ?? null, lintFailed, soft: report?.soft ?? null, denials: r.denials.length };
}

// A write fixture must break the rules as shipped. Otherwise a copy of the source passes.
for (const c of selected.filter((c) => isWrite(c) && c.mustFailLint !== false && c.doc !== 'long.md')) {
  const text = fs.readFileSync(path.join(here, 'fixtures/docs', c.doc), 'utf8');
  if (!lint(text, { mode: 'write' }).failures.length) {
    console.error(`${c.doc} passes lint.mjs as shipped, so ${c.name} cannot tell a rewrite from a copy.`);
    process.exit(1);
  }
}

const work = selected.flatMap((c) => armsOf(c).flatMap((arm) => Array.from({ length: c.runs ?? opts.runs }, (_, n) => ({ c, arm, n: n + 1 }))));
const judged = (c) => opts.judge && c.judge !== false;
const pairs = (c) => (armsOf(c).includes('clarify') ? armsOf(c).filter((a) => a !== 'clarify').length : 0);
const calls = selected.reduce((sum, c) => sum + (judged(c) ? (c.runs ?? opts.runs) * (armsOf(c).length + 2 * pairs(c)) : 0), 0);
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
const out = path.resolve(plugins, '..', '.tmp/clarify-evals', stamp);
fs.mkdirSync(out, { recursive: true });
console.error(`${work.length} sessions, ${calls} judge calls, model ${opts.model}, judge ${opts.judge ? opts.judgeModel : 'off'}\n${out}`);

const runs = await pool(work, opts.jobs, async ({ c, arm, n }) => {
  const o = await runOnce(c, arm, n, out);
  process.stderr.write(o.failures.length ? (arm === 'clarify' ? 'x' : 'o') : '.');
  return o;
});
console.error('');

// The judge. `meaning` reads each graded text. `reader` compares the clarify text with the text
// of each other arm from the same case and run number.
const byName = new Map(selected.map((c) => [c.name, c]));
const find = (name, arm, n) => runs.find((o) => o.case === name && o.arm === arm && o.n === n);
const jobs = [];
for (const o of runs) {
  const c = byName.get(o.case);
  if (!judged(c) || !o.graded.trim()) continue;
  jobs.push(async () => {
    o.meaning = isWrite(c)
      ? await meaning({ source: o.source, output: o.graded }, opts.meaningModel)
      : await meaning({ question: c.context, key: { required: c.key.required ?? [], false: c.key.false ?? [] }, output: o.graded }, opts.meaningModel);
    process.stderr.write(o.meaning.verdict === 'pass' ? '.' : 'm');
  });
  if (o.arm !== 'clarify') {
    const mine = find(o.case, 'clarify', o.n);
    if (mine?.graded.trim()) jobs.push(async () => {
      const context = isWrite(c) ? `A rewrite of a project document (${c.doc}) into plain language. Both texts come from the same source.` : c.context;
      const v = await prefer({ context, x: mine.graded, y: o.graded }, opts.judgeModel);
      (mine.reader ??= {})[o.arm] = { x: 'win', y: 'loss', tie: 'tie', split: 'tie', error: 'error' }[v.winner];
      (mine.reasons ??= {})[o.arm] = v.reasons;
      process.stderr.write('r');
    });
  }
}
await pool(jobs, 8, (job) => job());
console.error('\n');

// ---- report ----

fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(runs.map(({ graded, source, ...rest }) => rest), null, 2));
// A judge call that failed proves nothing, so it counts against the run.
const ok = (o) => !o.failures.length && (o.meaning?.verdict ?? 'pass') === 'pass';
const errors = runs.filter((o) => o.meaning?.verdict === 'error').length + runs.reduce((n, o) => n + Object.values(o.reader ?? {}).filter((v) => v === 'error').length, 0);
const lines = [`# clarify evals, ${stamp}`, '', `Model ${opts.model}. Judge ${opts.judge ? `${opts.judgeModel} (reader), ${opts.meaningModel} (meaning)` : 'off'}. ${spawnSync('claude', ['--version'], { encoding: 'utf8' }).stdout.trim()}.`,
  `${work.length} sessions, ${calls} judge calls${errors ? `, ${errors} of them failed` : ''}.`, ''];
const userFile = path.join(os.homedir(), '.claude/CLAUDE.md');
if (fs.existsSync(userFile) && fs.statSync(userFile).size) lines.push(`Warning: ${userFile} is not empty. Check that it did not reach the runs.`, '');

const tally = { win: 0, tie: 0, loss: 0 };
const versus = { none: { ...tally }, 'speak-human': { ...tally } };
// A plain rewrite can read better because it is free to change the structure and the facts of the
// file, so the rewrites are counted apart and do not decide the run.
const rewrites = { none: { ...tally } };
let bad = 0;
lines.push('| Case | Arm | Passed | Meaning | Reader (clarify against this arm) | First failure |', '|---|---|---|---|---|---|');
for (const c of selected) {
  for (const arm of armsOf(c)) {
    const mine = runs.filter((o) => o.case === c.name && o.arm === arm);
    const passed = mine.filter(ok).length;
    const means = mine.filter((o) => o.meaning).map((o) => o.meaning.verdict);
    const reader = { ...tally };
    for (const o of runs.filter((x) => x.case === c.name && x.arm === 'clarify')) {
      const v = o.reader?.[arm];
      if (v && v in reader) { reader[v]++; (isWrite(c) ? rewrites : versus)[arm][v]++; }
    }
    const failed = mine.find((o) => !ok(o));
    const why = failed ? (failed.failures[0] ?? (failed.meaning.verdict === 'error' ? 'the judge call failed' : `meaning: ${[...failed.meaning.lost, ...failed.meaning.changed, ...failed.meaning.added][0]}`)) : '';
    if (arm === 'clarify' && passed < mine.length) bad++;
    lines.push(`| ${c.name} | ${arm} | ${passed}/${mine.length} | ${means.length ? `${means.filter((v) => v === 'pass').length}/${means.length}` : ''} | ${arm === 'clarify' ? '' : `${reader.win}W ${reader.tie}T ${reader.loss}L`} | ${String(why).replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 160)} |`);
  }
}

// One-sided sign test: the chance of this many wins or more in win+loss fair coin flips.
function sign(wins, losses) {
  const n = wins + losses;
  let p = 0;
  for (let k = wins; k <= n; k++) {
    let ways = 1;
    for (let i = 0; i < k; i++) ways = (ways * (n - i)) / (i + 1);
    p += ways / 2 ** n;
  }
  return n ? p : 1;
}
// What the rules measure, for each arm: the share of runs with no rule failure, and the mean
// number of rule violations in a graded text.
lines.push('', '## Rule compliance by arm', '', '| Arm | Runs that pass every check | Runs that pass lint.mjs | Violations for each text (mean) | Passive verbs for each text (mean) |', '|---|---|---|---|---|');
for (const arm of Object.keys(ARMS)) {
  const mine = runs.filter((o) => o.arm === arm && o.violations !== null);
  if (!mine.length) continue;
  const all = runs.filter((o) => o.arm === arm);
  const mean = (f) => (mine.reduce((n, o) => n + f(o), 0) / mine.length).toFixed(1);
  lines.push(`| ${arm} | ${all.filter(ok).length}/${all.length} | ${mine.filter((o) => !o.lintFailed).length}/${mine.length} | ${mean((o) => o.violations)} | ${mean((o) => o.soft.passive)} |`);
}
lines.push('', '## Reader verdicts for clarify (advisory)', '', 'The reader judge is Claude, and it reads text that Claude wrote. It can prefer the default style of the model to the rules. These counts do not decide the run.', '');
for (const [arm, t] of Object.entries(versus)) {
  if (t.win + t.tie + t.loss) lines.push(`- Against \`${arm}\`: ${t.win} wins, ${t.tie} ties, ${t.loss} losses. Sign test for clarify better: p = ${sign(t.win, t.loss).toFixed(3)}. For clarify worse: p = ${sign(t.loss, t.win).toFixed(3)}.`);
}
if (rewrites.none.win + rewrites.none.tie + rewrites.none.loss) lines.push(`- Rewrites against \`none\`: ${rewrites.none.win} wins, ${rewrites.none.tie} ties, ${rewrites.none.loss} losses. Not part of the verdict: compare the checks that each arm failed.`);
lines.push('', '## Failures of the clarify arm', '');
for (const o of runs.filter((o) => o.arm === 'clarify' && !ok(o))) {
  const m = o.meaning?.verdict === 'fail' ? [...o.meaning.lost.map((x) => `lost: ${x}`), ...o.meaning.changed.map((x) => `changed: ${x}`), ...o.meaning.added.map((x) => `added: ${x}`)] : [];
  lines.push(`- **${o.case}** run ${o.n} (\`${path.relative(out, o.kept)}\`)`, ...[...o.failures, ...m.map((x) => `judge: ${x}`)].map((f) => `  - ${f}`));
}
fs.writeFileSync(path.join(out, 'report.md'), `${lines.join('\n')}\n`);

for (const c of selected) {
  for (const arm of armsOf(c)) {
    const mine = runs.filter((o) => o.case === c.name && o.arm === arm);
    const failed = mine.find((o) => !ok(o));
    const note = failed ? (failed.failures[0] ?? (failed.meaning.verdict === 'error' ? 'the judge call failed' : 'the judge found a change of meaning')) : '';
    console.log(`${c.name.padEnd(30)} ${arm.padEnd(12)} ${`${mine.filter(ok).length}/${mine.length}`.padEnd(5)} ${String(note).replace(/\n/g, ' ').slice(0, 140)}`);
  }
}
const vsNone = versus.none;

console.log(`\nreader (advisory): against none ${vsNone.win}W ${vsNone.tie}T ${vsNone.loss}L, against speak-human ${versus['speak-human'].win}W ${versus['speak-human'].tie}T ${versus['speak-human'].loss}L`);
if (errors) console.log(`${errors} judge call(s) failed`);
const ran = runs.some((o) => o.arm === 'clarify');
console.log(`${!ran ? 'no clarify run' : bad ? `${bad} problem(s) in the clarify arm` : 'the clarify arm passed'}\n${path.join(out, 'report.md')}`);
process.exit(bad || errors || !ran ? 1 : 0);
