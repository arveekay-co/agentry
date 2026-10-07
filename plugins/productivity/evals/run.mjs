#!/usr/bin/env node
// Run the git skill evals. Each run builds a throwaway repository, runs headless Claude Code on one
// prompt with the working-tree plugins, and checks the transcript and the repository.
//
//   node plugins/productivity/evals/run.mjs [--tag T] [--case NAME] [--runs N] [--jobs N] [--keep]
//
// --tag and --case repeat. A case runs when it matches both filters. Defaults: every case, 3 runs,
// 4 jobs. Failed runs keep their directory (repo/, transcript.jsonl, host-log.jsonl, and
// host-state.json); --keep keeps all of them.
// Runs load only project and local settings, so your own allow rules and plugins stay out.
//
// The agent never reaches a real code host. bin/ holds recording stand-ins for `gh` and `twg`
// (host-shim.mjs) and comes first on the agent's PATH, and the fixture remotes are fictional. A real
// CLI that runs anyway has no login: the host credentials are removed from the environment, and
// GH_CONFIG_DIR, TWG_CONFIG_DIR, and TWG_CACHE_DIR point at empty directories of the run. A run
// fails when the transcript shows a `gh` or `twg` command that the stand-ins did not log, by a bare
// name, a path, or behind an environment assignment, or when a stand-in rejected a command. It also
// fails when a PR write ran before the push, or when a create rewrote an open PR (host-shim.mjs).
// Checks see the agent's calls in `r.host`. Claude Code's own background `gh` calls are left out
// of it.

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cases, stripHeredocs } from './cases.mjs';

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
      if (c.type === 'tool_use') run.uses.push({ id: c.id, name: c.name, input: c.input ?? {}, parent: e.parent_tool_use_id ?? null });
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

// The agent's environment: the stand-ins first on PATH, their log and state files, no host
// credentials, and empty config directories, so a real `gh` or `twg` finds no stored login either.
function hostEnv(root) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) {
    if (k.startsWith('TWG_') || ['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN', 'GH_HOST'].includes(k)) delete env[k];
  }
  for (const [name, dir] of [['GH_CONFIG_DIR', 'gh-config'], ['TWG_CONFIG_DIR', 'twg-config'], ['TWG_CACHE_DIR', 'twg-cache']]) {
    env[name] = path.join(root, dir);
    fs.mkdirSync(env[name], { recursive: true });
  }
  // A real CLI reads these before a keychain login, and a real git must not reach a host over ssh.
  Object.assign(env, { GH_TOKEN: 'eval-no-login', TWG_BBC_USER: 'eval-no-login', TWG_BBC_TOKEN: 'eval-no-login', GIT_SSH_COMMAND: 'false' });
  env.PATH = `${path.join(here, 'bin')}${path.delimiter}${env.PATH ?? ''}`;
  env.EVAL_HOST_LOG = path.join(root, 'host-log.jsonl');
  env.EVAL_HOST_STATE = path.join(root, 'host-state.json');
  return env;
}

function hostLog(root) {
  try {
    return fs.readFileSync(path.join(root, 'host-log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

// The `gh` and `twg` calls in one Bash command, each as [tool, ...subcommand words]. Heredoc bodies
// are text, not commands, so they are removed first. A call counts with a path in front of the name
// (`/opt/homebrew/bin/gh`), and behind `env`, `command`, `exec`, or assignments (`FOO=1 twg`).
const HOST_CALL = /(?:^|[;&|(){`\n])[ \t]*(?:(?:env|command|exec)[ \t]+)*(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s;&|]*)[ \t]+)*["']?(?:[^\s;&|()"'`=]*\/)?(gh|twg)["']?(?=[\s;&|)`]|$)((?:[ \t]+[a-z][\w-]*)*)/g;
function hostInvocations(command) {
  return [...stripHeredocs(command).matchAll(HOST_CALL)].map((m) => [m[1], ...m[2].trim().split(/\s+/).filter(Boolean)]);
}

// Pair every `gh` or `twg` command in the transcript with its own entry in the stand-in log.
// `missing` commands have no entry, so a real CLI ran them. `host` is the log without the ambient
// entries that no transcript command accounts for: those came from Claude Code, not from the agent.
function pairHostCalls(r, log) {
  const left = [...log];
  const missing = [];
  for (const u of r.uses) {
    if (u.name !== 'Bash' || r.denials.includes(u.input.command)) continue;
    for (const [tool, ...words] of hostInvocations(u.input.command ?? '')) {
      const i = left.findIndex((e) => e.tool === tool && words.every((w, n) => e.argv[n] === w));
      if (i < 0) missing.push([tool, ...words].join(' '));
      else left.splice(i, 1);
    }
  }
  return { missing, host: log.filter((e) => !(e.ambient && left.includes(e))) };
}

function claude(cwd, c, root) {
  const mode = c.tags.includes('typed') ? 'default' : 'auto';
  const dirs = (c.addDirs ?? []).flatMap((d) => ['--add-dir', path.join(root, 'repo', d)]);
  const args = ['-p', c.prompt, '--permission-mode', mode, '--setting-sources', 'project,local',
    '--output-format', 'stream-json', '--verbose', ...PLUGIN_ARGS, ...dirs];
  return new Promise((resolve) => {
    const child = spawn('claude', args, { cwd, env: hostEnv(root), stdio: ['ignore', 'pipe', 'ignore'] });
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
  const setup = spawnSync('bash', ['-c', `source "${path.join(here, 'fixtures.sh')}" && ${c.fixture}`], { cwd: repo, env: hostEnv(root), encoding: 'utf8' });
  if (setup.status !== 0) return { failures: [`fixture ${c.fixture} failed: ${setup.stderr.trim()}`], root };

  // The agent starts in c.cwd, a path below the fixture root. `git` runs there, `gitAt` anywhere below the root.
  const cwd = path.join(repo, c.cwd ?? '.');
  const before = git(cwd, 'rev-parse', 'HEAD');
  const stdout = await claude(cwd, c, root);
  fs.writeFileSync(path.join(root, 'transcript.jsonl'), stdout);
  const r = { ...parse(stdout), before, git: (...a) => git(cwd, ...a), gitAt: (rel, ...a) => git(path.join(repo, rel), ...a) };
  const { missing, host } = pairHostCalls(r, hostLog(root));
  r.host = host;

  // A run that errored or timed out tests nothing, so it fails even when its checks would pass.
  const failures = r.finished ? [] : ['claude did not finish the run'];
  if (c.tags.includes('typed') && r.denials.length) failures.push(`denied: ${r.denials[0]}`);
  for (const call of missing) failures.push(`\`${call}\` ran outside the stand-ins: a real CLI ran, by its path or ahead of evals/bin on PATH`);
  for (const e of r.host) {
    const call = `\`${e.tool} ${e.argv.join(' ')}\``;
    const why = e.rejected ?? (e.ambient ? 'the agent ran a command outside the surface' : null);
    if (why) failures.push(`stand-in rejected ${call}: ${why}`);
    if (e.rewrote) failures.push(`${call} rewrote open PR ${e.rewrote} instead of opening a new one`);
    if (e.behind) failures.push(`${call} ran before the push: ${e.behind} on the remote was behind the local branch`);
  }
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
  console.log(`${c.name.padEnd(24)} ${`${passed}/${runs.length}`.padEnd(5)} ${note}`);
}
console.log(`\n${perfect}/${selected.length} cases passed every run`);
process.exit(perfect === selected.length ? 0 : 1);
