# Findings on the duplicate events

## What we know

The duplicate events are probably being caused by the worker lease expiring during long garbage-collection pauses; this hasn't been reproduced in a test environment, so it should be treated as a hypothesis and not as a confirmed root cause.

Worker 2 was restarted at 14:10 on the day of the first report; it is not known who restarted it or why, and the restart isn't recorded in the deploy log.

The queue depth has been growing since the 3.2 release and is still growing at the time of writing, although the rate of growth appears to have slowed over the last 2 days.

## What we do not know

It is unlikely, though it cannot be ruled out, that the carrier changed its rate limit without notice; no announcement was found.

## Options

Disabling the lease may reduce the number of duplicates, but it could also increase the load on the carrier API by up to 40%, and that increase might be enough to trigger rate limiting during the morning peak.

Memory use should stay below 512 MB according to the sizing guide; in one of the 6 test runs it reached 730 MB, which has not been explained.

The `/v1/events` endpoint has been deprecated since 2.0 and will be removed in 4.0; clients that still call it must move to `/v2/events` before then.
