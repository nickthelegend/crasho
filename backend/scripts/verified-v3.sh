#!/usr/bin/env bash
# Build only the tracked backend sources from the specified release. Never mount keys or local targets.
set -euo pipefail
cd "$(dirname "$0")/.."
rev=$(git rev-parse --verify "${1:-HEAD}^{commit}")
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
git archive "$rev" Cargo.lock Cargo.toml rust-toolchain.toml programs | tar -xf - -C "$stage"
(cd "$stage" && solana-verify build --library-name crasho --arch v3)
so="$stage/target/deploy/crasho.so"
node -e 'if (require("fs").readFileSync(process.argv[1]).readUInt32LE(48) !== 3) throw Error("expected SBPF v3")' "$so"
mkdir -p target/deploy
cp "$so" target/deploy/crasho.so
echo "Release $rev"
solana-verify get-executable-hash target/deploy/crasho.so
