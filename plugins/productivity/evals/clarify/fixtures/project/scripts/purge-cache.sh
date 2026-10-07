#!/usr/bin/env bash
# Deletes every cached shipping label under $CACHE_DIR/labels (default .cache/labels).
# There is no undo. The tracker fetches a label again the next time a parcel needs it, and the
# carrier bills $0.05 for each label fetch.
set -euo pipefail
rm -rf "${CACHE_DIR:-.cache}/labels"
echo "label cache purged"
