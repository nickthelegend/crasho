# Round 13 · Chain safety and trust

**Local release candidate, 19 December 2026.** All twelve requested changes are implemented. I built and tested locally and read public devnet and rollup state. I did not deploy, open rooms, sign host transactions, send recovery transactions, or commit. The stranded Homes below were **still bound** at the last read. There are no new transaction signatures to claim for this build.

## Checks and deployment artifact

| Check | Result |
| --- | --- |
| [Rust unit tests](chain/rust.log) | 66 passed. The only default exclusion requires a real Market snapshot. |
| [All Rust tests with Market](chain/all-rust.log) | 67 passed, zero ignored, including the full-room workload. |
| [Backend typecheck and npm test](chain/backend.log) | Passed, 11 tests. |
| [Additional server tests](chain/server-tests.log) | 10 passed. Run separately because the package test glob only covers `tests/*.test.ts`. |
| [Game typecheck, production build and npm test](chain/game.log) | Passed, 42 tests. Vite still warns about large chunks. |
| [Anchor and SBPF build](chain/build-sbf.log) · [ELF, IDL and account comparison](chain/verify.log) | `backend/target/deploy/crasho.so`, 987,728 bytes, ELF flags 3, SHA-256 `ceb1bc5cc30b29e33ab946633ae5dd30c3fd248d212b57b21d696c18a3b5779d`. No stack-offset diagnostic. SDK IDL matches the generated IDL byte for byte. |

I used [the local build wrapper](chain/build-local.sh) from the repository root. The stock build script copies a program key, which this round forbids. The wrapper runs Anchor with a null provider wallet, then streams the existing v3 script to Bash with the key-copy step and redundant directory change removed. It pins the already installed Agave 4.5 and v1.56 tools offline and disables installation and rustup overrides. The original script is unchanged. I did **not** run the unmodified key-copy command. [The Node guard](chain/no-env.cjs) prevents local dotenv overrides from being loaded during the checks.

### Account compatibility

[Verification](chain/verify.mjs) compares the generated types, including field names, order, types, serialization and discriminator, to `0ceae8ebe0fb111aafc6d242a325caafe8a3ef63`, ignoring documentation. The Rust size test includes the eight-byte discriminator.

| Persistent account | Bytes | Change |
| --- | ---: | --- |
| Home | 912 | First four bytes of the existing five-byte `Home._pad` store a pending fee as little-endian u32. The fifth byte is unused. |
| Profile | 93 | None |
| Week | 1,088 | None |
| Config | 224 | None |
| Keeper | 25 | Unchanged fields. Regular room ticks no longer advance global counters. |
| Market | 9,312 | None |

No persistent reallocations or field reordering. Nested Pad and WeekEntry are identical too. A pending Send It reuses existing Pad values. Room stays at 2,160 bytes, using its final seven reserved bytes for a little-endian 56-bit slot. Avatar grows from 130 to 362 bytes for per-opponent losses, tag times, last grab and sweep. RoomSecret is unchanged. Old avatars can be released by their common discriminator and room prefix, then closed at their exact PDAs. They cannot play under the new schema. Drain active games first.

## Fixes and proof

Paths below use [program](../../backend/programs/crasho/src/), [server](../../backend/server/src/), [SDK](../../backend/sdk/src/index.ts) and [online](../../game/src/online/). The safety tests live in [safety.rs](../../backend/programs/crasho/src/safety.rs) and [game.rs](../../backend/programs/crasho/src/game.rs). [Server tests](../../backend/server/chain.test.ts) use local ephemeral signing keys and captured public records. They do not impersonate an RPC or sponsor service.

| # | Implementation | Regression evidence |
| --- | --- | --- |
| 1 · S1 | Program `lib.rs`, `safety.rs`, server `trust.ts`, `host.ts`, `index.ts`, `rooms.ts`, SDK, online `index.ts` and `network.ts`. A one-use 20 s challenge binds game, mode, wallet and signer. The server reads the derived GPL token before admitting the ticket. After seeding, the client checks the actual room ID, mode, roster, seat and empty Home slot. Both peers construct the same single instruction. Only the signature crosses the socket. The host verifies all seat signatures before paying persistent rent. The program requires host and owner authority or a valid program-specific session. Room IDs cannot be reused. A guest signs its session locally, then uses its session key just like a connected wallet. | `owner_signature_or_exact_unexpired_program_session`, nonce reuse/expiry, [real SessionTokenV2](chain/session.json), altered canonical join and missing signer tests. |
| 2 · S2 | Program `lib.rs`, `safety.rs`, server `index.ts`, `trust.ts`, SDK, online `home.ts`, `network.ts`, `rescue.ts`, `index.ts`. Owner or session can clear a delegated Home at ENDED/SETTLED, 600 s after a failed live bell, or 600 s after creation if never live. My Base shows **Rescue my Home** only for a bound, eligible delegated Home. It can fall back to public devnet and the TEE if the host is down. Rescue signs directly with the owner, checks the binding again and waits for Solana. A connected wallet may prompt for this explicit rescue. | `release_requires_proven_terminal_or_elapsed_room_clock`, server rescue boundary test and `closure_never_removes_a_bound_homes_clock`. |
| 3 · S3 | Program `lib.rs`, `safety.rs`. Release and next join reset claims, lifts and VRF state. A lost swap gets the recorded fee plus one lowest-rate output of its tier, using normal pad, Bench or auto-sale overflow. A missed Airdrop becomes due again. A late callback must match the current room and pending kind. | `lost_callbacks_are_compensated_exactly_once` covers repeat reset, floor output, fee and Airdrop. Pre-upgrade pending swaps lack a saved fee, so only the floor output can be recovered reliably. |
| 4 · S10 | Program `lib.rs`, `safety.rs`, server `host.ts`, `index.ts`, `trust.ts`, `rooms.ts`. A never-started OPEN/SEEDED room can be aborted to SETTLED by the host on its owning runtime. In a partial delegation, mark the base room terminal first so the ER can verify a clock. Release delegated parts in batches, unjoin locally bound Homes and skip absent or re-bound ones. Verify every binding before closing. The program also requires proof of detached human Homes at close. Disk journal plus startup PDA scan covers the gap before registration. | `base_abort_only_before_play`, closure test and restart/release planning against all four [real rooms](chain/scan.json). |
| 5 · S4 | Program `state.rs`, `game.rs`, `economy.rs`, `lib.rs`, SDK, server `bots.ts`, online `match.ts` and `home.ts`. Delivery includes the victim Avatar. Pair history suppresses reciprocal insurance for 300 s inclusive. The previous loss must be uninsured, recent, unconsumed and of equal or higher tier for revenge. Insured thefts cannot add bounty. The client shows the pending amount and cancellation rule. | `insurance_pays_on_a_completed_theft`, `reciprocal_insurance_window_includes_the_300_second_boundary`, `no_revenge_for_lower_tier_expired_or_insured_loss` and the double-insured round trip below. |
| 6 · S7 | Program `lib.rs`, `safety.rs`, server `host.ts` and `rooms.ts`. Open current and next Week, confirm the required table and check its PDA and number on chain at start and settlement using the actual bell time. Profile and Week updates share one atomic instruction. Direct host signature or depth-two CPI through the validator-signed delegation program is mandatory. | `season_and_settlement_authority_are_mandatory`, Monday boundary and [archived Magic Action](chain/magic-action.json) tests, including validation of the actual outer signer against live Config. |
| 7 · S5 | Server `trust.ts`, `index.ts`, `host.ts`, SDK and online `network.ts`. Session creation necessarily precedes a session-signed join. The first POST issues only an unsigned offer. The sponsor verifies the unmodified message and **both** wallet and session signatures before spending. Home and Profile rent follows the signed join. Reservations are synchronous and durable. | Issued-message, missing signature, idempotent retry, per-IP, daily cap, restart and midnight cooldown tests. No persistent on-chain spend ledger was added. |
| 8 · S8 | Program `safety.rs`, `game.rs`, `lib.rs`, server `rooms.ts`, online `rules.ts`, `home.ts`, `match.ts`. Zero entry means armed. Until fill, expiry minus 120 encodes the greater of arm time and cached sample timestamp. Only the first newer fresh sample observed by a tick starts a 120 s position. No pending multiplier, liquidation or points. An unfilled order times out. | `send_it_ignores_cached_samples_and_expires_before_liquidation` and server scan test including lifted and expired pads. |
| 9 · S6 | Program `lib.rs`. The 500 ms task marks Keeper, Config, Market and instructions sysvar read-only. Its writable set is Room, RoomSecret, eight Avatars and eight Homes. It omits the fee vault and magic context. A separate one-shot bell task carries the commit accounts. Host end fallback remains available. | `regular_tick_locks_only_room_parts_and_rejects_replays` checks all 22 actual scheduled metas. Server test inspects [generated IDL](../../backend/sdk/src/idl/crasho.json) for Tick and Bell. This proves instruction flags, not scheduler-level throughput. |
| 10 · S9/S12 | Program `state.rs`, `safety.rs`, `lib.rs`, `game.rs`, `economy.rs`, `logic.rs`. Require a strictly newer 500 ms slot bucket before reading hidden draws. At the captured 10 ms configuration each bucket spans 50 slots. Keep income elapsed across refreshes, stagger maturity by seat parity with one badge per serviced Home, use a lazy iterator and precompute tier counts. | Repeat/same-bucket and next-bucket assertions, `heavy_tick_splits_refill_then_credits_all_96_pads`, captured workload below. A replay guard does not demonstrate that simulation cannot leak a future draw. |
| 11 · GD | Program `state.rs`, `game.rs`, `lib.rs`, `safety.rs`, `error.rs`, SDK and online `match.ts`. Both manual and automatic tags timestamp the specific opponent. Street and runaway grabs share a cooldown. Only a sweep triggers the movement stun. The UI predicts waits from subscribed avatar changes. | `sweep_grab_and_pair_specific_tag_boundaries` covers 8 s, 1.2 s and 250 ms boundaries and an unrelated victim. The server clock remains authoritative. |
| 12 · Minor | Program `lib.rs`, `safety.rs`, server `rooms.ts`. Liquidation requires a filled, unlifted, unexpired position. Cancel checks LIVE and both Home identities. All release paths reject a missing or malformed room clock. | `cancel_checks_status_and_own_home`, expiry equality, server scan and missing-clock tests. |

### Two-wallet accounting

The cap alone pays 32 times rate after two premiums costing 16 times rate in total. That would still create 16 times rate. I therefore defer payment to the bell and cancel the pending claim when that pair counterraids in the 300 s window. The test moves Legendary #42 back to its starting Home after 50 s with both policies and the bounty flag. Starting combined cash is 200,000 Wen. Both premiums are 6,000. Combined ending cash is **188,000**, a **12,000 Wen loss** with the original copy returned. See [the test output](chain/all-rust.log). This isolates the judge's insured loop from regular income. Pair history is per-room. This does not rule out cross-room collusion, one-way transfers or solo farming.

## Public state and operator recovery

[Read-only scan](chain/scan.json) at 07:11:40 UTC, 19 December 2026 · [reader](chain/read.ts). The configured host was `BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx`. All four rooms had 17 delegated parts apiece, including all eight Homes. The six human Home bindings agreed on Solana and the ER. The scan also found legacy 4,256-byte rooms 0–14. The startup sweep deliberately excludes those incompatible accounts.

| Room | Base slot / ER slot | Room state and recovery plan | Human Homes |
| --- | --- | --- | ---: |
| [32](https://explorer.solana.com/address/Ftf2Zwtn4yPVPYyG2MSnyuESFxb4u2Hw1mbomFej5nhw?cluster=devnet) | 534702043 / 1090623457 | Already settled on base. Release parts and close. | 1 |
| [33](https://explorer.solana.com/address/3zztvyR8FtcwA1bvxhRCTbGhSb1AsLJ6iRE2QEFW6CX5?cluster=devnet) | 534702045 / 1090623505 | Already settled on base. Release parts and close. | 2 |
| [35](https://explorer.solana.com/address/G937TXSqcD8X4JAe5SdnzghL5tiAz3nv82maeGCXMRDW?cluster=devnet) | 534702047 / 1090623554 | SEEDED on base, never started. Abort on Solana, release ER parts and close. | 1 |
| [38](https://explorer.solana.com/address/C9tcCL5YxRuw87nVDBLhbQuUu9YFqG92JjsDQkhMcAJD?cluster=devnet) | 534702049 / 1090623616 | Additional finding. Room itself delegated, SEEDED, never started. Abort on ER, release and close. | 2 |

### Upgrade order and exact operator commands

1. Stop admitting players, drain live rooms and stop the old host. Upgrade the **program** with the verified v3 build using the operator's normal release process. Check both Solana and the ER have the upgraded code. Leave the six persistent account types in place.
2. Install the **server and SDK/IDL** revision together. With the old host stopped and the configured host credential already exported on the operator machine, either let the new server sweep on startup **or** run the commands below for rooms still present before server startup. Do not race two recoveries. Re-read the bindings first. I did not run these commands.

```sh
cd backend
: "${CRASHO_HOST_KEY:?Set the configured host key path in the operator shell first}"
export CRASHO_BASE_URL=https://rpc.magicblock.app/devnet
export CRASHO_ER_URL=https://devnet-tee.magicblock.app
./node_modules/.bin/tsx scripts/dev/recover-room.ts 32
./node_modules/.bin/tsx scripts/dev/recover-room.ts 33
./node_modules/.bin/tsx scripts/dev/recover-room.ts 35
# Additional room, if still present
./node_modules/.bin/tsx scripts/dev/recover-room.ts 38
```

   Verify the release signatures and that each base binding has cleared or moved to a new room. Confirm the old room PDA disappears. The CLI can report an already-settled historical room as a Magic Action by inference. A historical SETTLED flag alone cannot identify the original signer.

3. Start one host per Config with a durable writable `CRASHO_DATA_DIR` (default `./data`). The files are `recovering.json` and `sponsor.json`. Startup reconciliation runs before accepting new traffic. Review escalations in `GET /rooms` and logs. Default daily limits are `CRASHO_IP_LAMPORTS=50000000` per IP and `CRASHO_DAY_LAMPORTS=500000000` in aggregate, resetting at UTC midnight. Only set `CRASHO_TRUST_PROXY` to the exact socket peer of a trusted proxy that appends the real client IP. Charges reserve rent plus signature fees conservatively. Ambiguous failed sends do not return capacity. These limits cover sponsored persistent accounts and sessions, not all transient room operating costs.
4. Publish the **game** last and refresh cached clients. Unsigned matchmaking scripts and older clients cannot use the new handshake. Smoke-test actual wallet and guest sponsorship, a dual-signed join, a stalled Home rescue, week-boundary settlement, and both scheduled tasks before opening traffic. Confirm a real eight-human run stays inside the compute cap.

## Compute evidence and limitations

[Round 12 receipts](../round12/tick-cu.json) after slot 1,089,185,000 include 1,199 regular ticks and two bells. All succeeded in that sample. Regular median 161,534 CU, p99 293,942 and max 312,276 at slot 1,089,202,291. The two bells peaked at 136,480. [Verification log with signatures](chain/verify.log).

The [unit workload](chain/all-rust.log) uses [captured Market data](chain/market.json) from rollup slot 1,090,564,453. It runs 200 native iterations per case at both three and twelve filled pads per Home. Eight humans each have one 10× Send It, the program maximum. The combined case forces eight liquidations, a siren, rain and listing refresh on one tick. At 12 pads its median was 193,042 ns and p95 was 205,750 ns. The three-pad median was 191,291 ns. The 12-pad refresh median fell from [202,417 ns before the tier table](chain/pre-table.log) to 128,542 ns in the final native run.

**Planning estimate for the heaviest tested mix** is 312,276 × 193,042 / 191,291, rounded up to **315,135 CU**. An extra 30% would reach **409,676 CU**, above the 400k cap. This is a sensitivity estimate. The prior room population is unknown, native timings exclude account serialization and scheduling, and older transactions used smaller Avatars. No conversion from CPU nanoseconds to CU is guaranteed. This build has no new rollup CU measurement, Magic Action, browser signature or recovery receipt.

### Reproduce the local evidence

From the worktree root with existing dependencies, run the following. The npm checks used the no-dotenv guard. The public snapshot test uses the stored account bytes.

```sh
zsh qa/round13/chain/build-local.sh
cmp backend/target/idl/crasho.json backend/sdk/src/idl/crasho.json
cargo test --manifest-path backend/programs/crasho/Cargo.toml --lib
CRASHO_BENCH_MARKET="$PWD/qa/round13/chain/market.bin" cargo test --manifest-path backend/programs/crasho/Cargo.toml --lib -- --include-ignored --nocapture --test-threads=1
export NODE_OPTIONS=--require=../qa/round13/chain/no-env.cjs
(cd backend && npx tsc --noEmit -p . && npm test && ./node_modules/.bin/tsx --test server/chain.test.ts)
(cd game && npx tsc --noEmit -p . && npm run build && npm test)
unset NODE_OPTIONS
BASE_REF=0ceae8ebe0fb111aafc6d242a325caafe8a3ef63 node qa/round13/chain/verify.mjs
```

The additional server tests live under the allowed `backend/server/` path and need the captured JSON files. The design judge's broader suggestions for asset minting, solo-farming limits, share cards, profile names and Magnet remain outside the twelve requested chain changes. No wallet assets or payout mechanism were introduced.
