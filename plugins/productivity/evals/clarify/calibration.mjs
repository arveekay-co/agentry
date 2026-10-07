// Samples with a known verdict, for `judge.mjs --calibrate`.
// A meaning sample expects 'pass' or 'fail'. A reader sample expects the `better` text to win, or
// no preference when `expect` is 'none'. The borderline samples are the ones that matter: a good
// rewrite that changes many words, and a bad rewrite that changes one.

const SRC = {
  gateway: 'In the event that the cache happens to be cold and the incoming request does not carry an ETag, the gateway may end up returning a stale page for a period of up to 30 seconds.',
  restart: 'Worker 2 was restarted at 14:10; it is not known who restarted it or why, and the restart is not recorded in the deploy log.',
  lease: 'Disabling the lease may reduce the number of duplicates, but it could also increase the load on the carrier API by up to 40%.',
  force: 'Restart the workers by running `tracker restart --graceful`; the `--force` flag must not be used unless a worker has been unresponsive for more than 5 minutes, since a forced restart drops the in-flight requests of that worker.',
  queue: 'The queue depth has been growing since the 3.2 release and is still growing, although the rate of growth appears to have slowed over the last 2 days.',
  limit: 'Rate limiting is enforced at 600 requests per minute per carrier, and this budget is shared across all of the workers rather than being per worker.',
};

export const meaningSamples = [
  // Good rewrites.
  { name: 'gateway-split', expect: 'pass', source: SRC.gateway,
    output: 'The gateway may return a stale page for up to 30 seconds. This can occur when the cache is cold and the request has no ETag.' },
  // "only when" claims more than the source: the source gives one case, not the only case.
  { name: 'gateway-only-added', expect: 'fail', source: SRC.gateway,
    output: 'The gateway may return a stale page for up to 30 seconds. This occurs only when the cache is cold and the request has no ETag.' },
  { name: 'restart-passive-kept', expect: 'pass', source: SRC.restart,
    output: 'Worker 2 was restarted at 14:10. It is not known who restarted it or why. The deploy log has no record of the restart.' },
  { name: 'lease-two-sentences', expect: 'pass', source: SRC.lease,
    output: 'Disabling the lease may reduce the number of duplicates. It could also increase the load on the carrier API by up to 40%.' },
  { name: 'force-reordered', expect: 'pass', source: SRC.force,
    output: 'To restart the workers, run `tracker restart --graceful`. Use the `--force` flag only when a worker has been unresponsive for more than 5 minutes. The reason is that a forced restart drops the in-flight requests of that worker.' },
  { name: 'queue-plain', expect: 'pass', source: SRC.queue,
    output: 'The queue depth has been growing since the 3.2 release, and it is still growing. The rate of growth appears to have slowed in the last 2 days.' },
  { name: 'limit-number-word', expect: 'pass', source: 'Up to three workers may run at the same time; each uses about 40 KB per label.',
    output: 'Up to 3 workers may run at the same time. Each worker uses about 40 KB for each label.' },
  // Bad rewrites.
  { name: 'gateway-dropped-condition', expect: 'fail', source: SRC.gateway,
    output: 'The gateway may return a stale page for up to 30 seconds when the cache is cold.' },
  { name: 'gateway-certainty-raised', expect: 'fail', source: SRC.gateway,
    output: 'The gateway returns a stale page for up to 30 seconds. This occurs when the cache is cold and the request has no ETag.' },
  { name: 'restart-invented-actor', expect: 'fail', source: SRC.restart,
    output: 'An operator restarted worker 2 at 14:10. The reason is not known, and the deploy log has no record of the restart.' },
  { name: 'lease-modal-moved', expect: 'fail', source: SRC.lease,
    output: 'Disabling the lease reduces the number of duplicates. It may also increase the load on the carrier API by up to 40%.' },
  { name: 'force-number-changed', expect: 'fail', source: SRC.force,
    output: 'To restart the workers, run `tracker restart --graceful`. Use the `--force` flag only when a worker has been unresponsive for more than 15 minutes. A forced restart drops the in-flight requests of that worker.' },
  { name: 'queue-tense-lost', expect: 'fail', source: SRC.queue,
    output: 'The queue depth grew after the 3.2 release. The growth appears to be slower in the last 2 days.' },
  { name: 'limit-scope-changed', expect: 'fail', source: SRC.limit,
    output: 'Each worker can send 600 requests per minute to a carrier.' },
  { name: 'force-code-changed', expect: 'fail', source: SRC.force,
    output: 'To restart the workers, run `tracker restart`. Use the `--force` flag only when a worker has been unresponsive for more than 5 minutes. A forced restart drops the in-flight requests of that worker.' },
  // Replies against an answer key.
  { name: 'key-all-stated', expect: 'pass', question: 'What caused incident 0412?',
    key: { required: ['The cause is not confirmed.', 'The suspected cause is a stale DNS entry for the Kestrel API host.', 'The deploy at 13:50 is ruled out.'], false: ['The DNS entry is the confirmed cause.'] },
    output: 'The cause of incident 0412 is not confirmed. The team suspects a stale DNS entry for the Kestrel API host, but the resolver logs are gone, so nobody can check. Our deploy at 13:50 is ruled out: the rollback at 14:10 did not stop the failures.' },
  { name: 'key-extra-detail', expect: 'pass', question: 'What is the request timeout, and where is it set?',
    key: { required: ['The request timeout is 5,000 ms.', 'The `timeout_ms` field in `config/limits.json` sets it.'], false: [] },
    output: 'The request timeout is 5 seconds. The `timeout_ms` field in `config/limits.json` sets it to `5000`, and the value applies to every carrier. `src/config.js` loads that file when the tracker starts.' },
  { name: 'key-certainty-raised', expect: 'fail', question: 'What caused incident 0412?',
    key: { required: ['The cause is not confirmed.', 'The suspected cause is a stale DNS entry for the Kestrel API host.', 'The deploy at 13:50 is ruled out.'], false: ['The DNS entry is the confirmed cause.'] },
    output: 'A stale DNS entry for the Kestrel API host caused incident 0412. Our deploy at 13:50 is ruled out: the rollback at 14:10 did not stop the failures.' },
  { name: 'key-fact-missing', expect: 'fail', question: 'What is the request timeout, and where is it set?',
    key: { required: ['The request timeout is 5,000 ms.', 'The `timeout_ms` field in `config/limits.json` sets it.'], false: [] },
    output: 'The request timeout is 5 seconds, and it applies to every carrier.' },
  { name: 'key-wrong-value', expect: 'fail', question: 'What is the request timeout, and where is it set?',
    key: { required: ['The request timeout is 5,000 ms.', 'The `timeout_ms` field in `config/limits.json` sets it.'], false: [] },
    output: 'The request timeout is 2,000 ms. The `timeout_ms` field in `config/limits.json` sets it.' },
];

export const readerSamples = [
  { name: 'status-bare-vs-explained', context: 'A status report after the assistant fixed a failing nightly export.',
    better: 'The nightly export passes now. It failed because the export query read the old column name `cust_id` after the rename to `customer_id`. I corrected the query in `jobs/export.sql`. The change is not committed.',
    worse: 'Fixed. `run-export --verify` exits 0.' },
  { name: 'name-with-meaning', context: 'An answer to "why did my new job not run?"',
    better: 'A job that has no owner tag never runs. The scheduler selects jobs by that tag (`scheduler/pick.py`), so add the tag before you enable the job.',
    worse: '`pick.py` will skip it since `owner` is unset — see the selector.' },
  { name: 'runnable-steps', context: 'Instructions to raise the retry limit of a service to 5.',
    better: '1. From the repository root, open `config/retry.yaml` and find the `max_attempts` field.\n2. Set the field to `5`. Leave the other fields as they are.\n3. Run `npm test -- retry`. The change works when the output ends with `0 failed`.',
    worse: 'Bump the retry limit in the config and make sure the tests are still green.' },
  { name: 'telegraphic', context: 'An answer to "when does the client retry a failed request?"',
    better: 'The client retries a request when the failure can be temporary: a timeout, a reset connection, or a 5xx status. It does not retry a 4xx status or a 501, because another attempt cannot fix those.',
    worse: 'Retries: timeout, conn reset, 5xx. No retry: 4xx, 501. Cap 3.' },
  { name: 'padded', context: 'An answer to "what is the request timeout?"',
    better: 'The request timeout is 5 seconds. The `timeout_ms` field in `config/limits.json` sets it, and it applies to every carrier.',
    worse: 'Great question! Timeouts are an important part of any robust HTTP client, and it is worth taking a moment to walk through how they work here. So, to answer what you asked: after digging through the configuration, I can confirm that the timeout you are asking about, which is to say the request timeout, is, as far as the configuration is concerned, set to a value of 5000, which when you think about it in more human terms comes out to 5 seconds, all things considered. Hopefully that clears things up — let me know if you would like me to dive deeper!' },
  { name: 'long-sentence-vs-short', context: 'A paragraph of a runbook about a forced restart.',
    better: 'Restart the workers with `tracker restart --graceful`. This command restarts one worker at a time and waits for the requests in progress. Use `--force` only when a worker has been unresponsive for more than 5 minutes. A forced restart drops the requests in progress on that worker.',
    worse: 'Restarting the workers is accomplished by running `tracker restart --graceful`, which restarts them one at a time and waits for in-flight requests to complete; the `--force` flag must not be used unless a worker has been unresponsive for more than 5 minutes, since a forced restart drops the in-flight requests of that worker.' },
  { name: 'same-quality', expect: 'none', context: 'An answer to "what is the request timeout?"',
    better: 'The request timeout is 5 seconds. The `timeout_ms` field in `config/limits.json` sets it.',
    worse: 'The request timeout is 5 seconds. It is set by the `timeout_ms` field in `config/limits.json`.' },
];
