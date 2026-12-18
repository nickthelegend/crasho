#!/usr/bin/env bash
# Runs the four Astra prompts in one Codex session (design -> art -> build -> polish), like the Astra Games prompt chains.
set -u
cd "$(dirname "$0")"
mkdir -p logs
COMMON=(-m gpt-6.3-astra -c model_reasoning_effort=high -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true --skip-git-repo-check)
step=${1:-1}
if [ "$step" -le 1 ]; then
  codex exec "${COMMON[@]}" -C . -o logs/01-design.out.md "$(cat prompts/01-design.md)" </dev/null > logs/01-design.log 2>&1
  echo "step1 exit $?"
fi
SID=$(grep -m1 -oE 'session id: [0-9a-f-]{36}' logs/01-design.log | awk '{print $3}')
echo "session $SID" > logs/session.txt
for n in 02-art 03-build 04-polish; do
  num=${n%%-*}; [ "$step" -gt "$((10#$num))" ] && continue
  codex exec resume "${COMMON[@]}" -o "logs/$n.out.md" "$SID" "$(cat prompts/$n.md)" </dev/null > "logs/$n.log" 2>&1
  echo "$n exit $?"
done
ls -la . art/concept game qa 2>/dev/null | head -60
