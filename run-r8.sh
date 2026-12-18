#!/usr/bin/env bash
# Round 8: a fresh Astra 6.3 session (the round-1 session is busy with the logo) on the game.
set -u
cd "$(dirname "$0")"
P="${1:-prompts/18-game-round8.md}" N="${2:-18-game-round8}"
HERE="$PWD" MAIN="$(cd ../scappa && pwd)"
ROOTS="[\"$HERE\",\"$MAIN/game/node_modules\",\"$MAIN/backend/node_modules\"]"
codex exec -m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true -c "sandbox_workspace_write.writable_roots=$ROOTS" --skip-git-repo-check -C "$HERE" -o "logs/$N.out.md" "$(cat "$P")" </dev/null > "logs/$N.log" 2>&1
rc=$?; echo "$N exit $rc"; [ $rc -eq 0 ] && touch "logs/$N.done"
