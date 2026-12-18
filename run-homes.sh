#!/usr/bin/env bash
# Round 4: 3-floor homes, bear-candle lava wave, green-candle roofs (same Codex session as rounds 1-2).
set -u
cd "$(dirname "$0")"
SID=$(grep -m1 -oE "session id: [0-9a-f-]{36}" logs/01-design.log | awk "{print \$3}")
COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true --skip-git-repo-check)
codex exec resume "${COMMON[@]}" -o logs/06-homes-lava.out.md "$SID" "$(cat prompts/06-homes-lava.md)" </dev/null > logs/06-homes-lava.log 2>&1
rc=$?; echo "06-homes-lava exit $rc"; [ $rc -eq 0 ] && touch logs/06-homes-lava.done
