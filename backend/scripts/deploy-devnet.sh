#!/usr/bin/env bash
# Upgrades the CRASHO program on devnet from target/deploy/crasho.so (build with scripts/build-v3.sh first).
# Writes a buffer with retries (public devnet RPCs drop writes), then deploys it. Needs the Agave 4.5 CLI (SBPF v3).
# Keys are passed by path only; the log is filtered so nothing secret is printed.
set -u
cd "$(dirname "$0")/.."
S="${SOLANA_CLI:-/Volumes/Extreme SSD/dev-cache/agave-4.5.0-rc.1/solana-release/bin/solana}"
# CRASHO_KEYS: the folder holding the keys (default .keys; a worktree points at the main checkout's)
D="${CRASHO_KEYS:-.keys}"
KEY="$D/devnet-host.json" BUF_KEY="$D/deploy-buffer.json" PROG_KEY="$D/crasho-program.json"
BUF=$("$S" address -k "$BUF_KEY")
L=$(mktemp); trap 'rm -f "$L"' EXIT
"$S" program show "$BUF" --url https://rpc.magicblock.app/devnet >/dev/null 2>&1 && \
  "$S" program close "$BUF" --keypair "$KEY" --url https://rpc.magicblock.app/devnet >/dev/null 2>&1
ok=0
for i in 1 2 3 4 5 6; do
  for u in https://api.devnet.solana.com https://rpc.magicblock.app/devnet; do
    if "$S" program write-buffer target/deploy/crasho.so --buffer "$BUF_KEY" --keypair "$KEY" --url $u --use-rpc --max-sign-attempts 50 > "$L" 2>&1; then
      echo "buffer written (try $i via $u)"; ok=1; break 2
    fi
    echo "write try $i via $u failed: $(grep -i error "$L" | grep -v -iE 'seed|phrase|recover|bip39' | tail -1 | cut -c1-160)"; sleep 5
  done
done
[ $ok = 1 ] || { echo "could not write the buffer"; exit 1; }
for i in 1 2 3; do
  if "$S" program deploy --buffer "$BUF" --program-id "$PROG_KEY" --keypair "$KEY" --upgrade-authority "$KEY" --url https://rpc.magicblock.app/devnet > "$L" 2>&1; then
    grep -E "^Signature|^Program Id" "$L"; exit 0
  fi
  echo "deploy try $i failed: $(grep -i error "$L" | tail -1 | cut -c1-160)"; sleep 10
done
exit 1
