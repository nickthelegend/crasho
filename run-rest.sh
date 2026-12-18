#!/usr/bin/env bash
# Waits for Astra's design step, then continues the SAME session: rename/steal update -> art -> build -> polish.
set -u
cd "$(dirname "$0")"
while pgrep -f "codex exec -m gpt-6.3-astra" >/dev/null; do sleep 15; done
SID=$(grep -m1 -oE 'session id: [0-9a-f-]{36}' logs/01-design.log | awk '{print $3}')
COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true --skip-git-repo-check)
for n in 01b-update 01c-crasho 02-art 03-build 04-polish; do
  [ -f "logs/$n.done" ] && continue
  codex exec resume "${COMMON[@]}" -o "logs/$n.out.md" "$SID" "$(cat prompts/$n.md)" </dev/null > "logs/$n.log" 2>&1
  rc=$?; echo "$n exit $rc"; [ $rc -eq 0 ] && touch "logs/$n.done" || exit $rc
done
