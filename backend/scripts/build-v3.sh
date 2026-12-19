#!/usr/bin/env bash
# Builds the SBPF v3 program devnet needs (devnet only accepts v3 deployments since slot 528,768,000).
# Reuses the toolchain Clashy installed on the SSD: cargo-build-sbf 4.5.0 + platform-tools v1.56.
# `anchor build` is still used for the IDL; this builds target/deploy/crasho.so (checked: ELF e_flags == 3).
set -euo pipefail
SBF_HOME=${CRASHO_SBF_HOME:-/Volumes/Extreme SSD/dev-cache/solana-sbf}
CBS="$SBF_HOME/cargo-build-sbf-4.5.0/bin/cargo-build-sbf"
export SOLANA_PLATFORM_TOOLS_DIR="$SBF_HOME/platform-tools"
[ -x "$CBS" ] || { echo "Setup required: cargo-build-sbf 4.5.0 at $CBS (see clashy/chain/scripts/build-v3.sh)"; exit 1; }
cd "$(dirname "$0")/.."
export PATH="$SOLANA_PLATFORM_TOOLS_DIR/v1.56/platform-tools/rust/bin:$PATH"
"$CBS" --no-rustup-override --skip-tools-install --tools-version v1.56 --arch v3 --manifest-path programs/crasho/Cargo.toml --sbf-out-dir target/deploy
FLAGS=$(node -e 'console.log(require("fs").readFileSync(process.argv[1]).readUInt32LE(48))' target/deploy/crasho.so)
[ "$FLAGS" = 3 ] || { echo "expected an SBPF v3 ELF, got e_flags=$FLAGS"; exit 1; }
echo "SBPF v3 ok: $(wc -c < target/deploy/crasho.so) bytes"
