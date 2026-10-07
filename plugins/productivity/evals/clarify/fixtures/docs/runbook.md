# Rotate the carrier API key

## Before you start

Confirmation that no sync is in progress should be obtained by running `tracker status` and checking that the output says `idle`; if it says `syncing` then you'll need to wait, which can take up to 15 minutes, and you shouldn't proceed until it has finished because a key change in the middle of a sync causes the remaining requests of that sync to fail.

## Steps

1. Generate a new key in the carrier portal, noting that the old key will remain valid for 24 hours after the new one has been generated, and then copy the new key, which is shown only once, into the `CARRIER_API_KEY` entry in `deploy/env.production`.
2. Restart the workers by running `tracker restart --graceful`, which restarts them one at a time and waits for in-flight requests to complete; the `--force` flag must not be used unless a worker has been unresponsive for more than 5 minutes, since a forced restart drops the in-flight requests of that worker.
3. Verification is done by running `tracker health` and checking that `auth: ok` is displayed for each of the 3 workers; if any worker shows `auth: failed`, it is still utilizing the old environment and needs to be restarted again.

## Revoking the old key

The old key should only be revoked in the portal after all 3 workers have been restarted and are showing `auth: ok`, because revoking it prior to that will cause the polls of the workers that have not yet restarted to fail; failed polls are retried automatically, but only for 1 hour, after which the affected parcels are marked `stale` and aren't polled again until someone runs `tracker requeue --stale` manually.
