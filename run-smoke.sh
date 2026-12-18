#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
private_password=$(python3 -c 'import secrets; print(secrets.token_hex(24))')
test_port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
test_dir=$(mktemp -d /tmp/kalenda-ordinatio-db.XXXXXX)
test_db="$test_dir/data"
cleanup() {
  if ! test -f "$test_db/postmaster.pid" || pg_ctl -D "$test_db" -m fast stop >/dev/null; then
    rm -rf -- "$test_dir"
  fi
}
trap cleanup EXIT
initdb -D "$test_db" --no-locale --encoding=UTF8 --auth=scram-sha-256 --username=kalenda_test --pwfile=<(printf '%s\n' "$private_password") >/dev/null
pg_ctl -D "$test_db" -l "$test_db/server.log" -o "-h 127.0.0.1 -p $test_port -k $test_dir" -w start >/dev/null
export DATABASE_URL="postgresql://kalenda_test:$private_password@127.0.0.1:$test_port/postgres"
unset private_password
if [[ "${1:-}" == "--gym-check" ]]; then
  export DATABASE_URL="$DATABASE_URL?schema=ordinatio"
fi
prisma_config=node_modules/@ordinatio/scheduling/prisma.config.ts
node_modules/.bin/prisma generate --config "$prisma_config"
node_modules/.bin/prisma migrate deploy --config "$prisma_config"
if [[ "${1:-}" == "--gym-check" ]]; then
  node gym-check/smoke.mjs
else
  node smoke.mjs
fi
