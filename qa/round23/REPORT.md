# Round 23 · Chain

Working tree based on `02fefb7`. All six required checks passed. No deploy, commit, devnet transaction submission or access to `backend/.keys`. I stopped the localhost validators I launched. The hosted program, server and game still need the coordinated upgrade below.

## Changes and evidence

| Judge fix | Change | Evidence and limits |
|---|---|---|
| 1. Sponsored Core claim | Separate payer and Home owner sign `claim_owned`. The host quotes the exact instruction after checking Home eligibility. The SDK rebuilds the message with Config.host before prompting, then checks both signatures. The server uses a separate Offers book and the shared Budget. My Base offers **Claim as a Solana asset** and links to Core after confirmation and in claim history. | [Local Core test](core-local.txt) used the real programs, SDK and Offers with an in-process HTTP stub. The owner had zero lamports before and after the claim. The Home sequence advanced once. Backend tests cover altered instructions, absent signatures, cross-use of session offers and duplicate charging. The separate local initialize + collection + claim simulation consumed 68,666 CU. Claude runs the live claim in step 7. |
| 2. Tick spacing | `safety::tick_slot` requires the previous slot plus the period less one fifth. At 10 ms per slot, 39 slots fails and 40 passes. The CU sampler handles native receipts and reports failed ticks, their CU and unread transactions. | Rust exercised 600 scheduled ticks at phase 49 and rejected a one-slot repeat each time. On the **old deployment**, [room 91](ticks-91.json) had 600 successful ticks, zero failed, p50 80,260 and peak 112,549 CU. [Room 92](ticks-92-sample.json) sampled every twentieth receipt, with 60 successes and 119 failures at 33,905 CU each. Both had zero unread. These are historical controls. |
| 3. Replay vs oracle | Both replay paths read RoomSecret history. The browser verifies the oracle’s Ed25519 transaction signature, VRF parent, callback discriminator, room and secret. V1 requires the same count and byte order as the seed transcript. The signed-outputs row links to each receipt. | [Read-only replay runs](replay.txt) processed 615 transactions and five callbacks for v1 room 91, and 619 transactions and seven callbacks for legacy room 85. Each produced 216 checks, zero differences and a matching final seed. Legacy unknown draws retain their unrecorded label. Tests reject reordered, duplicate, extra and missing callbacks. RPC supplies the inner instructions. Explorer links omit credentials and may require TEE access. |
| 4. Verifiable build and IDL | `scripts/verified-v3.sh` stages tracked Rust inputs from a specific revision and checks the Docker artifact’s ELF flags. The workspace selects Solana 4.4.2 using the pinned verifier’s image map. Regenerated the SDK IDL. Replay shows the **current** finalized program hash and upgrade slot. The backend README states that one key can upgrade during the hackathon, with no freeze or multisig. | Local v3 compilation succeeded. Read-only devnet hash at slot 534830613 was `6a0081d6640b007522817157ef2120b6e30336af3d6ef6438749f4b3bde5c082`. It does not establish the binary used during older matches. Docker and solana-verify were unavailable here. Hash reproduction and both on-chain publications remain release checks. |
| 5. Crank reseed | A siren sets `reseed_due` and schedules a one-shot task keyed by room and Crash number. `crank_reseed` verifies that task and signs the VRF request with the keeper and identity PDAs. It shares the pending gate with `request_reseed`. The host still seeds opening and rereads the latch after three seconds for fallback. | Rust covers pending, duplicate and fallback requests. Room remains 2,160 bytes, Home 912. The 48-bit slot starts at payload offset 2145 and the latch uses the old high byte at 2151. The 8-seat start serialized to 1,201 bytes. [Local siren simulations](ticks-local.jsonl) pass with a scheduler stub. Confirm a real keeper request and callback after upgrade. Ordinary ticks now also lock the keeper and queue for writing. |
| 6. Collection and traits | Admin initializes one Core collection at the collection PDA, which is its own update authority. CreateV1 uses that collection and an Attributes plugin with catalog v1, id, tier, coin and rate. The game serves collection metadata. | Local Core accepted the collection and mint. The test checked the collection pointer and attribute data. The one-time script verifies Core ownership, collection type and authority on rerun. |
| 7. Import and return | `import_owned` transfers a matching collection asset to the owner-specific vault PDA and places its species with OWNED_BIT in Bench or Cold. `withdraw_owned` transfers the original asset back for a settled Owned copy of that species. | [Both directions](core-local.txt) passed for both destinations, including duplicate import and wrong-ID rejection. The SDK exposes owner-paid transfers. A sale or swap leaves the asset locked until the Home has another equivalent Owned copy. |
| 8. Room-bound attestation | The client checks a DCAP quote with a fresh room- and identity-bound challenge, reads the pinned endpoint’s identity twice and compares it with Config and both base delegation records. Proof shows the validator and MRTD or a warning. | Tests reject absent, stale, wrongly owned and mismatched records. The live TEE reported `MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo`, matching the keeper delegation. The closed-room 91 probe passed quote verification and rejected its missing live delegation. A live room remains to check. MRTD is displayed without pinning. The quote echoes the challenge and does not independently prove possession of the validator key. |
| 9. Hydra | Require the observed devnet executor `EMArtfJE1Za1Ta9tjjCdXXWQjWnn3E8HmTaf7Lbhtgce` as the signing second trigger account in addition to the task PDA. Rotation requires an upgrade. | The local instructions-sysvar test rejects a user signer and an unsigned executor and accepts the signed executor. [Devnet-TEE simulation](hydra-simulation.json) rebuilt room 91’s trigger and tick with a disposable signer and signature checks enabled. Hydra rejected instruction zero with code 2 at 367 CU. The room was closed and the old deployment was running, so this does not isolate the failure reason or exercise the new handler. |
| 10. Eight clients | `scripts/eight-human.ts` requires one roster and all eight seats, fills unlocked pads, sends one 2× contract per guest, checks concurrent positive entries, waits for Home release and prints the room’s tick report. It exits unsuccessfully on an incomplete workload, missing settlement, empty tick set or unread history. | [16 local simulations](ticks-local.jsonl) passed for one and eight human seats, with 12 occupied pads per Home and one active contract per human. Eight-seat peak was 214,419 program CU at the siren, 225,265 including the wrapper. The local forwarder acknowledges scheduling only. Claude records the actual devnet workload in step 8. |

### Shared game files

Only two Round 22 files needed integration. In `game/src/online/match.ts` I changed the attestation import and passed the active room to the verifier. In `game/src/online/ui.ts` I moved the Proof helpers and their link formatter into `proof.ts`, imported them and passed the existing fill callback at both update sites. The results distinguish net worth from Wen earned using the server’s score field, and the Live market panel identifies **Devnet price feeds**. My Base already called the functions in `rescue.ts`. No changes were needed to its call sites.

### Checks

| Directory | Command | Result |
|---|---|---|
| backend | `cargo test` | 89 passed, one existing snapshot workload ignored |
| backend | `npm test` | 42 passed |
| backend | `npx tsc --noEmit -p .` | Passed |
| game | `npx tsc --noEmit` | Passed |
| game | `npm test` | 95 passed |
| game | `npm run build` | Passed, 2,114 modules |

The local development build used cargo-build-sbf 4.5.0, platform-tools v1.56 and SBPF v3. Its 1,068,544-byte ELF had flags 3 and raw SHA-256 `6f56c0e760dcb8b434c943920c8de55c5e34f51360e2b39004676f30c592f3b0`. Use the Docker release artifact below for deployment. Local integration used Agave 4.5.0-rc.1 and a local copy of Metaplex Core. To repeat from backend with that validator on PATH and CORE_SO set to a Core dump, run

```bash
scripts/build-v3.sh
npx tsx scripts/core-local.ts target/deploy/crasho.so "$CORE_SO"
bash sdk/bench/local.sh claim target/deploy/crasho.so "$CORE_SO"
(cd sdk/bench/legacy-crank && cargo build-sbf --arch v3)
CHECK_RECEIPT=1 bash sdk/bench/local.sh tick target/deploy/crasho.so sdk/bench/legacy-crank/target/deploy/legacy_crank.so
```

## Claude’s ordered release checklist

Run from **backend** in Bash in a clean checkout of the reviewed, published release, including the new files. This worktree has no Git remote configured. Set `REPO` to its public HTTPS clone URL, `ADMIN` to the Config admin and upgrade-authority keypair path, and `VPS` to the existing SSH destination. The server’s runtime host key stays on the VPS. Use the existing Vercel project link or supply its project and org IDs. Use Node 24, Anchor 0.32.1, Docker and the [pinned verifier](https://github.com/solana-foundation/solana-verifiable-build/tree/858314a40c936a0072acb5eed62b2e9ebd070ff8). Prepare and validate the artifact before taking the old server down.

```bash
set -euo pipefail
: "${REPO:?public HTTPS repo}" "${ADMIN:?admin keypair path}" "${VPS:?SSH destination}"
REV=$(git rev-parse HEAD)
PID=CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN
RPC=https://api.devnet.solana.com
export CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io
export DOCKER_DEFAULT_PLATFORM=linux/amd64
SOLANA_CLI="${SOLANA_CLI:-/Volumes/Extreme SSD/dev-cache/agave-4.5.0-rc.1/solana-release/bin/solana}"
OUT=$(mktemp -d)
npm ci
anchor idl build --provider.wallet "$ADMIN" -o "$OUT/crasho.json"
cmp "$OUT/crasho.json" sdk/src/idl/crasho.json
cargo +stable install --locked --git https://github.com/solana-foundation/solana-verifiable-build --rev 858314a40c936a0072acb5eed62b2e9ebd070ff8 solana-verify
scripts/verified-v3.sh "$REV"
"$SOLANA_CLI" program show "$PID" --url "$RPC" --keypair "$ADMIN"
curl -fsS "$CRASHO_SERVER/health"
curl -fsS "$CRASHO_SERVER/rooms"
```

### 1. Upgrade the program

Pause new matchmaking at the proxy, drain starting and live rooms, and resolve outstanding recoveries before stopping the old service. Scheduled tick accounts have changed. Confirm the upgrade authority and avoid concurrent deploys. Preserve the current Config, keeper, Homes and journals.

```bash
ssh "$VPS" 'cd /opt/hk/crasho && docker compose -f backend/deploy/docker-compose.yml stop crasho'
"$SOLANA_CLI" program deploy target/deploy/crasho.so --program-id "$PID" --keypair "$ADMIN" --upgrade-authority "$ADMIN" --url "$RPC" --use-rpc
npx tsx scripts/dev/program-check.ts
```

Wait for propagation and repeat the read-only check until the base bytes match and the rollup recognizes CrankReseed.

### 2. Create the collection once

```bash
npx tsx scripts/create-collection.ts "$ADMIN"
```

Keep the collection address and creation signature. The script checks an existing collection before returning.

### 3. Upload and fetch the IDL

```bash
anchor idl init "$PID" --filepath sdk/src/idl/crasho.json --provider.cluster "$RPC" --provider.wallet "$ADMIN"
anchor idl fetch "$PID" --provider.cluster "$RPC" --provider.wallet "$ADMIN" -o "$OUT/fetched.json"
node -e 'require("node:assert/strict").deepEqual(require(process.argv[1]),require("./sdk/src/idl/crasho.json"))' "$OUT/fetched.json"
```

For an already initialized IDL controlled by this admin, replace `init` with `upgrade`.

### 4. Verify and upload the record

```bash
LOCAL=$(solana-verify get-executable-hash target/deploy/crasho.so)
CHAIN=$(solana-verify get-program-hash "$PID" --url "$RPC")
printf '%s\n' "$LOCAL" "$CHAIN"
test -n "$LOCAL" && test "$LOCAL" = "$CHAIN"
solana-verify verify-from-repo "$REPO" --mount-path backend --commit-hash "$REV" --library-name crasho --arch v3 --program-id "$PID" --url "$RPC" --keypair "$ADMIN" --skip-prompt
AUTH=$("$SOLANA_CLI" address --keypair "$ADMIN")
solana-verify get-program-pda --program-id "$PID" --signer "$AUTH" --url "$RPC"
```

Require both hashes to match, a successful upload transaction and the expected revision and build arguments in the PDA. The CLI can return success on a comparison mismatch. Keep the verification signature and compare the finalized hash shown on replay.

### 5. Deploy the matching server

```bash
git -C .. archive "$REV" backend/deploy backend/server backend/sdk backend/package.json backend/package-lock.json backend/tsconfig.json backend/.dockerignore | ssh "$VPS" 'cd /opt/hk/crasho && tar -xf -'
ssh "$VPS" 'cd /opt/hk/crasho && docker compose -f backend/deploy/docker-compose.yml up -d --build --wait crasho && docker compose -f backend/deploy/docker-compose.yml logs --tail 60 crasho'
curl -fsS "$CRASHO_SERVER/health"
curl -fsS "$CRASHO_SERVER/rooms"
curl -fsS "$CRASHO_SERVER/quota"
```

Preserve the remote proxy settings and data volume. Check the program, host, startup recovery and rollup guard before resuming matchmaking.

### 6. Publish the game

```bash
(
  cd ../game
  npm ci
  VITE_CRASHO_SERVER="$CRASHO_SERVER" npm run build
  cp vercel.json dist/
  if test -f .vercel-crasho/project.json; then
    export VERCEL_ORG_ID=$(node -p 'require("./.vercel-crasho/project.json").orgId')
    export VERCEL_PROJECT_ID=$(node -p 'require("./.vercel-crasho/project.json").projectId')
  fi
  : "${VERCEL_ORG_ID:?crasho org}" "${VERCEL_PROJECT_ID:?crasho project}"
  (cd dist && npx vercel deploy --prod --yes)
)
for path in replay/85 replay/91 owned/v1/collection.json owned/v1/{1..64}.json; do
  curl -fsS "https://crasho.vercel.app/$path" -o /dev/null
done
```

Hard-refresh both replay routes and check the oracle links, final seed and current program hash. Resume matchmaking. In a live client check Proof and a blocked quote request, which should produce a visible warning.

### 7. Run one real sponsored claim

```bash
TEST_DIR=$(mktemp -d)
TEST="$TEST_DIR/disposable.json"
"$(dirname "$SOLANA_CLI")/solana-keygen" new --silent --no-bip39-passphrase --outfile "$TEST"
npx tsx scripts/claim-once.ts "$TEST" | tee "$OUT/claim.txt"
```

Keep the wallet private and unfunded. The script joins Solo, takes the welcome draw in the final 22 seconds inside fresh-pad protection, waits for release and waits out the real hold period of one hour for Common or three hours for Rare. Reuse the same path after interruption. A nonzero claim sequence stops another export. Record the public asset, transaction, collection and Attributes and add the Core link and screenshot to the README after confirmation.

### 8. Measure eight guests

Use an empty PvP queue with sponsorship quota for eight guests. A new Home has four unlocked pads, so the default test fills **32** spots. For the **96**-spot run, set `GUEST_DIR` to a folder containing `1.json` through `8.json` for eight prepared disposable wallets, each holding an idle three-floor Home with all 12 pads occupied and no open contract. Leave `GUEST_DIR` unset for fresh guests. This block opens one room.

```bash
if test -n "${GUEST_DIR:-}"; then
  ROWS="$OUT/ticks-96.json" npx tsx scripts/eight-human.ts "$GUEST_DIR"/{1..8}.json | tee "$OUT/eight-human-96.txt"
else
  ROWS="$OUT/ticks.json" npx tsx scripts/eight-human.ts | tee "$OUT/eight-human.txt"
fi
```

Require eight concurrent entries, full counts, all releases, nonempty ticks and zero unread receipts. Save the result including failed ticks and failed CU even if the count is nonzero. Check the new room’s Magic Action, one keeper request per siren, opening plus four signed callbacks for a normal five-minute game, and the new replay. Inspect any host fallback separately. To rescan the released room, set ROOM_ID to its printed number and run

```bash
ROOM="$ROOM_ID" EVERY=1 SINCE=0 ROWS="$OUT/rescan.json" npx tsx scripts/tick-cu.ts
curl -fsS "$CRASHO_SERVER/rooms/$ROOM_ID"
```

RoomSecret history excludes the bell. Use the default keeper scan with a start time for a separate bell sample. Archive only the public measurements and receipts.
