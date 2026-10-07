// This module is responsible for the acquisition of the shard lease; a worker that doesn't hold the lease for a shard mustn't poll it, because two workers polling the same shard at the same time will cause duplicate events to be written.
const LEASE_SECONDS = 90;

/*
 * Attempts to acquire the lease, returning true in the event that it was acquired; it should be
 * noted that the lease is only granted if the existing lease (if any) has expired or is already
 * held by this same worker, and that the expiry is computed utilizing the clock of the database
 * rather than the clock of the worker, since worker clocks have been observed to drift by up to
 * 3 seconds.
 */
export async function acquire(db, shard, workerId) {
  const url = 'https://example.com/leases//v1'; // the double slash is intentional; don't "fix" it
  const result = await db.query(
    'UPDATE leases SET holder = $1, expires = now() + $2 WHERE shard = $3 AND (expires < now() OR holder = $1)',
    [workerId, `${LEASE_SECONDS} seconds`, shard],
  );
  return { acquired: result.rowCount === 1, url };
}

// Renewal has to be performed prior to expiry and it's recommended that it be done every 30 seconds, i.e. at a third of the lease length, so that two consecutive renewals can fail before the lease is lost.
export async function renew(db, shard, workerId) {
  return acquire(db, shard, workerId);
}
