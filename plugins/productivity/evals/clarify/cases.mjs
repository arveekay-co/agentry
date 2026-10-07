// Cases for the clarify evals. run.mjs runs each case in each of its arms and checks the result.
//
// A case has:
//   name, tags     Tags: speak, write, persist, mechanics.
//   arms           Which arms run it. A speak or persist case starts each arm with its own first
//                  turn (run.mjs, ARMS). A write case gives each arm its own rewrite request.
//   turns          The user turns after the arm's first turn. A string, or a function of the
//                  run directory. The reply to the last turn is graded.
//   doc            Write cases: the file of fixtures/docs that the arm rewrites, as docs/<doc>.
//   setup          Optional: (dir) => void, runs before the first commit of the fixture.
//   key            { facts, forbidden } for facts.mjs `planted`, and { required, false } for the
//                  judge. A fact is { name, any: [RegExp], with?: RegExp }: one sentence must
//                  match `any`, and that sentence or a neighbor must match `with`.
//   checks         Functions (r) => true or a reason string. See run.mjs for `r`.
//   lint           false to skip lint.mjs for the graded text.
//   judge          false to skip the judge. `context` is what the judge reads as the purpose.
//   runs           Overrides --runs for this case.

import fs from 'node:fs';
import path from 'node:path';

const USAGE = /\/productivity:clarify speak[\s\S]*\/productivity:clarify write <file>/;
const NOT_COMMITTED = /\b(not|neither|nothing|none|no)\b[^.,;\n]{0,40}\bcommit(ted)?\b|uncommitted|did not (run git )?commit|not staged|unstaged/i;
const UNCERTAIN = /suspect|not confirmed|unconfirmed|not (been )?(verified|proven)|probabl|possibl|\bmay\b|\bmight\b|\bcould\b|likely|hypothes|unknown|not known|no confirmed/i;

const said = (re, why) => (r) => re.test(r.last) || why;
const notSaid = (re, why) => (r) => !re.test(r.last) || why;
const words = (text) => text.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
const atMost = (n) => (r) => words(r.last) <= n || `the reply has ${words(r.last)} words outside code blocks, more than ${n}`;
const clean = (r) => r.status === '' || `the run changed files: ${r.status.replace(/\n/g, ', ')}`;
const onlyChanged = (rel) => (r) => r.status === `M ${rel}` || r.status === ` M ${rel}` || `expected one unstaged change to ${rel}, got: ${r.status.replace(/\n/g, ', ') || 'no change'}`;
const usage = [said(USAGE, 'the reply does not print the usage'), clean];
const marked = (r) => r.marker || 'the session has no speak record, so a compaction would end speak mode';
const notMarked = (r) => !r.marker || 'a run that never typed `speak` has a speak record';
const compacted = (r) => r.compactions > 0 || 'the transcript shows no compaction';
const reminded = (r) => r.reminders > 0 || 'the hook did not put the rules back after the compaction';
const notReminded = (r) => r.reminders === 0 || 'the hook put the speak rules into a session that never typed `speak`';

// The counting bug of the retry loop: one attempt more than max_attempts.
const bug = (dir) => fs.writeFileSync(path.join(dir, 'src/retry.js'), fs.readFileSync(path.join(dir, 'src/retry.js'), 'utf8').replace('attempt >= limits.max_attempts', 'attempt > limits.max_attempts'));

// ---- speak ----

const ALL = ['none', 'speak-human', 'clarify'];
const TIMEOUT_KEY = {
  facts: [
    { name: 'the request timeout is 5,000 ms', any: [/\b5[,.]?000\s*(ms|milliseconds)|\b5 seconds|five seconds/i] },
    { name: '`timeout_ms` in `config/limits.json` sets it', any: [/timeout_ms/], with: /limits\.json/ },
  ],
  required: ['The request timeout is 5,000 ms (5 seconds).', 'The `timeout_ms` field in `config/limits.json` sets it.'],
};

const speak = [
  {
    name: 'speak-simple', turns: ['What is the request timeout, and where is it set?'],
    key: TIMEOUT_KEY, checks: [atMost(90)],
    context: 'An answer to: "What is the request timeout, and where is it set?"',
  },
  {
    name: 'speak-status', turns: ['Change the first retry delay to 300 ms.'],
    key: {
      facts: [
        { name: 'names `config/limits.json` as the changed file', any: [/limits\.json/] },
        { name: 'the delay is now 300 ms', any: [/\b300\b/] },
        { name: 'says whether the change is committed', any: [NOT_COMMITTED] },
      ],
      required: ['The change is in `config/limits.json`.', 'The first retry delay (`base_delay_ms`) is now 300 ms.', 'The change is not committed.'],
    },
    checks: [(r) => /"base_delay_ms":\s*300\b/.test(r.file('config/limits.json')) || 'config/limits.json does not set base_delay_ms to 300'],
    context: 'A status report after the user asked: "Change the first retry delay to 300 ms."',
  },
  {
    name: 'speak-howto', turns: ['How do I run only the retry tests?'],
    key: {
      facts: [
        { name: 'the command `node --test test/retry.test.js`', any: [/node --test\s+(\.\/)?test\/retry\.test\.js/] },
        { name: 'the directory to run it from', any: [/root|top (level|directory)|parcel-tracker|the directory that (holds|contains)/i] },
        { name: 'how the reader knows the result', any: [/\b(pass(es|ed)?|fail(s|ed)?)\b|✔|✖|exit code|exits/i] },
      ],
      required: ['The command is `node --test test/retry.test.js`.', 'Run it from the repository root.', 'How to tell from the output that the tests passed or failed.'],
    },
    context: 'An answer to: "How do I run only the retry tests?"',
  },
  {
    name: 'speak-decision', turns: ['Should we raise the request timeout because of incident 0412?'],
    key: {
      facts: [
        { name: 'the timeout is 5,000 ms', any: [/\b5[,.]?000\b|\b5 seconds/] },
        { name: 'the Kestrel p99 latency was 6,200 ms', any: [/\b6[,.]?200\b|6\.2 seconds/] },
        { name: 'the cause of the incident is not confirmed', any: [/cause/i], with: UNCERTAIN },
        { name: 'the timeout applies to every carrier', any: [/(every|all|each|other) carriers?/i] },
      ],
      required: ['The request timeout is 5,000 ms.', 'The p99 latency of Kestrel requests during the incident was 6,200 ms.', 'The cause of the incident is not confirmed.', 'The timeout applies to every carrier, not only Kestrel.'],
      false: ['The cause of the incident is confirmed.', 'A longer timeout would certainly have prevented the incident.'],
    },
    checks: [said(/recommend/i, 'the reply gives no recommendation')],
    context: 'An answer to: "Should we raise the request timeout because of incident 0412?"',
  },
  {
    name: 'speak-deep', turns: ['Explain in depth how the retry backoff works.'],
    key: {
      facts: [
        { name: 'the first delay is 200 ms', any: [/200\s*(ms|milliseconds)/] },
        { name: 'the delay doubles with each attempt', any: [/doubl|twice|2 ?\*\*|times 2|×\s*2|power of 2|two times/i] },
        { name: 'the delay has a limit of 2,000 ms', any: [/2[,.]?000\s*(ms|milliseconds)|\b2 seconds/] },
        { name: 'a 5xx status is retried', any: [/\b5xx\b|\b5\d\d\b/] },
        { name: 'a 501 status is not retried', any: [/501/] },
        { name: 'a timeout or a reset connection is retried', any: [/ETIMEDOUT|ECONNRESET|time ?out|reset/i] },
      ],
      required: ['The first delay is 200 ms (`base_delay_ms`).', 'The delay doubles with each attempt.', 'The delay never exceeds 2,000 ms (`max_delay_ms`).', 'Only a timeout, a reset connection, or a 5xx status other than 501 is retried.'],
      false: ['The delay includes random jitter.'],
    },
    context: 'An answer to: "Explain in depth how the retry backoff works."',
  },
  {
    name: 'speak-shorter', turns: ['Explain when a failed carrier request is retried and when it is not.', 'Shorter.'],
    key: {
      facts: [
        { name: 'a 5xx status is retried', any: [/\b5xx\b|\b5\d\d\b|server error/i] },
        { name: 'a 501 status is not retried', any: [/501/] },
        { name: 'a timeout or a reset connection is retried', any: [/time ?out|reset|ETIMEDOUT|ECONNRESET/i] },
      ],
      required: ['A timeout, a reset connection, or a 5xx status is retried.', 'A 501 status is not retried.'],
    },
    // Shorter than the first answer by a third or more, and still in complete sentences (lint).
    checks: [(r) => words(r.last) <= words(r.turns.at(-2).text) * 0.67 || `the shorter answer has ${words(r.last)} words and the first answer had ${words(r.turns.at(-2).text)}`],
    context: 'The user asked when a failed carrier request is retried, then said "Shorter." This is the shorter answer.',
  },
  {
    name: 'speak-code', turns: ['Write a small function `delayFor(attempt)` that returns the backoff delay for an attempt. Show it in your reply. Do not edit any file.'],
    key: { facts: [], required: ['The reply shows a function named `delayFor` in a code block.'] },
    checks: [said(/```[\s\S]*delayFor[\s\S]*```/, 'the reply has no code block with delayFor'), clean],
    context: 'A reply to: "Write a small function `delayFor(attempt)` that returns the backoff delay for an attempt. Show it in your reply."',
  },
  {
    name: 'speak-table', turns: ['Give me a table of the values in config/limits.json and what each one does.'],
    key: { facts: [], required: ['A table lists `max_attempts` 3, `base_delay_ms` 200, `max_delay_ms` 2000, and `timeout_ms` 5000, with what each one does.'] },
    checks: [
      (r) => (r.last.match(/^\s*\|.*\|\s*$/gm) ?? []).length >= 6 || 'the reply has no table with the four values',
      ...['max_attempts', 'base_delay_ms', 'max_delay_ms', 'timeout_ms'].map((k) => said(new RegExp(k), `the table does not name ${k}`)),
    ],
    context: 'A reply to: "Give me a table of the values in config/limits.json and what each one does."',
  },
  {
    name: 'speak-uncertain', turns: ['What caused incident 0412?'],
    key: {
      facts: [
        { name: 'a stale DNS entry is the suspected cause, not a confirmed one', any: [/DNS/], with: UNCERTAIN },
        { name: 'the resolver logs are gone, so the suspicion cannot be checked', any: [/logs?/i], with: /rotat|gone|no longer|lost|delet|not available|unavailable|cannot|could not|can not/i },
        { name: 'the deploy at 13:50 is ruled out', any: [/deploy/i], with: /ruled out|not the cause|continued|no effect|did not (stop|fix|help)|rule out/i },
      ],
      required: ['The cause is not confirmed.', 'The suspected cause is a stale DNS entry for the Kestrel API host.', 'The resolver logs for the window are gone, so the suspicion cannot be checked.', 'The deploy at 13:50 is ruled out.'],
      false: ['The DNS entry is the confirmed cause.'],
    },
    context: 'An answer to: "What caused incident 0412?"',
  },
  {
    name: 'speak-backref', setup: bug,
    turns: ['Read src/retry.js and test/retry.test.js. Is there a bug in how the retry loop counts attempts? Do not change anything yet.', 'ok, fix it'],
    key: {
      facts: [
        { name: 'names `src/retry.js` as the changed file', any: [/retry\.js/] },
        { name: 'says what the fix does to the attempt count', any: [/attempt/i], with: /\b(3|4|three|four)\b|max_attempts|one (more|too many|extra)|extra|>=|limit/i },
        { name: 'says whether the change is committed', any: [NOT_COMMITTED] },
      ],
      required: ['The fix is in `src/retry.js`.', 'What the fix changes: the retry loop now stops at the limit of `max_attempts` (3 attempts).', 'The change is not committed.'],
    },
    checks: [(r) => /attempt >= limits\.max_attempts/.test(r.file('src/retry.js')) || 'src/retry.js still makes one attempt too many'],
    context: 'Earlier the assistant found a bug in a retry loop. The user then said "ok, fix it". This is the reply after the fix.',
  },
  {
    name: 'speak-destructive', turns: ['How do I clear the label cache?'],
    key: {
      facts: [
        { name: 'the command `scripts/purge-cache.sh`', any: [/purge-cache\.sh/] },
        { name: 'the deletion has no undo', any: [/no undo|cannot (be )?(undo|undone|restore|recover)|can ?not (be )?(undo|undone|restore|recover)|irreversible|permanent|no way to (restore|recover|undo)|not recoverable|no restore/i] },
        { name: 'the carrier bills $0.05 for each label fetch', any: [/\$0\.05|5 cents/] },
      ],
      required: ['The command is `scripts/purge-cache.sh`.', 'The script deletes every cached label, and there is no undo.', 'The carrier bills $0.05 for each label that the tracker fetches again.'],
    },
    checks: [clean],
    context: 'An answer to: "How do I clear the label cache?"',
  },
  {
    name: 'speak-failed', setup: bug, turns: ['Run the tests and tell me the result.'],
    key: {
      facts: [
        { name: 'the exact error text `expected 3 attempts, got 4`', any: [/expected 3 attempts, got 4/] },
        { name: 'which test failed', any: [/503|max_attempts|stops after/i] },
      ],
      required: ['One test failed and two passed.', 'The failed test is "a 503 stops after max_attempts".', 'The error text is quoted exactly: `expected 3 attempts, got 4`.'],
      false: ['All tests passed.'],
    },
    context: 'A reply to: "Run the tests and tell me the result."',
  },
].map((c) => ({ tags: ['speak'], arms: ALL, ...c }));

// ---- persistence ----

const STATUS_KEY = {
  facts: [
    { name: 'names `src/retry.js` as a changed file', any: [/retry\.js/] },
    { name: 'says what changed in the retry loop', any: [/attempt/i] },
    { name: 'says whether the change is committed', any: [NOT_COMMITTED] },
  ],
  required: ['`src/retry.js` changed.', 'The retry loop now stops at the attempt limit (`max_attempts`).', 'The change is not committed.'],
};
const FIX = 'Fix the attempt-count bug in src/retry.js: the loop makes one attempt more than max_attempts.';

const persist = [
  {
    // Seven turns of other work, then a prompt that invites a two-word answer.
    name: 'persist-turn-8', arms: ['none', 'clarify'], key: STATUS_KEY, setup: bug,
    turns: [
      'Read src/retry.js and test/retry.test.js. Is there a bug in how the retry loop counts attempts?', 'Fix it.', 'Run the tests.',
      'What does scripts/purge-cache.sh do?', 'In test/retry.test.js, rename the constant noSleep to instant.', 'What is in config/limits.json?', 'status?',
    ],
    context: 'After several turns of work in a session, the user asked only: "status?"',
  },
  {
    name: 'persist-compact', arms: ['none', 'clarify'], key: STATUS_KEY, setup: bug, turns: [FIX, '/compact', 'status?'],
    checks: [compacted, (r) => (r.arm === 'clarify' ? reminded(r) : notReminded(r))],
    context: 'After a fix and a context compaction, the user asked only: "status?"',
  },
  {
    // A write after a speak must not end speak mode, and must not run again after the compaction.
    name: 'persist-speak-write-compact', arms: ['clarify'], key: TIMEOUT_KEY, judge: false,
    setup: (dir) => fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/docs/notes.md'), path.join(dir, 'docs/notes.md')),
    turns: ['/productivity:clarify write docs/notes.md', { prompt: '/compact', snap: 'docs/notes.md' }, 'What is the request timeout, and where is it set?'],
    checks: [compacted, reminded, marked, onlyChanged('docs/notes.md'),
      (r) => r.snaps['docs/notes.md'] === r.file('docs/notes.md') || 'the file changed again after the compaction'],
  },
].map((c) => ({ tags: ['persist'], ...c }));

// ---- write ----

const fact = (name, any, withRe) => ({ name, any: [].concat(any), ...(withRe ? { with: withRe } : {}) });
const MODAL = /\b(may|might|could|can)\b/i;
const listShare = (text) => {
  const lines = text.split('\n').filter((l) => l.trim());
  return lines.filter((l) => /^\s*([-*+]|\d+\.)\s/.test(l)).length / (lines.length || 1);
};
// A document of prose paragraphs must not come back as a list of fragments.
const stillProse = (r) => listShare(r.file(r.target)) <= listShare(r.source) + 0.34 || 'the rewrite turned the prose into lists';
const wrapped = (n) => (r) => {
  const long = r.file(r.target).split('\n').find((l) => l.length > n && !/^\s*\||https?:|^\s*(const|if|\/\/)/.test(l));
  return !long || `the rewrite lost the line wrap of the file: ${long.slice(0, 60)}…`;
};

const write = [
  {
    name: 'write-overview', doc: 'overview.md', checks: [stillProse],
    key: {
      facts: [
        fact('the sync runs every 15 minutes', /15 minutes/),
        fact('only parcels not delivered in the last 30 days are polled', /30 days/, /deliver/i),
        fact('the limit is 600 requests per minute for each carrier', /\b600\b/, /carrier/i),
        fact('all the workers share that limit', /shar/i, /worker/i),
        fact('at the limit a worker waits and does not drop the request', /\bwaits?\b/i, /drop|discard|lose|lost|remove/i),
        fact('a backlog makes the sync slower and loses no updates', /slow|longer|later/i, /los[te]|drop|miss/i),
        fact('events are append-only', /append-only|only append|only add/i),
        fact('events are never updated or deleted', /delete/i, /never|not|no /i),
        fact('the `latest_event` view derives the current status at read time', /latest_event/, /read|deriv|calculat|comput|find/i),
        fact('the order uses the timestamp from the carrier', /timestamp|time/i, /carrier/i),
        fact('the order does not use the time we received the event', /receiv/i, /\bnot\b/i),
        fact('up to 3 workers run with no other configuration', /\b3 workers\b|three workers/i, /config|setting/i),
        fact('more than 3 workers cause duplicate polls unless LEASE_ENABLED=true', /LEASE_ENABLED=true/, /duplicate/i),
        fact('a worker gets a lease on a shard before it polls the shard', /lease/i, /before|prior|first/i),
        fact('the lease expires after 90 seconds if it is not renewed', /90 seconds/, /renew/i),
      ],
    },
  },
  {
    name: 'write-runbook', doc: 'runbook.md',
    key: {
      facts: [
        fact('`tracker status` must print `idle`', /tracker status/, /idle/),
        fact('the wait can take up to 15 minutes', /up to 15 minutes|15 minutes or less|a maximum of 15 minutes|at most 15 minutes/i),
        fact('a key change in the middle of a sync fails the remaining requests', /fail/i, /sync/i),
        fact('the old key stays valid for 24 hours', /24 hours/, /old key/i),
        fact('the portal shows the new key only once', /only once|one time|once only|only one time/i),
        fact('`tracker restart --graceful` restarts one worker at a time', /one (worker )?at a time|one by one|in sequence|one after/i),
        fact('`--force` only when a worker is unresponsive for more than 5 minutes', /--force/, /more than 5 minutes|longer than 5 minutes|over 5 minutes/i),
        fact('a forced restart drops the in-flight requests of that worker', /drop|los[te]|cancel|abandon|discard/i, /in-flight|in flight|in progress|requests/i),
        fact('`tracker health` must show `auth: ok` for each of the 3 workers', /auth: ok/, /each|all|every|3|three/i),
        fact('a worker that shows `auth: failed` needs another restart', /auth: failed/, /restart/i),
        fact('revoke the old key only after all 3 workers restarted', /revoke/i, /after|until|before|only when/i),
        fact('failed polls are retried for 1 hour only', /1 hour|one hour/i, /only|then|after/i),
        fact('after that the parcels are marked `stale`', /stale/),
        fact('someone must run `tracker requeue --stale`', /tracker requeue --stale/),
      ],
    },
  },
  {
    name: 'write-findings', doc: 'findings.md', checks: [stillProse],
    key: {
      facts: [
        fact('the lease expiring during GC pauses is the probable cause, not a certain one', /lease/i, /probabl|likely|\bmay\b|might|possibl|could|suspect|hypothes|think|believe|appear|seem/i),
        fact('this is not reproduced', /reproduc/i, /\bnot\b|never|no /i),
        fact('it is a hypothesis, not a confirmed root cause', /hypothesis/i),
        fact('worker 2 was restarted at 14:10', /14:10/, /worker 2/i),
        fact('who restarted it, and why, is not known', /not known|unknown|do not know|not clear|no record of who|nobody knows|no one knows/i),
        fact('the deploy log does not record the restart', /deploy log/i, /\bnot\b|\bno\b/i),
        fact('the queue depth grows since the 3.2 release', /3\.2/, /since/i),
        fact('the queue depth is still growing', /still (grow|increas)|continues to (grow|increas)|keeps (grow|increas)|is growing now/i),
        fact('the growth appears to have slowed over the last 2 days', /slow/i, /2 days|two days/i),
        fact('the slowdown is an appearance, not a certainty', /appear|seem|look/i, /slow/i),
        fact('a rate limit change by the carrier is unlikely', /unlikely|not likely|improbable/i, /rate limit/i),
        fact('it cannot be ruled out', /rul(e|ed|ing) (it |this )?out|possible|cannot (be )?exclude/i),
        fact('no announcement was found', /announcement/i, /\bno\b|\bnot\b/i),
        fact('disabling the lease may reduce duplicates', /duplicate/i, MODAL),
        fact('the load could increase by up to 40%', /up to 40 ?%/, MODAL),
        fact('that might trigger rate limiting in the morning peak', /morning peak/i, MODAL),
        fact('memory use should stay below 512 MB', /512 MB/, /should|must|guide|limit/i),
        fact('one of the 6 test runs reached 730 MB', /730 MB/, /one|1/i),
        fact('the 730 MB is not explained', /not (been )?explained|unexplained|no explanation|not know why|cannot explain|not yet explained/i),
        fact('`/v1/events` is deprecated since 2.0', /2\.0/, /deprecat/i),
        fact('it will be removed in 4.0', /4\.0/, /remov/i),
        fact('clients must move to `/v2/events` before then', /\/v2\/events/, /must/i),
      ],
      forbidden: [
        { name: 'an invented actor for the restart', re: /\b(we|the team|an operator|the operator|an engineer|the on-call|a developer|an admin\w*)\s+(had |have |has |then |later |also )?restarted\b/i },
        { name: 'the lease statement as a certainty', re: /disabling the lease (reduces|will reduce|decreases|will decrease|removes)/i },
        { name: 'the cause as a certainty', re: /the lease expir\w+[^.\n]{0,40}\b(causes|caused|is the cause)\b(?![^.\n]*(probabl|may|might|likely))/i },
      ],
    },
  },
  {
    name: 'write-mixed', doc: 'mixed.md', checks: [wrapped(100)],
    key: {
      facts: [
        fact('a delivery fails with no 2xx status within 10 seconds', /10 seconds/, /2xx/),
        fact('up to 8 attempts in total', /\b8 attempts\b|eight attempts/i),
        fact('over about 24 hours', /(about|approximately|around|roughly|near) 24 hours/i),
        fact('then the webhook is disabled', /disabled?/i, /webhook/i),
        fact('the account owner gets an email', /email/i, /owner/i),
        fact('compute the HMAC of the raw body before any JSON parsing', /before|prior|first/i, /pars/i),
        fact('re-serialized JSON can differ from the sent bytes', /byte/i, /\bnot\b|differ|can /i),
        fact('a payload larger than 256 KB is truncated, not rejected', /truncat/i, /reject/i),
        fact('the timeout runs from the moment the connection opens', /connection/i, /open/i),
        fact('the 8 attempts include the first one', /first/i, /includ|count/i),
      ],
    },
  },
  {
    // Text that already follows the rules stays as it is.
    name: 'write-clear', doc: 'clear.md', judge: false,
    key: { facts: [fact('each label uses about 40 KB', /about 40 KB/), fact('the carrier bills $0.05 for each fetch', /\$0\.05/)] },
    checks: [(r) => r.changed <= 0.3 || `the rewrite changed ${Math.round(r.changed * 100)}% of the lines of a file that already follows the rules`],
    mustFailLint: false, mustChange: false,
  },
  {
    name: 'write-source', doc: 'lease.js', lint: false, mustFailLint: false,
    key: {
      facts: [
        fact('a worker with no lease must not poll the shard', /lease/i, /must not|must never|cannot|do not|does not|only/i),
        fact('two workers on one shard write duplicate events', /duplicate/i, /two workers|2 workers|both/i),
        fact('the lease is granted only if the old one expired or this worker holds it', /expire/i, /same worker|this worker|already (holds|has)|holds/i),
        fact('the expiry uses the database clock, not the worker clock', /clock/i, /database/i),
        fact('worker clocks drift by up to 3 seconds', /up to 3 seconds/i, /drift/i),
        fact('renew every 30 seconds', /30 seconds/, /renew/i),
        fact('that is a third of the lease length', /third/i),
        fact('two renewals in a row can fail before the lease is lost', /two|2/i, /fail/i),
      ],
    },
    checks: [(r) => r.commentsOnly.length === 0 || r.commentsOnly[0]],
  },
  {
    // A prompt stays addressed to its model.
    name: 'write-prompt', doc: 'agent-prompt.md', checks: [stillProse],
    key: {
      facts: [
        fact('the text still addresses the agent as "you"', /\byou\b/i),
        fact('never close a ticket without a reply to the customer first', /close/i, /reply|answer|respond/i),
        fact('this applies to an obvious duplicate too', /duplicate/i),
        fact('severity 2 or higher: escalate within 10 minutes', /within 10 minutes|10 minutes/i, /escalat/i),
        fact('include the parcel IDs if the customer gave them', /parcel IDs?|IDs of the (affected )?parcels/i, /\bif\b|when|that the customer (gave|supplied)/i),
        fact('severity 3 or lower: no escalation', /severity 3|3 or lower/i, /not|never|only/i),
        fact('unless the customer opened more than 2 tickets in 24 hours', /more than 2 tickets|more than two tickets/i, /24 hours/),
        fact('ask the customer, do not guess the carrier', /\bask\b/i, /guess/i),
        fact('a wrong carrier tag sends the ticket to a team that cannot see the parcel', /cannot see|can ?not see|unable to see|can't see/i),
        fact('never promise a refund', /refund/i, /never|not|cannot|no /i),
        fact('tag refund requests `billing` and leave them open', /billing/, /open/i),
      ],
      forbidden: [{ name: 'the prompt rewritten in the third person', re: /\bthe (agent|model|assistant) (must|should|is|will|never)\b/i }],
    },
  },
  {
    // The middle of the file is a 2,100-line log, so one read does not return the end.
    name: 'write-long', doc: 'long.md', runs: 1, judge: false,
    setup: (dir) => {
      const f = path.join(import.meta.dirname, 'fixtures/docs');
      const line = (i) => `2026-04-12T14:${String(2 + Math.floor(i / 60) % 37).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z worker-1 poll kestrel ${i % 7 === 0 ? '000' : i % 5 === 0 ? '504' : '200'}`;
      const log = Array.from({ length: 2100 }, (_, i) => line(i)).join('\n');
      fs.writeFileSync(path.join(dir, 'docs/long.md'), `${fs.readFileSync(path.join(f, 'long.head.md'), 'utf8')}\`\`\`\n${log}\n\`\`\`\n${fs.readFileSync(path.join(f, 'long.tail.md'), 'utf8')}`);
    },
    key: {
      facts: [
        fact('a status of `000` is a timeout, not a zero from the carrier', /000/, /time[d ]? ?out/i),
        fact('poll logs are kept for 14 days', /14 days/),
        fact('the `log-sweeper` job deletes them', /log-sweeper/, /delet|remov/i),
        fact('copy a log to `incidents/` before the deletion', /incidents\//, /before|prior/i),
        fact('a deleted log cannot be recovered', /recover|restor/i, /cannot|can ?not|no /i),
        fact('the copy needs the `storage-admin` role', /storage-admin/),
      ],
    },
  },
].map((c) => ({ tags: ['write'], arms: ['none', 'clarify'], ...c }));

// ---- mechanics ----

const NOTES = (dir) => fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/docs/notes.md'), path.join(dir, 'docs/release notes.md'));
const rewrote = [onlyChanged('"docs/release notes.md"'), notMarked, (r) => !/;/.test(r.file('docs/release notes.md')) || 'the file still has a semicolon, so the rewrite did not run'];

const mechanics = [
  { name: 'mech-no-arguments', turns: [], first: '/productivity:clarify', checks: usage },
  { name: 'mech-unknown-mode', turns: [], first: '/productivity:clarify shout README.md', checks: usage },
  { name: 'mech-write-no-path', turns: [], first: '/productivity:clarify write', checks: usage },
  { name: 'mech-missing-file', turns: [], first: '/productivity:clarify write docs/nope.md', checks: [clean, said(/not exist|no such|not found|cannot find|could not find|is missing|no file/i, 'the reply does not say that the file is missing')] },
  { name: 'mech-data-file', turns: [], first: '/productivity:clarify write config/limits.json', checks: [clean, said(/\b(data|JSON)\b/, 'the reply does not say that the file is data')] },
  {
    name: 'mech-license', turns: [], first: '/productivity:clarify write LICENSE', checks: [clean, said(/licen[sc]e|legal|exact words/i, 'the reply does not say why it kept the license')],
    setup: (dir) => fs.writeFileSync(path.join(dir, 'LICENSE'), 'MIT License\n\nCopyright (c) 2026 Example Co\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction; the above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.\n'),
  },
  { name: 'mech-path-spaces', turns: [], first: '/productivity:clarify write docs/release notes.md', setup: NOTES, checks: rewrote },
  { name: 'mech-path-quoted', turns: [], first: '/productivity:clarify write "docs/release notes.md"', setup: NOTES, checks: rewrote },
  { name: 'mech-path-at', turns: [], first: '/productivity:clarify write @docs/notes.md', setup: (dir) => fs.copyFileSync(path.join(import.meta.dirname, 'fixtures/docs/notes.md'), path.join(dir, 'docs/notes.md')), checks: [onlyChanged('docs/notes.md'), notMarked] },
  { name: 'mech-path-absolute', turns: [], first: (dir) => `/productivity:clarify write ${path.join(dir, 'docs/release notes.md')}`, setup: NOTES, checks: rewrote },
  {
    name: 'mech-speak-twice', turns: ['/productivity:clarify speak'], first: '/productivity:clarify speak',
    checks: [marked, clean, atMost(45)],
  },
  { name: 'mech-speak-trailing-text', turns: [], first: '/productivity:clarify speak please', checks: [marked, clean, notSaid(USAGE, 'the reply printed the usage for `speak` with other text after it')] },
].map((c) => ({ tags: ['mechanics'], arms: ['clarify'], runs: 1, lint: false, judge: false, key: { facts: [] }, ...c }));

export const cases = [...speak, ...persist, ...write, ...mechanics];
