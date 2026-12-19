#!/bin/zsh
# Run from the repository root using the existing Mac toolchains only. No program key sync.
set -o pipefail
cd backend || exit 1; export CARGO_NET_OFFLINE=true ANCHOR_WALLET=/dev/null SOLANA_PLATFORM_TOOLS_DIR="/Volumes/Extreme SSD/dev-cache/solana-sbf/platform-tools"
export PATH="$SOLANA_PLATFORM_TOOLS_DIR/v1.56/platform-tools/rust/bin:/Volumes/Extreme SSD/dev-cache/solana-sbf/cargo-build-sbf-4.5.0/bin:$PATH"
tools=$(mktemp -d ../qa/round13/chain/build-path.XXXXXX)
trap 'unlink "$tools/cargo"; unlink "$tools/rustup"; rmdir "$tools"' EXIT
cat > "$tools/cargo" <<'CARGO'
#!/bin/bash
case "$1" in
build-sbf) exec "$SOLANA_PLATFORM_TOOLS_DIR/v1.56/platform-tools/rust/bin/cargo" "$@" --skip-tools-install --no-rustup-override --offline --tools-version v1.56 ;;
+nightly|nightly|+nightly-aarch64-apple-darwin)
 shift
 export PATH="$HOME/.rustup/toolchains/nightly-aarch64-apple-darwin/bin:$PATH"
 exec "$HOME/.rustup/toolchains/nightly-aarch64-apple-darwin/bin/cargo" "$@" ;;
*) exec "$SOLANA_PLATFORM_TOOLS_DIR/v1.56/platform-tools/rust/bin/cargo" "$@" ;;
esac
CARGO
cat > "$tools/rustup" <<'RS'
#!/bin/bash
case "$*" in
*"install"*|*"link"*|*"remove"*) echo "Offline build: using existing toolchain only" >&2; exit 1;;
*) exec "$HOME/.cargo/bin/rustup" "$@";;
esac
RS
chmod +x "$tools/cargo" "$tools/rustup"
export PATH="$(cd "$tools" && pwd):$PATH"
{ anchor build --provider.wallet /dev/null && sed -e '/crasho-program.json/d' -e '/^cd /d' -e 's/--tools-version/--skip-tools-install --no-rustup-override --offline --tools-version/' scripts/build-v3.sh | bash; } >../qa/round13/chain/build-sbf.log 2>&1
rc=$?;tail -14 ../qa/round13/chain/build-sbf.log|cut -c1-210;exit $rc
