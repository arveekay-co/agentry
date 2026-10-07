# Incident 0412

On 2026-04-12, from 14:02 to 14:39 UTC, status updates stopped for Kestrel parcels. 1,840 parcels
were affected. Parcels of the other carriers were not affected.

## Cause

Not confirmed. The suspected cause is a stale DNS entry for the Kestrel API host after Kestrel moved the
host that morning. The resolver logs for the window were rotated out before anyone read them, so
the suspicion cannot be checked.

Ruled out: our own deploy at 13:50. It was rolled back at 14:10 and the failures continued.

## Measurements

During the window, the p99 latency of Kestrel requests was 6,200 ms. The request timeout is 5,000 ms
(`timeout_ms` in `config/limits.json`), and it applies to every carrier.

## Follow-up

- Keep resolver logs for 7 days. Open, no owner.
