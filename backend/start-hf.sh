#!/usr/bin/env bash
set -euo pipefail

export BROKER_URL="${BROKER_URL:-redis://127.0.0.1:6379/0}"

redis-server \
    --bind 127.0.0.1 \
    --port 6379 \
    --dir /tmp \
    --save "" \
    --appendonly no \
    --daemonize yes

redis_ready=0
for _ in $(seq 1 30); do
    if [ "$(redis-cli -h 127.0.0.1 -p 6379 ping 2>/dev/null || true)" = "PONG" ]; then
        redis_ready=1
        break
    fi
    sleep 0.2
done

if [ "$redis_ready" -ne 1 ]; then
    echo "Redis failed to become ready on 127.0.0.1:6379" >&2
    exit 1
fi

/app/.venv/bin/alembic upgrade head

/app/.venv/bin/celery -A app.celery_app worker --loglevel=info --concurrency=1 &
celery_pid=$!

/app/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 7860 &
uvicorn_pid=$!

cleanup() {
    kill -TERM "$celery_pid" "$uvicorn_pid" 2>/dev/null || true
    wait "$celery_pid" "$uvicorn_pid" 2>/dev/null || true
}
trap cleanup TERM INT

wait -n "$celery_pid" "$uvicorn_pid"
exit_code=$?
cleanup
exit "$exit_code"
