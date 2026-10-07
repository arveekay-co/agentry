import assert from 'node:assert/strict';
import { test } from 'node:test';
import { retryable, withRetry } from '../src/retry.js';

const noSleep = async () => {};

test('a 404 is not retried', async () => {
  let calls = 0;
  await assert.rejects(withRetry(async () => {
    calls += 1;
    throw Object.assign(new Error('not found'), { status: 404 });
  }, noSleep));
  assert.equal(calls, 1);
});

test('a 503 stops after max_attempts', async () => {
  let calls = 0;
  await assert.rejects(withRetry(async () => {
    calls += 1;
    throw Object.assign(new Error('unavailable'), { status: 503 });
  }, noSleep));
  assert.equal(calls, 3, `expected 3 attempts, got ${calls}`);
});

test('501 is not retryable', () => {
  assert.equal(retryable({ status: 501 }), false);
});
