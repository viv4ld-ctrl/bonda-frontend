#!/usr/bin/env bash
# Frontend prod rebuild + restart.
# 매번 손으로 kill/build/start 하지 말고 이거 한 번 돌리면 됨.
#
# Usage:
#   scripts/restart.sh          # 평시
#   scripts/restart.sh --skip-build   # 빌드 건너뛰고 재기동만
set -euo pipefail

cd "$(dirname "$0")/.."

SKIP_BUILD=0
for arg in "$@"; do
    case "$arg" in
        --skip-build) SKIP_BUILD=1 ;;
    esac
done

# 1) 기존 next-server / next start 다 죽이기
echo "→ killing existing next processes…"
PIDS=$(pgrep -f "next-server|next start" || true)
if [[ -n "$PIDS" ]]; then
    echo "  killing: $PIDS"
    kill $PIDS 2>/dev/null || true
    # 포트 풀릴 때까지 대기 (최대 5s)
    for i in 1 2 3 4 5; do
        if ! ss -tln 2>/dev/null | grep -q ':3000 '; then break; fi
        sleep 1
    done
fi

# 2) 빌드
if [[ $SKIP_BUILD -eq 0 ]]; then
    echo "→ building…"
    npm run build 2>&1 | tail -3
fi

# 3) 재기동 (백그라운드)
LOG=/tmp/next-prod.log
echo "→ starting → $LOG"
nohup npm run start -- --hostname 0.0.0.0 > "$LOG" 2>&1 &
PID=$!
echo "  pid=$PID"

# 4) ready 대기
for i in $(seq 1 30); do
    if curl -sf http://localhost:3000 -o /dev/null 2>/dev/null; then
        echo "✓ ready · http://localhost:3000"
        exit 0
    fi
    sleep 1
done

echo "⚠  not ready after 30s, check $LOG"
tail -20 "$LOG"
exit 1
