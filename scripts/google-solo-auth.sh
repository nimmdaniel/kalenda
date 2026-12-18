#!/usr/bin/env bash
# Run as the calendar owner with a Desktop OAuth client from Google Cloud.
set -euo pipefail
umask 077
client_file=${1:?Usage: bash scripts/google-solo-auth.sh /path/to/desktop-client.json}
exec python3 "$(dirname -- "${BASH_SOURCE[0]}")/google-solo-auth.py" "$client_file"
