#!/bin/bash
# Redémarrage du dev server Next.js SANS bun install, SANS db:push, SANS mini-services.
# Variante minimale de dev.sh destinée aux interventions à chaud — ne touche ni aux
# dépendances (node_modules intact) ni aux bases de données (red lines propriétaire).
# Lancé comme start.sh le fait : sudo -u z bash .zscripts/dev-restart.sh &
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

cd "$PROJECT_DIR"

wait_for_service() {
    local host="$1"
    local port="$2"
    local service_name="$3"
    local max_attempts="${4:-90}"
    local attempt=1
    while [ "$attempt" -le "$max_attempts" ]; do
        if curl -s --connect-timeout 2 --max-time 5 "http://$host:$port" >/dev/null 2>&1; then
            echo "$service_name is ready!"
            return 0
        fi
        sleep 1
        attempt=$((attempt + 1))
    done
    echo "ERROR: $service_name failed to start within $((max_attempts)) seconds"
    return 1
}

echo "[dev-restart] Starting Next.js dev server (no install, no db:push)..."
bun run dev >> /home/z/my-project/dev.log 2>&1 &
DEV_PID=$!
echo "[dev-restart] bun run dev PID: $DEV_PID"
disown "$DEV_PID" 2>/dev/null || true

wait_for_service "localhost" "3000" "Next.js dev server" || exit 1

echo "[dev-restart] Dev server is running in background (PID: $DEV_PID)."
