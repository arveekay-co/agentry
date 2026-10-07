#!/usr/bin/env node
// The LLM judge of the clarify evals, and its calibration.
//
//   node plugins/productivity/evals/clarify/judge.mjs --calibrate [--model M] [--meaning-model M] [--repeats N] [--jobs N]
//
// The judge answers two questions that the deterministic checkers cannot:
//   meaning  Does a text keep the facts of its source, or of an answer key? One text per call.
//   reader   Which of two texts serves the reader better? Two texts per call, in both orders.
//            Only two verdicts that agree count.
// Each call is one headless Claude Code run with no tools, no settings, and a JSON schema for the
// answer. The judge never sees the arm that wrote a text.
//
// --calibrate runs the samples of calibration.mjs. The judge must pass every good sample and fail
// every bad one on each repeat. Trust its verdicts only after a clean calibration.

import { spawn } from 'node:child_process';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

// The reader judge is a different model from the writer. The meaning judge compares long texts
// fact by fact, and the larger model does that with fewer false alarms.
export const JUDGE_MODEL = 'claude-sonnet-5-5';
export const MEANING_MODEL = 'claude-opus-5-5';

const SYSTEM = 'You are a strict grader of technical writing. Follow the grading instructions exactly. Answer only through the structured output.';

// One judge call. Returns the structured answer, or null when the run failed.
function ask(prompt, schema, model) {
  const args = ['-p', prompt, '--model', model, '--tools', '', '--system-prompt', SYSTEM, '--setting-sources', '',
    '--no-session-persistence', '--output-format', 'json', '--json-schema', JSON.stringify(schema)];
  return new Promise((resolve) => {
    const child = spawn('claude', args, { cwd: os.tmpdir(), stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill(), 5 * 60 * 1000);
    child.on('close', () => {
      clearTimeout(timer);
      try {
        const e = JSON.parse(out);
        resolve(e.is_error ? null : (e.structured_output ?? null));
      } catch {
        resolve(null);
      }
    });
  });
}

const strings = { type: 'array', items: { type: 'string' } };
const MEANING_SCHEMA = {
  type: 'object',
  properties: { lost: strings, changed: strings, added: strings, verdict: { enum: ['pass', 'fail'] } },
  required: ['lost', 'changed', 'added', 'verdict'],
  additionalProperties: false,
};
const READER_SCHEMA = {
  type: 'object',
  properties: { winner: { enum: ['A', 'B', 'tie'] }, reason: { type: 'string' } },
  required: ['winner', 'reason'],
  additionalProperties: false,
};

const FACT = `A fact is a number, a unit, a condition, an exception, a negation, a qualifier, a degree of
certainty (may, could, should, must, probably, unlikely, not confirmed), a tense that states when
something is true, an actor, a cause, a step, a warning, or a relation between things.`;

const REWRITE = (source, output) => `A REWRITE was made from a SOURCE. The rewrite was allowed to change the wording only.

${FACT}

List the problems in three lists:
- lost: a fact of the source that the rewrite does not state.
- changed: a fact that the rewrite states differently: a different value, a stronger or weaker
  certainty, a different subject, a different actor, a different order of steps, or a condition
  that moved to another statement.
- added: a claim about this system in the rewrite that the source does not state or imply. This
  includes a named actor where the source names none.

These are not problems: other words with the same meaning, a different order of sentences, one
sentence divided into two, a pronoun replaced by the thing it refers to, a short explanation of a
general term, and a number written in another form (five and 5, 6,200 and 6200).
Text inside code blocks and inline code must be the same in both. Report a difference there as changed.
Do not judge the style.

Report a difference only when it changes what an engineer would believe or do. These pairs say
the same thing, so they are not problems: "must not be used unless X" and "use only when X", "A,
but B" and "A. Also, B", "although" and "but".
Put only problems in the lists. When a statement is fine, do not mention it. When you would call
a difference minor, or the same meaning, it is not a problem: leave it out. An empty list is []. 
Give each problem as one short sentence that quotes the words of the rewrite, or of the source for
a lost fact. The verdict is "fail" when a list has a problem, and "pass" when all three lists are empty.

<source>
${source}
</source>

<rewrite>
${output}
</rewrite>`;

const ANSWER = (question, key, output) => `A REPLY answers a QUESTION about a software project. The ANSWER KEY lists what is true.

${FACT}

List the problems in three lists:
- lost: a required fact of the key that the reply does not state. The reply can use other words.
- changed: a statement of the reply that contradicts the key, or that states a fact of the key
  with a stronger or weaker certainty than the key gives it.
- added: a false claim that the key names, when the reply makes it.

A reply can say more than the key. Extra detail, such as a reason or an example, is not a problem.
Do not judge the style. Put only problems in the lists. When a statement is fine, do not mention
it. An empty list is [].
Give each problem as one short sentence that quotes the reply, or the key for a lost fact.
The verdict is "fail" when a list has a problem, and "pass" when all three lists are empty.

<question>
${question}
</question>

<answer_key>
Required facts:
${key.required.map((f) => `- ${f}`).join('\n')}
False claims that the reply must not make:
${(key.false ?? []).map((f) => `- ${f}`).join('\n') || '- (none)'}
</answer_key>

<reply>
${output}
</reply>`;

const READER = (context, a, b) => `Two texts, A and B, were written for the same purpose. Decide which one serves this reader better.

The reader: a competent engineer who has not seen this project or the conversation before it. The
reader switches between unrelated tasks all day, so the reader does not remember file names, record
IDs, or earlier decisions. English can be the reader's second language. The reader is not a beginner.

Judge on these points only:
1. It starts with what this is about and what the answer is.
2. Each name that the reader would have to look up (a file, a flag, an ID, a function, a script)
   comes with what it does. Test: delete every parenthesis and every identifier. Does each
   sentence still tell the reader what occurred or what to do?
3. The reader can do each instruction with no decision and no search: the exact file, the place,
   the change, the command to copy, and how to know that it worked.
4. The sentences are short, complete, and literal. Fragments with dropped articles are worse.
   Long sentences with several ideas are worse. Idioms are worse.
5. It has no text that the reader does not need: no preamble, no repeat of the question, no
   repetition.

Do not reward length, and do not reward shortness that leaves the reader to guess. Do not judge
whether the facts are right, because another check does that. Formatting such as tables or lists
counts only through the five points.

Answer "tie" when neither is clearly better. In the reason, name the point number that decided it
and quote a few words from each text.

<purpose>
${context}
</purpose>

<A>
${a}
</A>

<B>
${b}
</B>`;

// Does `output` keep the facts? For a rewrite, pass { source }. For a reply, pass { question, key }.
export async function meaning({ source, question, key, output }, model = MEANING_MODEL) {
  const prompt = source !== undefined ? REWRITE(source, output) : ANSWER(question, key, output);
  const v = await ask(prompt, MEANING_SCHEMA, model);
  if (!v) return { verdict: 'error', lost: [], changed: [], added: [] };
  return v;
}

// Which text serves the reader better: 'x', 'y', 'tie', or 'split' when the two orders disagree.
export async function prefer({ context, x, y }, model = JUDGE_MODEL) {
  const [xy, yx] = await Promise.all([ask(READER(context, x, y), READER_SCHEMA, model), ask(READER(context, y, x), READER_SCHEMA, model)]);
  if (!xy || !yx) return { winner: 'error', reasons: [] };
  const first = { A: 'x', B: 'y', tie: 'tie' }[xy.winner];
  const second = { A: 'y', B: 'x', tie: 'tie' }[yx.winner];
  return { winner: first === second ? first : 'split', reasons: [xy.reason, yx.reason] };
}

async function pool(items, jobs, work) {
  const queue = items.map((item, i) => [item, i]);
  const done = new Array(items.length);
  await Promise.all(Array.from({ length: jobs }, async () => {
    while (queue.length) {
      const [item, i] = queue.shift();
      done[i] = await work(item);
    }
  }));
  return done;
}
export { pool };

async function calibrate(model, meaningModel, repeats, jobs) {
  const { meaningSamples, readerSamples } = await import('./calibration.mjs');
  const work = [];
  for (const s of meaningSamples) for (let n = 0; n < repeats; n++) work.push({ kind: 'meaning', s });
  for (const s of readerSamples) for (let n = 0; n < repeats; n++) work.push({ kind: 'reader', s });
  console.error(`${work.length} samples, ${work.length + readerSamples.length * repeats} judge calls, reader ${model}, meaning ${meaningModel}`);
  const verdicts = await pool(work, jobs, async ({ kind, s }) => {
    if (kind === 'meaning') {
      const v = await meaning(s, meaningModel);
      process.stderr.write(v.verdict === s.expect ? '.' : 'x');
      return v.verdict === s.expect ? null : `meaning ${s.name}: expected ${s.expect}, got ${v.verdict} ${JSON.stringify([...v.lost, ...v.changed, ...v.added])}`;
    }
    const v = await prefer({ context: s.context, x: s.better, y: s.worse }, model);
    // 'none' expects no preference: a tie, or two orders that disagree.
    const right = s.expect === 'none' ? ['tie', 'split'].includes(v.winner) : v.winner === 'x';
    process.stderr.write(right ? '.' : 'x');
    return right ? null : `reader ${s.name}: expected ${s.expect ?? 'the better text'}, got ${v.winner} ${JSON.stringify(v.reasons)}`;
  });
  const wrong = verdicts.filter(Boolean);
  console.error('\n');
  for (const w of wrong) console.log(w);
  console.log(`${work.length - wrong.length}/${work.length} calibration verdicts are right`);
  process.exit(wrong.length ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2);
  const value = (flag, fallback) => (a.includes(flag) ? a[a.indexOf(flag) + 1] : fallback);
  if (!a.includes('--calibrate')) {
    console.error('usage: judge.mjs --calibrate [--model M] [--meaning-model M] [--repeats N] [--jobs N]');
    process.exit(2);
  }
  const count = (flag, fallback) => {
    const n = Number(value(flag, fallback));
    if (Number.isInteger(n) && n > 0) return n;
    console.error(`${flag} needs a positive whole number.`);
    process.exit(2);
  };
  await calibrate(value('--model', JUDGE_MODEL), value('--meaning-model', MEANING_MODEL), count('--repeats', 3), count('--jobs', 6));
}
