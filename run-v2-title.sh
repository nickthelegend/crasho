#!/usr/bin/env bash
# Round 5: game on backend v2 + opening (logo, title screen, animations). Same Codex session as rounds 1-4.
# The session's own workspace is the main checkout, so this worktree (and the linked node_modules) are added as
# writable roots. Usage: ./run-v2-title.sh [prompt file] [log name]
set -u
cd "$(dirname "$0")"
P="${1:-prompts/07-v2-online-title.md}" N="${2:-07-v2-online-title}"
SID=$(grep -m1 -oE "session id: [0-9a-f-]{36}" logs/01-design.log | awk "{print \$3}")
HERE="$PWD" MAIN="$(cd ../scappa && pwd)"
ROOTS="[\"$HERE\",\"$MAIN/game/node_modules\",\"$MAIN/backend/node_modules\"]"
COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true -c "sandbox_workspace_write.writable_roots=$ROOTS" --skip-git-repo-check)
codex exec resume "${COMMON[@]}" -o "logs/$N.out.md" "$SID" "$(cat "$P")" </dev/null > "logs/$N.log" 2>&1
rc=$?; echo "$N exit $rc"; [ $rc -eq 0 ] && touch "logs/$N.done"
