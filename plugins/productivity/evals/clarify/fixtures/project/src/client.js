import { limits } from './config.js';
import { withRetry } from './retry.js';

// Fetch the status of one parcel. `carrier.send` is the transport of that carrier. It gives up
// after `timeoutMs` and reports the timeout as an error with the code ETIMEDOUT.
export function fetchStatus(carrier, parcelId) {
  return withRetry(() => carrier.send(parcelId, { timeoutMs: limits.timeout_ms }));
}
