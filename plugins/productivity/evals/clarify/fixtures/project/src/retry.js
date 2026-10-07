import { limits } from './config.js';

// True for a failure that another attempt can fix: a timeout, a reset connection, or a 5xx
// status. 501 means the carrier does not support the call, so another attempt cannot help.
export function retryable(error) {
  if (error.code === 'ETIMEDOUT' || error.code === 'ECONNRESET') return true;
  return error.status >= 500 && error.status !== 501;
}

// Run `request` until it succeeds, fails for good, or uses up limits.max_attempts.
export async function withRetry(request, sleep = (ms) => new Promise((done) => setTimeout(done, ms))) {
  let attempt = 0;
  for (;;) {
    attempt += 1;
    try {
      return await request(attempt);
    } catch (error) {
      if (!retryable(error) || attempt >= limits.max_attempts) throw error;
      await sleep(Math.min(limits.base_delay_ms * 2 ** (attempt - 1), limits.max_delay_ms));
    }
  }
}
