# Sync overview

## How the sync runs

The sync, which is initiated by the scheduler every 15 minutes, leverages the carrier polling module in order to retrieve status updates, but it is only parcels that have not been marked as delivered within the last 30 days that get polled, due to the fact that polling of older delivered parcels was found to be a waste of the request budget; parcels delivered more than 30 days ago are therefore skipped entirely.

Rate limiting is enforced at 600 requests per minute per carrier, and it's important to note that this budget is shared across all of the workers rather than being per worker, so in the event that the limit is reached a worker doesn't drop the request but instead waits until the start of the next one-minute window before continuing, which means a large backlog results in slower sync completion and not in lost updates.

## Storage

Status events are persisted in an append-only fashion to the `events` table and are never updated in place or deleted; the current status of a parcel isn't stored anywhere but is derived, at read time, by the `latest_event` view, which utilizes the event timestamp supplied by the carrier (not the time at which we received the event) to determine ordering.

## Scaling

Up to 3 workers may be run concurrently without any additional configuration being necessary; running more than 3 workers will cause duplicate polls unless `LEASE_ENABLED=true` has been set, in which case each worker acquires a lease on a carrier shard prior to polling it, and the lease expires automatically after 90 seconds if it is not renewed.
