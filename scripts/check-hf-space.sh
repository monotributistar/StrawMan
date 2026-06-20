#!/usr/bin/env bash
# check-hf-space.sh — Verify f5-tts-spanish Space status
set -euo pipefail

: "${HF_TOKEN:?HF_TOKEN not set. Export it first: export HF_TOKEN=hf_...}"

SPACE="monotributistar/f5-tts-spanish"
API="https://huggingface.co/api/spaces/${SPACE}"

echo "Checking ${SPACE}..."
STATUS=$(curl -s -H "Authorization: Bearer ${HF_TOKEN}" "${API}" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('runtime',{}).get('stage','UNKNOWN'))" 2>/dev/null || echo "ERROR")

case "${STATUS}" in
  RUNNING)
    echo "✅ Space is RUNNING"
    ;;
  BUILDING|STARTING)
    echo "⏳ Space is ${STATUS} — wait a moment"
    ;;
  SLEEPING|PAUSED)
    echo "😴 Space is ${STATUS} — first request will cold-start (~15s)"
    ;;
  *)
    echo "❌ Space status: ${STATUS}"
    echo "   Check: https://huggingface.co/spaces/${SPACE}"
    exit 1
    ;;
esac
