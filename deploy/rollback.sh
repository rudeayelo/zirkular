#!/usr/bin/env bash
# Swap back to bin/zirkular.prev, restart, check health, report the SHA now running.
#   deploy/rollback.sh [prod|pre|test]     (default prod)
# The binary being replaced becomes the new .prev, so a second rollback rolls forward again.
set -euo pipefail
cd "$(dirname "$0")/.."
. deploy/lib.sh
load_env "${1:-prod}"

if swap_back; then
  echo "rolled back $env: sha $running_sha healthy on 127.0.0.1:$port ($health_body)"
else
  echo "ERROR: $env is not healthy after the swap (sha ${running_sha:-?}; last: $health_body). Check: journalctl --user -u $name.service" >&2
  exit 1
fi
