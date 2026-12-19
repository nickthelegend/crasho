#!/usr/bin/env bash
# Run from backend. Both workloads use synthetic accounts and simulate only on localhost.
set -euo pipefail
if [[ $# != 3 || ! -f $2 || ! -f $3 ]]; then
  echo 'Usage: bash sdk/bench/local.sh tick|claim crasho.so legacy_crank.so|mpl_core.so' >&2
  exit 2
fi
extra=()
case "$1" in
  tick)
    workload=(node sdk/bench/tick.mjs)
    extra=(--bpf-program Magic11111111111111111111111111111111111111 "$3"
           --bpf-program Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz "$3")
    program=Crank11111111111111111111111111111111111111
    ;;
  claim)
    workload=(npx tsx sdk/bench/claim.ts)
    program=CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d
    ;;
  *) exit 2 ;;
esac
tmp=$(mktemp -d)
cleanup() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  rm -rf "$tmp"
}
trap cleanup EXIT
export TICK_TIME=$(($(date +%s) + 7))
"${workload[@]}" "$tmp/gen"
solana-test-validator --bind-address 127.0.0.1 --ledger "$tmp/ledger" \
  --dynamic-port-range 21100-21250 --gossip-port 21101 --rpc-port 18991 --account-dir "$tmp/gen" \
  --bpf-program CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN "$2" \
  ${extra[@]+"${extra[@]}"} --bpf-program "$program" "$3" >"$tmp/log" 2>&1 &
pid=$!
for i in {1..60}; do
  if ! kill -0 "$pid" 2>/dev/null; then cat "$tmp/log" >&2; exit 1; fi
  if curl -sf http://127.0.0.1:18991/health >/dev/null; then break; fi
  sleep .1
done
if [[ "$1" == claim ]]; then sleep 4; fi
"${workload[@]}"
