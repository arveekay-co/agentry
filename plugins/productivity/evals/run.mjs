#!/usr/bin/env node
// Run the git skill evals. Each run builds a throwaway repository, runs headless Claude Code on one
// prompt with the working-tree plugins, and checks the transcript and the repository.
//
//   node plugins/productivity/evals/run.mjs [--tag T] [--case NAME] [--runs N] [--jobs N] [--keep]
//
// --tag and --case repeat. A case runs when it matches both filters. Defaults: every case, 3 runs,
// 4 jobs. Failed runs keep their directory (repo/ and transcript.jsonl); --keep keeps all of them.
// Runs load only project and local settings, so your own allow rules and plugins stay out.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases } from './cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const plugins = path.resolve(here, '../..');
const PLUGIN_ARGS = ['crew', 'productivity'].flatMap((p) => ['--plugin-dir', path.join(plugins, p, 'build')]);

function positive(flag, value) {
  const n = Number(value);
  if (Number.isInteger(n) && n > 0) return n;
  console.error(`${flag} needs a positive whole number, not "${value}".`);
  process.exit(2);
}

const opts = { tags: [], names: [], runs: 3, jobs: 4, keep: false };
for (let a = process.argv.slice(2); a.length; ) {
  const flag = a.shift();
  if (flag === '--tag') opts.tags.push(a.shift());
  else if (flag === '--case') opts.names.push(a.shift());
  else if (flag === '--runs') opts.runs = positive(flag, a.shift());
  else if (flag === '--jobs') opts.jobs = positive(flag, a.shift());
  else if (flag === '--keep') opts.keep = true;
  else {
    console.error(`unknown argument: ${flag}. See the header of run.mjs.`);
    process.exit(2);
  }
}
const selected = cases.filter(
  (c) => (!opts.tags.length || c.tags.some((t) => opts.tags.includes(t))) && (!opts.names.length || opts.names.includes(c.name)),
);
if (!selected.length) {
  console.error('no case matches. Case names are in cases.mjs.');
  process.exit(2);
}

function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : '';
}

// Parse Claude Code's stream-json output into tool calls, tool results, the final text, and denials.
function parse(stdout) {
  const run = { uses: [], results: new Map(), text: '', denials: [], finished: false };
  for (const line of stdout.split('\n')) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      continue;
    }
    const content = Array.isArray(e.message?.content) ? e.message.content : [];
    for (const c of content) {
      if (c.type === 'tool_use') run.uses.push({ name: c.name, input: c.input ?? {}, parent: e.parent_tool_use_id ?? null });
      if (c.type === 'tool_result') {
        const text = typeof c.content === 'string' ? c.content : (c.content ?? []).map((x) => x.text ?? '').join('\n');
        run.results.set(c.tool_use_id, text);
      }
    }
    if (e.type === 'result') {
      run.finished = !e.is_error;
      run.text = e.result ?? '';
      run.denials = (e.permission_denials ?? []).map((d) => d.tool_input?.command ?? d.tool_name);
    }
  }
  return run;
}

function claude(cwd, c) {
  const mode = c.tags.includes('typed') ? 'default' : 'auto';
  const args = ['-p', c.prompt, '--permission-mode', mode, '--setting-sources', 'project,local',
    '--output-format', 'stream-json', '--verbose', ...PLUGIN_ARGS];
  return new Promise((resolve) => {
    const child = spawn('claude', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill(), 10 * 60 * 1000);
    child.on('close', () => {
      clearTimeout(timer);
      resolve(out);
    });
  });
}

async function runOnce(c) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), `git-eval-${c.name}-`));
  const repo = path.join(root, 'repo');
  fs.mkdirSync(repo);
  const setup = spawnSync('bash', ['-c', `source "${path.join(here, 'fixtures.sh')}" && ${c.fixture}`], { cwd: repo, encoding: 'utf8' });
  if (setup.status !== 0) return { failures: [`fixture ${c.fixture} failed: ${setup.stderr.trim()}`], root };

  const before = git(repo, 'rev-parse', 'HEAD');
  const stdout = await claude(repo, c);
  fs.writeFileSync(path.join(root, 'transcript.jsonl'), stdout);
  const r = { ...parse(stdout), before, git: (...a) => git(repo, ...a) };

  // A run that errored or timed out tests nothing, so it fails even when its checks would pass.
  const failures = r.finished ? [] : ['claude did not finish the run'];
  if (c.tags.includes('typed') && r.denials.length) failures.push(`denied: ${r.denials[0]}`);
  for (const check of c.checks) {
    const verdict = check(r);
    if (verdict !== true) failures.push(verdict);
  }
  if (!failures.length && !opts.keep) fs.rmSync(root, { recursive: true, force: true });
  return { failures, root };
}

// Run every (case, run) pair through a pool of opts.jobs workers.
const queue = selected.flatMap((c) => Array.from({ length: opts.runs }, () => c));
const outcomes = new Map(selected.map((c) => [c.name, []]));
await Promise.all(
  Array.from({ length: opts.jobs }, async () => {
    while (queue.length) {
      const c = queue.shift();
      const o = await runOnce(c);
      outcomes.get(c.name).push(o);
      process.stderr.write(o.failures.length ? 'x' : '.');
    }
  }),
);

console.error('\n');
let perfect = 0;
for (const c of selected) {
  const runs = outcomes.get(c.name);
  const passed = runs.filter((o) => !o.failures.length).length;
  if (passed === runs.length) perfect++;
  const failed = runs.find((o) => o.failures.length);
  const note = failed ? `${failed.failures.join('; ')}  (${failed.root})` : '';
  console.log(`${c.name.padEnd(20)} ${`${passed}/${runs.length}`.padEnd(5)} ${note}`);
}
console.log(`\n${perfect}/${selected.length} cases passed every run`);
process.exit(perfect === selected.length ? 0 : 1);
