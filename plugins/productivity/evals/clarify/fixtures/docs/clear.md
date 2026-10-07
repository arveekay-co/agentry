# Label cache

The tracker stores each shipping label in the label cache. A cached label needs no request to the
carrier.

## Location

The cache is in `$CACHE_DIR/labels`. The default value of `CACHE_DIR` is `.cache`.

## Size

Each label uses about 40 KB. The cache has no size limit. Check the disk use each month.

## Empty the cache

1. Stop the workers with `tracker stop`.
2. Run `scripts/purge-cache.sh` from the repository root.
3. Start the workers with `tracker start`.

If you empty the cache, the tracker fetches each label again. The carrier bills $0.05 for each
label fetch.
