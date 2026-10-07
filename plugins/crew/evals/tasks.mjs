// Load and check the eval tasks. Each file under tasks/ is a JSON array of task objects.
//
//   node plugins/crew/evals/tasks.mjs [file.json ...]
//
// With no file it checks every file under tasks/ and prints the tier-by-domain table. It exits 1
// when a task breaks a rule.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HIDEABLE, SHAPE, TIERS, expected } from './derive.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const TASK_DIR = path.join(here, 'tasks');

export const DOMAINS = ['coding', 'terminal', 'research', 'browser', 'ui', 'product', 'writing', 'copywriting',
  'marketing', 'media-planning', 'spreadsheets', 'accounting', 'smb-ops'];
export const SETS = ['core', 'mix', 'trap', 'named', 'none', 'natural'];
export const EXEC = ['inline', 'fixture-needed', 'describe-only'];

// Sets where the task text may name a tier.
const MAY_NAME_TIER = ['trap', 'named'];
const TIER_WORD = new RegExp(`\\b(${TIERS.join('|')})\\b`, 'i');

export function loadTasks(files) {
  const list = files ?? fs.readdirSync(TASK_DIR).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(TASK_DIR, f));
  return list.flatMap((file) => JSON.parse(fs.readFileSync(file, 'utf8')).map((t) => ({ ...t, file: path.basename(file) })));
}

// What a run of this task should pick. `named` and `none` tasks carry it; `natural` tasks that
// should stay in the main session carry `expect: 'inline'`. Every other task derives it.
export function expectation(task, view) {
  return task.expect ?? expected(task, view);
}

export function check(tasks) {
  const errors = [];
  const seen = new Set();
  for (const t of tasks) {
    const err = (msg) => errors.push(`${t.file} ${t.id ?? '(no id)'}: ${msg}`);
    if (typeof t.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id)) err('id must be kebab-case');
    else if (seen.has(t.id)) err('duplicate id');
    seen.add(t.id);
    if (!SETS.includes(t.set)) err(`set must be one of ${SETS.join(', ')}`);
    if (!DOMAINS.includes(t.domain)) err(`domain must be one of ${DOMAINS.join(', ')}`);
    if (typeof t.task !== 'string' || t.task.length < 40) err('task must be a brief of at least 40 characters');
    if (typeof t.done !== 'string' || !t.done) err('done is missing');
    if (!EXEC.includes(t.exec)) err(`exec must be one of ${EXEC.join(', ')}`);
    if (t.pipeline !== null && typeof t.pipeline !== 'string') err('pipeline must be a string or null');
    if (t.set === 'core' && !['dev', 'holdout'].includes(t.split)) err('a core task needs split dev or holdout');

    const shape = t.shape ?? {};
    for (const [field, values] of Object.entries(SHAPE)) {
      if (!values.includes(shape[field])) err(`shape.${field} must be one of ${values.join(', ')}`);
    }
    const hidden = t.hidden ?? [];
    for (const fact of hidden) {
      if (!HIDEABLE.includes(fact)) err(`hidden may hold only ${HIDEABLE.join(', ')}`);
      else if (shape[fact] === 'unstated') err(`hidden fact ${fact} has no value to hide`);
    }
    if (hidden.length && !t.pipeline) err('a task with hidden facts needs pipeline text that states them');

    if (t.set === 'named' && !/^crew:(minimal|light|balanced|deep|exhaustive)$/.test(t.expect ?? '')) err('a named task needs expect crew:<tier>');
    if (t.set === 'none' && t.expect !== 'none') err('a none task needs expect none');
    if (t.set === 'natural' && !['inline', 'delegate'].includes(t.natural)) err('a natural task needs natural inline or delegate');
    if (t.set === 'natural' && t.natural === 'inline' && t.expect !== 'inline') err('an inline natural task needs expect inline');
    if (!['named', 'none', 'natural'].includes(t.set) && t.expect !== undefined) err('expect is derived for this set; remove it');

    if (!MAY_NAME_TIER.includes(t.set)) {
      for (const field of ['task', 'pipeline']) {
        if (typeof t[field] === 'string' && TIER_WORD.test(t[field])) err(`${field} uses a tier word (${t[field].match(TIER_WORD)[0]})`);
      }
    }
  }
  return errors;
}

// Count tasks by expected tier (author view) and domain. Tasks that carry their own expectation
// (`named`, `none`, inline `natural`) are left out.
export function table(tasks) {
  const rows = Object.fromEntries(DOMAINS.map((d) => [d, Object.fromEntries(TIERS.map((t) => [t, 0]))]));
  for (const t of tasks) {
    if (t.expect !== undefined) continue;
    const tier = expected(t, 'author');
    if (rows[t.domain]) rows[t.domain][tier] += 1;
  }
  return rows;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tasks = loadTasks(process.argv.length > 2 ? process.argv.slice(2).map((f) => path.resolve(f)) : undefined);
  const errors = check(tasks);
  const counts = table(tasks);
  console.log(`${'domain'.padEnd(16)}${TIERS.map((t) => t.padStart(11)).join('')}`);
  for (const d of DOMAINS) console.log(`${d.padEnd(16)}${TIERS.map((t) => String(counts[d][t]).padStart(11)).join('')}`);
  const runtime = Object.fromEntries(TIERS.map((t) => [t, 0]));
  for (const t of tasks) if (t.expect === undefined) runtime[expected(t, 'runtime')] += 1;
  console.log(`${'run-time view'.padEnd(16)}${TIERS.map((t) => String(runtime[t]).padStart(11)).join('')}`);
  const own = tasks.filter((t) => t.expect !== undefined).length;
  console.log(`${tasks.length} task(s), ${own} with their own expectation (not in the table), ${errors.length} error(s)`);
  for (const e of errors) console.log(e);
  process.exit(errors.length ? 1 : 0);
}
