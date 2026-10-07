# parcel-tracker

Polls carrier APIs for the status of parcels and stores each status event.

## Layout

- `src/client.js`: sends one status request to a carrier, with the request timeout.
- `src/retry.js`: the retry loop that every carrier request runs through.
- `src/config.js`: loads `config/limits.json`.
- `config/limits.json`: the retry and timeout limits.
- `scripts/purge-cache.sh`: empties the label cache.
- `docs/incident-0412.md`: notes on the Kestrel outage of 2026-04-12.

## Tests

Run `node --test` from the repository root.
