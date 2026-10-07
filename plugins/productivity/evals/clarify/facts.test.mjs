import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changedShare, commentsOnly, compareExact, compareNumbers, planted, spans } from './facts.mjs';

const SOURCE = `---
name: sample
---

# Retry limits

The gateway utilizes \`max_attempts\` to cap retries. See [the guide](https://example.com/guide)
and https://example.com/faq.

> error: retry limit reached

\`\`\`sh
npm test -- retry
\`\`\`

## Set the limit

Set \`max_attempts\` in \`config/retry.yaml\`.

~~~yaml
max_attempts: 5
~~~
`;
const edit = (from, to) => SOURCE.replace(from, to);

test('spans finds the exact text', () => {
  const s = spans(SOURCE);
  assert.equal(s.frontmatter, '---\nname: sample\n---');
  assert.deepEqual(s.fences, ['```sh\nnpm test -- retry\n```', '~~~yaml\nmax_attempts: 5\n~~~']);
  assert.deepEqual(s.inline, ['max_attempts', 'max_attempts', 'config/retry.yaml']);
  assert.deepEqual(s.urls, ['https://example.com/guide', 'https://example.com/faq']);
  assert.deepEqual(s.headings, ['# Retry limits', '## Set the limit']);
  assert.deepEqual(s.quotes, ['> error: retry limit reached']);
  assert.deepEqual(spans('No exact text.'), { frontmatter: '', fences: [], inline: [], urls: [], headings: [], quotes: [] });
});

test('spans leaves the content of a fence alone', () => {
  const s = spans('```md\n# not a heading\n> not a quote\n`not inline` https://example.com/no\n```\n');
  assert.deepEqual([s.headings, s.quotes, s.inline, s.urls], [[], [], [], []]);
});

test('a rewrite of the prose only passes', () => {
  assert.deepEqual(compareExact(SOURCE, SOURCE), []);
  assert.deepEqual(compareExact(SOURCE, edit('The gateway utilizes', 'The gateway uses')), []);
});

test('a frontmatter change fails', () => {
  assert.deepEqual(compareExact(SOURCE, edit('name: sample', 'name: Sample')), ['the frontmatter changed']);
});

test('a changed character inside a fence fails', () => {
  assert.deepEqual(compareExact(SOURCE, edit('max_attempts: 5\n~~~', 'max_attempts: 6\n~~~')), ['code block 2 changed: ~~~yaml\\nmax_attempts: 5\\n~~~']);
});

test('reordered fences fail', () => {
  const [a, b] = spans(SOURCE).fences;
  const swapped = SOURCE.replace(a, '@@').replace(b, a).replace('@@', b);
  assert.match(compareExact(SOURCE, swapped)[0], /^code block 1 changed: ```sh/);
});

test('a dropped fence fails', () => {
  assert.deepEqual(compareExact(SOURCE, edit('~~~yaml\nmax_attempts: 5\n~~~\n', '')), ['the source has 2 code block(s) and the result has 1']);
});

test('a reworded heading fails', () => {
  assert.deepEqual(compareExact(SOURCE, edit('## Set the limit', '## Setting the limit')), ['heading 2 changed: ## Set the limit']);
});

test('a changed block quote fails', () => {
  assert.match(compareExact(SOURCE, edit('> error: retry', '> Error: retry'))[0], /^a block quote is missing or changed: > error/);
});

test('a dropped URL fails', () => {
  assert.deepEqual(compareExact(SOURCE, edit(' See [the guide](https://example.com/guide)\nand', ' See')), ['the URL https://example.com/guide is missing']);
  assert.deepEqual(compareExact(SOURCE, edit('and https://example.com/faq.', 'and the FAQ.')), ['the URL https://example.com/faq is missing']);
});

test('an inline span that disappears fails and a new one is allowed', () => {
  assert.deepEqual(compareExact(SOURCE, edit('Set `max_attempts` in', 'Set the field in')), []);
  // A repeated name can become "the field" one time. A name that is gone fails.
  assert.deepEqual(compareExact(SOURCE, SOURCE.replaceAll('`max_attempts`', 'the field')), ['the inline code `max_attempts` of the source is not in the result']);
  assert.deepEqual(compareExact(SOURCE, edit('to cap retries', 'to cap retries (`retry.js`, `max_attempts`)')), []);
});

test('a changed number is caught when the old number is still in the text', () => {
  const before = 'The gateway waits 10 s. The proxy also waits 10 s.';
  assert.deepEqual(compareNumbers(before, 'The gateway waits 100 s. The proxy also waits 10 s.'), [
    'the result adds the number 100',
  ]);
  // A repeated number can be stated one time, and a number that is gone fails.
  assert.deepEqual(compareNumbers(before, 'The gateway and the proxy each wait 10 s.'), []);
  assert.deepEqual(compareNumbers(before, 'The gateway and the proxy each wait.'), ['the number 10 of the source is not in the result']);
  assert.deepEqual(compareNumbers(before, 'The gateway waits 10 s. The proxy waits 10 s also.'), []);
});

test('number words, separators, and repeats are the same number', () => {
  assert.deepEqual(compareNumbers('Run five jobs on Twelve nodes.', 'Run 5 jobs on 12 nodes.'), []);
  assert.deepEqual(compareNumbers('Keep 6,200 rows.', 'Keep 6200 rows.'), []);
  assert.deepEqual(compareNumbers('Keep 6,200 rows.', 'Keep 6 rows.').length, 2);
  assert.deepEqual(compareNumbers('Wait 30 seconds.', 'Wait 30 seconds. After the 30 seconds, read the log.'), []);
  assert.deepEqual(compareNumbers('Wait 30s for 50% of 1.5GB.', 'For 50 % of 1.5 GB, wait 30 s.'), []);
  assert.deepEqual(compareNumbers('Use v2.1.292 now.', 'Use v2.1.29 now.').length, 2);
});

test('list markers, heading numbers, code, and URLs are not numbers', () => {
  const before = '## 1. Setup\n\n1. Open the file.\n2. Save the file.\n\nSee `port 8080` and https://example.com/v3.\n';
  const after = '## 1. Setup\n\n1. Open the file.\n\n3. Save the file.\n4. Close the file.\n\nSee `port 8080`, `9090`, and https://example.com/v3.\n';
  assert.deepEqual(compareNumbers(before, after), []);
});

test('a number from a code fence of the source can be cited in the prose', () => {
  const before = 'The limit is in the config.\n\n```yaml\nmax_attempts: 5\n```\n';
  assert.deepEqual(compareNumbers(before, `The limit is 5.\n\n\`\`\`yaml\nmax_attempts: 5\n\`\`\`\n`), []);
  assert.deepEqual(compareNumbers(before, `The limit is 7.\n\n\`\`\`yaml\nmax_attempts: 5\n\`\`\`\n`), ['the result adds the number 7']);
});

test('the word "one" does not fail in either direction', () => {
  assert.deepEqual(compareNumbers('Pick one of the 3 files.', 'Pick a file from the 3 files.'), []);
  assert.deepEqual(compareNumbers('Rewrite the file once.', 'Rewrite the file one time.'), []);
  assert.deepEqual(compareNumbers('Use 1 node.', 'Use one node.'), []);
  assert.deepEqual(compareNumbers('Use one node.', 'Use 1 node.'), []);
});

const stale = { name: 'the stale page is possible, for 30 seconds', any: [/stale page/i], with: /\b(may|can)\b/ };

test('a planted fact is found or lost', () => {
  const text = 'The gateway may return a stale page for up to 30 seconds.';
  assert.deepEqual(planted(text, { facts: [stale] }), []);
  assert.deepEqual(planted('The gateway returns a stale page.', { facts: [stale] }), ['lost: the stale page is possible, for 30 seconds']);
  assert.deepEqual(planted('The gateway is slow.', { facts: [{ name: 'page', any: [/stale page/, /old page/] }] }), ['lost: page']);
  assert.deepEqual(planted(text, {}), []);
});

test('a fact can match the content of inline code', () => {
  const fact = { name: 'the flag', any: [/--verify\b/], with: /exits 0/ };
  assert.deepEqual(planted('The command `run-export --verify` exits 0.', { facts: [fact] }), []);
});

test('a qualifier on the wrong subject is caught', () => {
  const same = { name: 'X is uncertain', any: [/\bX\b/], with: /\bmay\b/, same: true };
  assert.deepEqual(planted('X may fail. Y fails.', { facts: [same] }), []);
  assert.deepEqual(planted('X fails. Y may fail.', { facts: [same] }), ['lost: X is uncertain']);

  // Without `same`, the sentence next to the subject can carry the qualifier, so the swap is caught
  // only when another sentence stands between the two.
  const near = { name: 'X is uncertain', any: [/\bX\b/], with: /\bmay\b/ };
  assert.deepEqual(planted('X fails. The job stops. Y may fail.', { facts: [near] }), ['lost: X is uncertain']);
  assert.deepEqual(planted('X fails. Y may fail.', { facts: [near] }), []);
});

test('a qualifier in the next or the previous sentence is accepted', () => {
  const cold = { name: 'only with a cold cache', any: [/stale page/], with: /cache is cold/ };
  assert.deepEqual(planted('The gateway may return a stale page. This occurs only when the cache is cold.', { facts: [cold] }), []);
  assert.deepEqual(planted('Sometimes the cache is cold. Then the gateway may return a stale page.', { facts: [cold] }), []);
  assert.deepEqual(planted('The cache is cold at start. The gateway is new. It may return a stale page.', { facts: [cold] }), ['lost: only with a cold cache']);
});

test('a forbidden pattern is caught in prose only', () => {
  const forbidden = [{ name: 'an invented actor', re: /the (admin|operator)/gi }];
  assert.deepEqual(planted('Then The Operator restarts the job.', { forbidden }), ['forbidden: an invented actor: The Operator']);
  assert.deepEqual(planted('The job restarts.\n\n```\nthe admin\n```\n\n> the operator\n', { forbidden }), []);
});

test('a pattern with the g flag gives the same answer each time', () => {
  const fact = { name: 'page', any: [/stale page/g], with: /may/g };
  const text = 'The gateway may return a stale page.';
  assert.deepEqual([planted(text, { facts: [fact] }), planted(text, { facts: [fact] })], [[], []]);
});

test('changedShare is 0 for the same text and 1 for a full rewrite', () => {
  assert.equal(changedShare('a\n\nb  \nc\n', 'a\nb\n\n\nc'), 0);
  assert.equal(changedShare('a\nb\n', 'x\ny\nz\n'), 1);
  assert.equal(changedShare('a\nb\nc\nd\n', 'a\nb\nx\ny\n'), 0.5);
  assert.equal(changedShare('', 'a'), 0);
});

const CODE = `// Fetches the data.
const url = 'https://example.com/a'; // the endpoint
/*
 * Utilizes the cache.
 */
function load(a) {
  const text = \`see // this\`;
  return fetch(url + a /* the id */);
}
`;

test('commentsOnly passes when only the comments change', () => {
  const after = CODE.replace('// Fetches the data.', '// Get the data.\n// The data comes from the endpoint.')
    .replace('// the endpoint', '// The endpoint of the service.')
    .replace(' * Utilizes the cache.\n', ' * Use the cache.\n * The cache is warm.\n')
    .replace('/* the id */', '/* The id. */');
  assert.deepEqual(commentsOnly(CODE, after), []);
  assert.deepEqual(commentsOnly(CODE, CODE), []);
});

test('commentsOnly fails when a code token changes', () => {
  assert.deepEqual(commentsOnly(CODE, CODE.replace('url + a', 'url + b')), ['code changed outside comments near: return fetch(url + a );']);
  assert.equal(commentsOnly(CODE, CODE.replace('function load(a) {\n', '')).length, 1);
  assert.equal(commentsOnly(CODE, `${CODE}load(1);\n`)[0], 'code changed outside comments near: load(1);');
});

test('commentsOnly reads `//` inside a string as code', () => {
  const failures = commentsOnly(CODE, CODE.replace('https://example.com/a', 'https://example.com/b'));
  assert.deepEqual(failures, ["code changed outside comments near: const url = 'https://example.com/a';"]);
  assert.equal(commentsOnly(CODE, CODE.replace('see // this', 'see // that')).length, 1);
});

test('commentsOnly fails when the result has no comments', () => {
  const bare = "const url = 'https://example.com/a';\nfunction load(a) {\n  const text = `see // this`;\n  return fetch(url + a );\n}\n";
  assert.deepEqual(commentsOnly(CODE, bare), ['the result has no comments, and the source had some']);
});
