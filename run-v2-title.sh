#!/usr/bin/env bash
# Round 5: game on backend v2 + opening (logo, title screen, animations). Same Codex session as rounds 1-4.
set -u
cd "$(dirname "$0")"
SID=$(grep -m1 -oE "session id: [0-9a-f-]{36}" logs/01-design.log | awk "{print \$3}")
COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true --skip-git-repo-check)
codex exec resume "${COMMON[@]}" -o logs/07-v2-online-title.out.md "$SID" "$(cat prompts/07-v2-online-title.md)" </dev/null > logs/07-v2-online-title.log 2>&1
rc=$?; echo "07-v2-online-title exit $rc"; [ $rc -eq 0 ] && touch logs/07-v2-online-title.done
