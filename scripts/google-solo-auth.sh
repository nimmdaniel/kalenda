#!/usr/bin/env bash
# Run as the calendar owner after downloading a Desktop OAuth client from Google Cloud.
set -euo pipefail
umask 077

client_file=${1:?Usage: bash scripts/google-solo-auth.sh /path/to/desktop-client.json}
test -r "$client_file"
credentials="$HOME/.env/kalenda-google.env"
if [[ -e "$credentials" ]]; then
  printf '%s\n' "OAuth-Datei existiert bereits: $credentials" >&2
  exit 1
fi

oauth_dir=$(mktemp -d)
trap 'rm -rf -- "$oauth_dir"' EXIT
base='https://www.googleapis.com/auth'
CLOUDSDK_CONFIG="$oauth_dir" gcloud auth application-default login \
  --client-id-file="$client_file" \
  --scopes="$base/calendar.freebusy,$base/calendar.events.owned,$base/gmail.send"

python3 - "$oauth_dir/application_default_credentials.json" "$credentials" <<'PY'
import json
from pathlib import Path
import shlex
import sys

source = json.loads(Path(sys.argv[1]).read_text())
output = Path(sys.argv[2])
keys = ("CLIENT_ID", "CLIENT_SECRET", "REFRESH_TOKEN")
values = {key: source.get(key.lower()) for key in keys}
if not all(values.values()):
    raise SystemExit("Google hat keine vollständigen Offline-Zugangsdaten geliefert.")
output.parent.mkdir(mode=0o700, exist_ok=True)
with output.open("x") as credentials:
    for key, value in values.items():
        credentials.write(f"KALENDA_GOOGLE_{key}={shlex.quote(value)}\n")
print(f"Kalenda-OAuth gespeichert unter {output}")
PY
