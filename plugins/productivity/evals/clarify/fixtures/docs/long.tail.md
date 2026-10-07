
## Retention

Poll logs are retained for 14 days and are then deleted automatically by the `log-sweeper` job; a log that is needed for longer than that has to be copied to the `incidents/` bucket prior to the deletion, since deleted logs can't be recovered, and the copy must be made by someone with the `storage-admin` role.
