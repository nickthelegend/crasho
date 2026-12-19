# Round 19 · MagicBlock depth

Reviewed against `893db49` on 19 December 2026. Worktree only. No commit, deployment, host key access or
devnet transaction. The live reads used public Solana data and temporary TEE authentication. Item 6 was excluded.

## Local tick compute

**Eight-human peak fell 58.1%, from 511,259 to 214,202 CU.** The new peak consumes 53.6% of 400,000 CU,
85,798 below the 75% target. The one-human peak fell from 459,863 to 209,752 CU. These are measured
simulation maxima across the workloads below. They do not bound all possible ticks or establish devnet CU.

| Workload | 1 human before | 1 human after | 8 humans before | 8 humans after |
|---|---:|---:|---:|---:|
| Income | 402,382 | 152,414 | 403,544 | 153,576 |
| Listing | 205,512 | 92,703 | 243,753 | 102,300 |
| Liquidations | 407,786 | 153,775 | 447,510 | 165,198 |
| Sweeps | 423,304 | 194,856 | 413,551 | 185,103 |
| Rain | 415,534 | 165,427 | 416,912 | 166,766 |
| Siren | 459,863 | 179,023 | 461,025 | 180,185 |
| Listing + sweeps + rain + liquidations | 249,483 | 150,353 | 351,087 | 163,037 |
| Income + maturity + sweeps + rain + liquidations | 446,456 | 209,752 | 511,259 | 214,202 |

[Before](before.jsonl) and [after](after.jsonl) contain 16 successful simulations each. The table uses
`total` including 8,465 CU of transaction and legacy crank forwarding overhead. The `cu` column uses the
same program consumption log as `scripts/tick-cu.ts`. Eight-human program-only peaks were 502,794 and
205,737. The live sampler reads keeper history. Local fixtures run `simulateTransaction` on a disposable
validator without submitting transactions. The older `baseline-*` and `base0-cu.jsonl` files from the
interrupted run are superseded. They include incompatible binaries or earlier fixtures.

- Agave 3.1.11, cargo-build-sbf 4.5.0, tools v1.56. Both measurements use SBPF v0 because this local
  validator rejected v3. The deploy-target v3 compiled independently with ELF flags 3. The baseline
  used a 1.4M local limit to measure over-budget paths. The patch used 400k. Absolute-second ring offsets
  cause small run-to-run differences. The bench rejects samples that cross a clock second.
- Each room has eight Homes, all with 12 occupied pads, two Cold slots, Cycle 3 and three carried copies.
  Either one human and seven bots or eight humans play. Each human has one active 10× Send It.
  Synthetic observations fill 301 SOL seconds and all 33 sets of 13 buckets. The workload checks actual
  listing, sweep and liquidation event counts. The last row sweeps all eight players, liquidates every
  human and matures the last pad on eight Homes after the change, versus four before.
- Odd ticks refresh the street. Even ticks check maturity. Only dirty Avatar seats are written back during
  play. The bell still writes all seats. The market walks physical ring slots, volatility keeps validating
  timestamps after saturation, integer distance uses floor square root and income widens on overflow.
  These are ordinary ticks. Bell, settlement and release require separate devnet measurements.

### Repeat locally

From `backend/`, use the same platform tools and the same v0 build options in a clean checkout of
`893db49` and the candidate tree. Keep each output in a separate temporary directory. The bench uses
the candidate SDK for both binaries. The local forwarder reproduces the legacy Crank CPI account order
and has no scheduling logic. Never deploy it.

```sh
cargo build-sbf --tools-version v1.56 --arch v0 --manifest-path programs/crasho/Cargo.toml --sbf-out-dir "$OUT"
cargo build-sbf --tools-version v1.56 --arch v0 --manifest-path sdk/bench/legacy-crank/Cargo.toml --sbf-out-dir "$OUT"
CU_LIMIT=1400000 bash sdk/bench/local.sh tick "$BASE/crasho.so" "$OUT/legacy_crank.so"
CHECK_RECEIPT=1 bash sdk/bench/local.sh tick "$OUT/crasho.so" "$OUT/legacy_crank.so"
bash sdk/bench/local.sh claim "$OUT/crasho.so" "$CORE_SO"
```

Set `BASE` to the baseline output directory, `OUT` to the candidate output directory, and `CORE_SO` to
a local dump of devnet Core. The harness starts a fresh loopback validator on port 18991 per run and
stops it on exit. A late validator or clock rollover invalidates the run. Retry with idle ports.

## Replay evidence

A production Vite build served locally in Chromium loaded `/replay/85` against settled devnet history.
[Desktop](replay-85.png) · [390 px mobile](replay-85-mobile.png) · [Every check and VRF output](replay-85.json)
· [Solana undelegation receipt](https://explorer.solana.com/tx/3XKb3QtPPT1sPmhh3N3nUSyrzEN8Rr12bz6Cmfg6byKzHPZdZZg2eLpKLmf3n8LGKS2dNnDzuoLCb8GExun1cc14?cluster=devnet).

The page checked five refreshes, six sirens and seven ordered VRF outputs. **210 matches, zero differences,
six unrecorded.** The 199 nonempty listing IDs and sockets matched. The 115 generated SHA-256 blocks
and final seed matched the released account. The seed was
`57e6cc4dd5932a4107300cb0d638b65437879cdeedad7dffb07271b2039b2d18`.
Room 85 predates this change. Its history lacks all five Insider outcomes and the fourth vault's identity.
Those predictions remain unverified. The legacy path reads the final committed prefix from Solana and
replays successful TEE transactions in order. It depends on both archives remaining available.

New matches keep callback outputs and exact draws in an ordered private tail on RoomSecret. The browser
checks finalized program logs from the matching room's `close_room`. A local close simulation emitted
the exact **1,234-byte** Rust fixture at **48,612 CU**. The Rust test regenerates
[the common fixture](../../backend/sdk/bench/replay-v1.hex) with the real draw functions. The browser
matches all eight refreshes across three modes and Mega whales. Tampering with listings, vault, Insider
or final seed produces differences. Truncation fails. Above 6,000 bytes of records the program retains
the committed PDA and its rent instead of risking log truncation. An overfull tail is marked incomplete.
These checks establish consistency with recorded callback inputs. They trust the RPC history and the VRF
program and do not independently verify a VRF proof or prove secrecy of live transaction history.

## Attestation and Core

- [Browser attestation](attestation.json) passed at **2026-12-19T15:00:23.770Z**. Chromium loaded the
  production verifier chunk and called MagicBlock SDK 0.18.0 `verifyTeeRpcIntegrity` directly against
  `https://devnet-tee.magicblock.app`. The SDK verified the Intel TDX quote and fresh challenge.
  The client repeats this on connect and reconnect. Unexpected endpoints, failures and a 20-second
  timeout yield a warning. There is no server badge, pinned game measurement or permission-list audit.
  HUD behavior during an actual sponsored match still needs devnet verification.
- [Core simulation](claim-local.log) used the public program binary for
  `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d` on the local validator. At **20,709 CU** it verified
  Mertpooh, the connected owner's address, PDA update authority, v1 URI, emptied pad and sequence 0 → 1.
  The asset address in the log is local only. The owner pays fees and rent and signs after undelegation
  because settlement can precede Home release. The program has no instruction to update exported assets.
  Versioned web metadata and an upgradeable program still depend on the operator preserving v1.

## Checks

| Directory | Command | Result |
|---|---|---|
| backend | `cargo test` | 82 passed, one opt-in workload ignored |
| backend | `CRASHO_BENCH_MARKET=/tmp/r19-market cargo test captured_market_tick_workload -- --ignored` | Passed separately on a read-only devnet Market snapshot |
| backend | `npm test` | 32 passed |
| backend | `npx tsx --test server/tests/round19.test.ts` | 5 passed separately from the package glob |
| backend | `npx tsc --noEmit -p .` | Passed |
| game | `npx tsc --noEmit` | Passed |
| game | `npm test` | 78 passed |
| game | `npm run build` | Passed |

The Home compatibility test asserts 912 bytes including discriminator, 48 bytes per Pad, every existing
Home and Pad field offset, empty history from zero journal bytes, and byte equality outside the reserved
region after writing all nine journal words. SDK tests decode split words. Release and Cycle tests exercise
the journal. No persistent account migration is required.

## Claude's deployment and verification checklist

1. Drain rooms, check outstanding releases, review the changes and regenerate the Anchor IDL. Compare
   `claim_owned`, account order, errors and discriminators against `backend/sdk/src/idl/crasho.json`.
   Build the actual SBPF v3 artifact and upgrade the existing CRASHO devnet program. Verify the deployed
   binary and rollup recognition with `scripts/dev/program-check.ts`. Preserve Config, Home, Profile and Week.
   No replacement PDAs, setup reset, new signer or Core deployment are required.
2. Deploy the matching SDK, IDL and server together. Keep one matchmaker, the existing recovery journal
   and the v3 artifact used by its build check. Pin `CRASHO_TRUST_PROXY` to the actual immediate peer behind
   the reverse proxy. Review startup recovery alerts before admitting traffic. Check `/health`, `/rooms`
   and `/home/:owner` for the correct program, network, journal fields and rescue eligibility.
3. Publish the game from the repository with its sibling SDK available at build time. Use the current
   production `VITE_CRASHO_SERVER`, serve `dist` at the origin root and apply `game/vercel.json` or an
   equivalent deep-link rewrite. Verify all 64 `/owned/v1/{id}.json` URLs and image URLs at
   `https://crasho.vercel.app` before enabling claims. Preserve those files and the v1 catalog.
4. Run Solo and eight-human PvP with full pads and one Send It per human. Capture
   `SINCE=<start-unix-seconds> ROWS=/tmp/ticks.json npx tsx scripts/tick-cu.ts`. Confirm real samples,
   check ordinary maxima against 300k and inspect bell and failures separately. Confirm Magic Action
   settlement, all Home releases and normal rent recovery. Verify secret allocation, TEE read denial
   during play, reseed callbacks, the finalized `crasho-v1` log and a new replay with zero missing or
   different draws. Hard-refresh `/replay/85` as the legacy control.
5. Check the attested HUD, Proof timestamp, reconnect and results. Block the quote or collateral request
   in a test browser and verify a visible warning replaces the badge. Repeat once with normal networking.
6. Use a funded devnet test wallet with an eligible copy. After release claim in My Base, inspect the
   Core owner, asset PDA, name, art and URI, then reopen the dashboard and check the missing copy,
   sequence and explorer link. Check that an old sequence, wrong owner, contested copy or bound Home
   fails. Simulate insufficient funds and verify atomic rollback.
7. Queue two Solo requests from one IP, then the same owner from different IPs. Confirm waiting positions
   through launch and play, independent clients progressing, and admission after closure. Check shared-IP
   PvP in one room. Reverse a human raid in another room within 300 seconds and verify no reverse
   insurance payout. Earlier settled Wen stays paid. Bank three bot thefts across rooms, reject the
   fourth and confirm reset at UTC midnight.
8. Exercise Rescue with the matchmaker offline on a delegated Home and an undelegated bound Home.
   Verify early refusal, then owner release after the bell or recovery deadline. Check the closed-room
   case with an empty, system-owned matching PDA. Confirm `in_room` clears and the wallet can requeue.
