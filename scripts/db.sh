#!/usr/bin/env bash
# Private PostgreSQL for local development. Needs no root and does not touch the system cluster.
# Usage: scripts/db.sh start | stop | status
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
data="$root/.pgdata"
port="${DB_PORT:-5433}"
bin="${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)}"

case "${1:-}" in
  start)
    if [ ! -d "$data" ]; then
      "$bin/initdb" -D "$data" -U app -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
    fi
    if ! "$bin/pg_ctl" -D "$data" status >/dev/null; then
      # Listens on this machine only.
      "$bin/pg_ctl" -D "$data" -l "$data/server.log" -w \
        -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories=$data" start >/dev/null
    fi
    if ! "$bin/psql" -h 127.0.0.1 -p "$port" -U app -d postgres -tAc \
      "select 1 from pg_database where datname='aicontractor'" | grep -q 1; then
      "$bin/createdb" -h 127.0.0.1 -p "$port" -U app aicontractor
    fi
    echo "Database ready: postgres://app@127.0.0.1:$port/aicontractor"
    ;;
  stop) "$bin/pg_ctl" -D "$data" -m fast stop ;;
  status) "$bin/pg_ctl" -D "$data" status ;;
  *) echo "Usage: scripts/db.sh start | stop | status" >&2; exit 1 ;;
esac
