import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lint, sentences, strip } from './lint.mjs';

const texts = (md) => sentences(md).map((s) => s.text);
const pairs = (n) => Array(n).fill('the file').join(' and ');
// Sentences with an exact word count.
const IMPERATIVE_22 = `Run ${pairs(7)} now.`;
const STATEMENT_22 = `The service reads ${pairs(6)} every day.`;
const STATEMENT_27 = `The service always reads ${pairs(8)}.`;
const STATEMENT_36 = `The service always reads ${pairs(11)}.`;
const SHORT = 'The service reads the file.';
const paragraphs = (list, size = 5) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size).join(' ')).join('\n\n');

test('the splitter keeps version numbers, abbreviations, and file names whole', () => {
  assert.deepEqual(texts('The fix is in v2.1.292 of the tool. It works.'), ['The fix is in v2.1.292 of the tool.', 'It works.']);
  assert.equal(texts('Use a flag, e.g. the verbose flag, for detail.').length, 1);
  assert.equal(texts('Use the tag, i.e. The owner tag, for the job.').length, 1);
  assert.equal(texts('The runner is run.mjs. and it starts the cases.').length, 1);
  assert.equal(texts('Wait... Then it starts (see the log. It is long) and stops.').length, 1);
  assert.equal(texts('It compares A vs. B and etc. The rest follows.').length, 1);
  assert.deepEqual(texts('The entry point is run.mjs. The cases are in the other file.').length, 2);
});

test('the splitter starts a sentence at a capital, a digit, a quote, or code', () => {
  assert.equal(texts('It failed. 3 runs passed. "Stop" is the word. `x` is set.').length, 4);
  assert.equal(texts('Is it done? Yes! Good.').length, 3);
});

test('a list item is a sentence without end punctuation', () => {
  const s = sentences('Do these steps:\n\n- open the file\n- The cache is cold. The page is stale.\n');
  assert.deepEqual(s.map((x) => x.text), ['Do these steps:', 'open the file', 'The cache is cold.', 'The page is stale.']);
  assert.equal(s[1].kind, 'instruction');
});

test('a table cell with two or more words is a sentence', () => {
  const md = '| Name | What it does |\n| --- | :---: |\n| `retry` | Sets the retry limit |\n';
  assert.deepEqual(texts(md), ['What it does', 'Sets the retry limit']);
  assert.ok(!strip(md).includes('---'));
});

test('word counts follow the rules of the skill', () => {
  const count = (md) => sentences(md)[0].words;
  assert.equal(count('The limit (which the config file sets at start) is low.'), 5);
  assert.equal(count('The script `npm run build --all` is slow.'), 5);
  assert.equal(count('The run-time check is well-known.'), 5);
  assert.equal(count('The wait is 200 ms long.'), 5);
  assert.equal(count('The wait is 200ms long.'), 5);
  assert.equal(count('The wait is 30 seconds long.'), 6);
  assert.equal(count('The disk has 5 GB of 50 % free.'), 7);
  assert.equal(count('It has 3 parts.'), 4);
  assert.equal(count('The gate — a script — runs.'), 5);
});

test('fenced code, block quotes, URLs, and frontmatter contribute nothing', () => {
  const md = [
    '---', "title: don't; stop", '---', '', '# A heading; it isn\'t counted', '',
    'The tool reads the file.', '', '```js', "const a = 1; // don't", '```', '',
    '~~~', "it's; here", '~~~', '', "> It's quoted; keep it.", '',
    "The value `a; don't` is exact. See [the guide](https://example.com/a;b) or https://example.com/x;y.",
    '', "<!-- don't; -->",
  ].join('\n');
  const r = lint(md, { mode: 'write' });
  assert.deepEqual(r.semicolons, []);
  assert.deepEqual(r.contractions, []);
  assert.deepEqual(r.failures, []);
  assert.equal(strip(md), 'The tool reads the file.\nThe value CODE is exact. See the guide or .');
  assert.deepEqual(texts(md), ['The tool reads the file.', 'The value CODE is exact.', 'See the guide or .']);
});

test('a link adds its text only', () => {
  assert.equal(sentences('Read [the long guide](https://example.com/a/b/c "Title") now.')[0].words, 5);
});

test('an instruction has a limit of 20 and another sentence has 25', () => {
  const kind = (md) => sentences(md)[0].kind;
  assert.equal(kind('Run the test.'), 'instruction');
  assert.equal(kind('If the test fails, run the migration again.'), 'instruction');
  assert.equal(kind('2. Then open the file.'), 'instruction');
  assert.equal(kind('Do not stage the file.'), 'instruction');
  assert.equal(kind('Never push the tag.'), 'instruction');
  assert.equal(kind('The test runs.'), 'other');
  assert.equal(kind('Test results are stable.'), 'other');
  assert.equal(kind('Before the merge, the build failed.'), 'other');

  const [imperative] = sentences(IMPERATIVE_22);
  const [statement] = sentences(STATEMENT_22);
  assert.deepEqual([imperative.words, imperative.limit, statement.words, statement.limit], [22, 20, 22, 25]);
  assert.equal(lint(IMPERATIVE_22, { mode: 'speak' }).over.length, 1);
  assert.equal(lint(STATEMENT_22, { mode: 'speak' }).over.length, 0);
});

test('22-word imperatives fail and 22-word statements pass', () => {
  const bad = lint(`${IMPERATIVE_22} ${IMPERATIVE_22}`, { mode: 'speak' });
  assert.match(bad.failures[0], /^2 of 2 sentences are over the word limit, such as: Run the file/);
  assert.deepEqual(lint(`${STATEMENT_22} ${STATEMENT_22}`, { mode: 'speak' }).failures, []);
});

test('one sentence over the limit passes the gate and stays in `over`', () => {
  const r = lint(paragraphs([...Array(29).fill(SHORT), STATEMENT_27]), { mode: 'speak' });
  assert.equal(r.sentences, 30);
  assert.deepEqual(r.over.map((s) => [s.words, s.limit]), [[27, 25]]);
  assert.equal(r.longest, 27);
  assert.equal(r.violations, 1);
  assert.deepEqual(r.failures, []);
});

test('a sentence of more than 35 words fails', () => {
  const r = lint(paragraphs([...Array(29).fill(SHORT), STATEMENT_36]), { mode: 'speak' });
  assert.equal(r.longest, 36);
  assert.equal(r.failures.length, 1);
  assert.match(r.failures[0], /^a sentence has 36 words: The service always reads/);
});

test('a paragraph of seven sentences fails and list items are not a paragraph', () => {
  const r = lint(Array(7).fill(SHORT).join(' '), { mode: 'speak' });
  assert.equal(r.paragraphs[0].sentences, 7);
  assert.match(r.failures[0], /^a paragraph has 7 sentences/);
  assert.deepEqual(lint(Array(6).fill(SHORT).join(' '), { mode: 'speak' }).failures, []);
  assert.deepEqual(lint(Array(8).fill(`- ${SHORT}`).join('\n'), { mode: 'speak' }).paragraphs, []);
});

test('a semicolon in prose fails', () => {
  const r = lint('The cache is cold; the page is stale.', { mode: 'speak' });
  assert.deepEqual(r.semicolons, ['The cache is cold; the page is stale.']);
  assert.equal(r.failures.length, 1);
});

test('a possessive is not a contraction', () => {
  const r = lint("The user's file is safe. We don't change it, and it’s the tool's job. They're sure I've seen what's there.", { mode: 'write' });
  assert.deepEqual(r.contractions, ["don't", "it's", "They're", "I've", "what's"]);
});

test('contractions gate only in write mode', () => {
  const md = "The tool reads the file. It doesn't change the file.";
  const speak = lint(md, { mode: 'speak' });
  const write = lint(md, { mode: 'write' });
  assert.deepEqual(speak.contractions, ["doesn't"]);
  assert.deepEqual([speak.failures.length, speak.violations], [0, 0]);
  assert.deepEqual([write.failures.length, write.violations], [1, 1]);
  assert.match(write.failures[0], /contractions: doesn't/);
});

test('banned words fail as whole words', () => {
  const r = lint('We Utilize the cache in order to leverage the index prior to the release. The leverage point is the priority.', { mode: 'speak' });
  assert.deepEqual(r.banned, ['utilize', 'in order to', 'leverage', 'prior to', 'leverage']);
  assert.match(r.failures[0], /banned words: utilize, in order to, leverage, prior to$/);
  assert.deepEqual(lint('The priority of the initial event is high.', { mode: 'speak' }).banned, []);
});

test('telegraphic text fails and a normal paragraph passes', () => {
  const line = 'Run sync. Check output. Fix pin. Config stale. Cache cold. Retry later.';
  const r = lint(Array(4).fill(line).join('\n\n'), { mode: 'speak' });
  assert.equal(r.telegraphic.articleDensity, 0);
  assert.ok(r.failures.some((f) => f.startsWith('the text reads telegraphic:')));
  assert.deepEqual(lint(line, { mode: 'speak' }).failures, []); // fewer than 40 words

  const normal = 'The sync job reads the pin from the config file. When the pin is stale, the job stops and prints a warning. '
    + 'Run the sync again after you correct the pin. The cache stays cold until the first request arrives, and that request is slow. '
    + 'Later requests are fast because the cache holds the page.';
  const ok = lint(normal, { mode: 'speak' });
  assert.ok(ok.telegraphic.articleDensity > 0.1);
  assert.deepEqual(ok.telegraphic.verbless, []);
  assert.deepEqual(ok.failures, []);
});

test('sentences without a verb fail when they are many', () => {
  const md = 'The sync job reads the pin. Config file stale again. Cache layer cold now. Retry count too high. The job stops.';
  const r = lint(md, { mode: 'speak' });
  assert.deepEqual(r.telegraphic.verbless, ['Config file stale again.', 'Cache layer cold now.', 'Retry count too high.']);
  assert.ok(r.failures.some((f) => /3 of 5 sentences have no verb/.test(f)));
  // Short list items and table cells are exempt.
  const list = '- Config file stale\n- Cache state cold\n- Retry count high\n\n| Config file stale | Cache state cold |\n| --- | --- |\n';
  assert.deepEqual(lint(list, { mode: 'speak' }).telegraphic.verbless, []);
});

test('the soft counts never gate', () => {
  const r = lint('The file was deleted by the job. The job has finished. The build is failing. The key was not found.', { mode: 'speak' });
  assert.deepEqual(r.soft, { passive: 2, perfect: 1, progressive: 1 });
  assert.deepEqual(r.failures, []);
});

test('an empty text has no sentences and no failures', () => {
  const r = lint('', { mode: 'write' });
  assert.deepEqual([r.sentences, r.overRate, r.longest, r.violations, r.failures.length], [0, 0, 0, 0, 0]);
});

test('a clean sample with an ordered list passes', () => {
  const md = `---
name: sample
---

# The nightly export

The nightly export passes now. It failed because the export query read the old column name
\`cust_id\` after the rename to \`customer_id\`. I corrected the query in \`jobs/export.sql\`. The
change is not committed.

## How to check the change

Do these steps from the root of the repository:

1. Open \`config/retry.yaml\` and find the \`max_attempts\` field.
2. Set the field to \`5\`. Leave the other fields as they are.
3. Run \`npm test -- retry\`. The change works when the output ends with \`0 failed\`.

\`\`\`sh
npm test -- retry; echo "don't stop"
\`\`\`

## What can go wrong

The gateway may return a stale page for up to 30 seconds. This occurs only when the cache is cold
and the request has no ETag. A job that has no owner tag never runs. The scheduler selects jobs by
that tag (\`scheduler/pick.py\`), so add the tag before you enable the job.

Stop the service before you delete the volume. If the service runs, you lose the unsaved data. The
[guide to the scheduler](https://example.com/guide) gives more detail about the tags and the
order of the jobs.
`;
  const count = strip(md).split(/\s+/).length;
  assert.ok(count > 140 && count < 190, `the sample has ${count} words`);
  for (const mode of ['speak', 'write']) {
    const r = lint(md, { mode });
    assert.deepEqual(r.failures, []);
    assert.equal(r.violations, 0);
    assert.deepEqual(r.telegraphic.verbless, []);
  }
});
