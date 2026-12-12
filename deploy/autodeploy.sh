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
[ "$new" = "$(cat "$APP/.deployed" 2>/dev/null || true)" ] && exit 0

curl -fsS -m 20 -H 'Accept: application/vnd.github+json' \
  "https://api.github.com/repos/$REPO/commits/$new/check-runs" | python3 -c '
import json, sys
runs = {r["name"]: r["conclusion"] for r in json.load(sys.stdin).get("check_runs", [])}
sys.exit(0 if all(runs.get(n) == "success" for n in ("test", "backend", "web")) else 1)
' || { echo "$new: tests not passed (yet)"; exit 0; }

git -C "$SRC" reset -q --hard "$new"
proxy=$(cat "$APP/deploy/Caddyfile" 2>/dev/null || true)
for part in backend apps/voice deploy; do
  mkdir -p "$APP/$part"
  rsync -a --delete --exclude node_modules --exclude '.env*' "$SRC/$part/" "$APP/$part/"
done
cp "$SRC/docker-compose.yml" "$SRC/.dockerignore" "$APP/"

cd "$APP"
dc() { docker compose --env-file deploy/.env "$@"; }
dc build -q

# A restart ends live calls, so wait for the next run if there is one.
calls=$(dc exec -T voice curl -fsS -m 5 http://127.0.0.1:8000/busy 2>/dev/null || true)
case "$calls" in
  "" | *'"calls": 0'* | *'"calls":0'*) ;;
  *) echo "$new: a call is live, waiting"; exit 0 ;;
esac

dc up -d
# The proxy only reads its file when it starts.
[ "$proxy" = "$(cat deploy/Caddyfile)" ] || dc up -d --force-recreate caddy
for _ in $(seq 1 "$TRIES"); do
  [ "$(dc ps --format '{{.Health}}' | grep -c '^healthy')" -ge 2 ] && break
  sleep 10
done
echo "$new" > .deployed
echo "$new: deployed"
docker image prune -f >/dev/null
