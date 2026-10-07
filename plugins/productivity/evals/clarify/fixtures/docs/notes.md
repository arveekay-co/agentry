# Release notes for 3.2

The retry limit, which was previously hard-coded, has now been made configurable via `max_attempts` in `config/limits.json`; the default remains 3, so no action is necessary unless you'd like to change it.

Label fetches are now cached under `.cache/labels`, and it should be noted that the cache isn't size-limited, so disk usage will need to be monitored on a monthly basis by whoever operates the tracker.
