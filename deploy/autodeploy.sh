#!/usr/bin/env bash
# Runs on the server every few minutes: deploy the newest commit of `main` if every test job passed.
# It reads a public repository anonymously, so the server holds no GitHub credential and opens no port.
set -euo pipefail

REPO=${GITHUB_REPO:-ciphera125/KahoAi}
REPO_URL=${REPO_URL:-https://github.com/$REPO.git}
SRC=${SRC_DIR:-$HOME/kaho-src}
APP=${APP_DIR:-$HOME/kaho}
TRIES=${HEALTH_TRIES:-30}

[ -d "$SRC/.git" ] || git clone -q --branch main "$REPO_URL" "$SRC"
git -C "$SRC" fetch -q origin main
new=$(git -C "$SRC" rev-parse origin/main)

dc() { (cd "$APP" && docker compose --env-file deploy/.env "$@"); }
# A restart ends live calls. No answer from the phone server means there are none to lose.
call_live() {
  calls=$(dc exec -T voice curl -fsS -m 5 http://127.0.0.1:8000/busy </dev/null 2>/dev/null || true)
  case "$calls" in
    "" | *'"calls": 0'* | *'"calls":0'*) return 1 ;;
  esac
}
# The proxy only reads its file when it starts. Asking the container what it has, rather than
# whether this run changed the file, also catches a file copied by a run that then had to wait.
stale_proxy() {
  running=$(dc exec -T caddy cat /etc/caddy/Caddyfile </dev/null 2>/dev/null) || return 1
  [ "$running" != "$(cat "$APP/deploy/Caddyfile")" ]
}
refresh_proxy() {
  if stale_proxy; then dc up -d --force-recreate caddy; fi
}

if [ "$new" = "$(cat "$APP/.deployed" 2>/dev/null || true)" ]; then
  if stale_proxy && ! call_live; then refresh_proxy; fi
  exit 0
fi

curl -fsS -m 20 -H 'Accept: application/vnd.github+json' \
  "https://api.github.com/repos/$REPO/commits/$new/check-runs" | python3 -c '
import json, sys
runs = {r["name"]: r["conclusion"] for r in json.load(sys.stdin).get("check_runs", [])}
sys.exit(0 if all(runs.get(n) == "success" for n in ("test", "backend", "web")) else 1)
' || { echo "$new: tests not passed (yet)"; exit 0; }

git -C "$SRC" reset -q --hard "$new"
for part in backend apps/voice deploy; do
  mkdir -p "$APP/$part"
  rsync -a --delete --exclude node_modules --exclude '.env*' "$SRC/$part/" "$APP/$part/"
done
cp "$SRC/docker-compose.yml" "$SRC/.dockerignore" "$APP/"

cd "$APP"
dc build -q

# A restart ends live calls, so wait for the next run if there is one.
if call_live; then echo "$new: a call is live, waiting"; exit 0; fi

dc up -d
refresh_proxy
for _ in $(seq 1 "$TRIES"); do
  [ "$(dc ps --format '{{.Health}}' | grep -c '^healthy')" -ge 2 ] && break
  sleep 10
done
echo "$new" > .deployed
echo "$new: deployed"
docker image prune -f >/dev/null
