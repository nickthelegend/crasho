#!/usr/bin/env bash
# Round 3: Astra 6.3 wires the game client to the MagicBlock backend (same Codex session as rounds 1-2).
set -u
cd "$(dirname "$0")"
SID=$(grep -m1 -oE "session id: [0-9a-f-]{36}" logs/01-design.log | awk "{print \$3}")
COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true --skip-git-repo-check)
codex exec resume "${COMMON[@]}" -o logs/05-online.out.md "$SID" "$(cat prompts/05-online.md)" </dev/null > logs/05-online.log 2>&1
rc=$?; echo "05-online exit $rc"; [ $rc -eq 0 ] && touch logs/05-online.done
