# Round 28B | Chain, MagicBlock and sponsored nights

I read the three Round 27 reports against 712d5f8 and worked in the shared worktree at 7ed5f10. All changes are local. The live program, IDL and service remain unchanged. Devnet access was read-only. Local tests used disposable identities and isolated ledgers.

## Changes and evidence

1. **One closing instant.** `safety::playing` requires LIVE and clock time strictly before the recorded end. Action dispatch, Tick and point awards use it. Late inventory callbacks may reconcile an existing operation. The Bell and delayed host path cannot extend scoring. Rust tests cover the last second, equality, late Bell, grace, recovery and an already ended room.
2. **Send It.** Release freezes remaining exposure in existing Home storage. A fresh live observation resumes it. Gaps, cached samples, time between rooms and carried inventory cannot run out the clock. The final live price can liquidate before survival credit. See `send_it_release_and_two_room_gap`, `send_it_ignores_cached_samples_and_checks_final_price` and the game survival/liquidation tests.
3. **Versioned replays.** The new transcript starts with ff, version 3 and SHA-256 of the ordered catalog rows (tier byte, coin byte, little-endian u32 rate). The reader rejects unknown tags, digest mismatches and unknown legacy deployment ranges. It selects legacy code from the finalized opening transaction. Seven loader upgrade signatures are in [deployments.json](../../backend/tests/archives/deployments.json). The inspected interval starts at 534821625, switches street rules at 534863762 and ends at 534879905 inclusive. No fallback tries decoders against expected results. CI reads real retained account bytes in [archives.test.ts](../../backend/tests/archives.test.ts). The checks below include a separate read-only run fetching the indexed transactions from public RPCs.
4. **Rewards.** Settlement writes a persistent program account at `awards + room`. Each human gets owner, seat, Week, delta, cumulative total, sequence, badge bits, eligibility, attendance, units and independent consumed bits. `redeem` performs the CPI and sets its bit atomically. It fixes the board, player, next sequence or destination ATA, mint and amount. The server checks the receipt before closure and retries outstanding outputs. The WEN worker also checks the receipt before moving private funds, skips redeemed seats and confirms the on-chain bit after withdrawal. A regression test rejects missing and mismatched receipts and covers retries. SOAR requires the one-time authority transfer below. The host still controls private WEN funding and service availability. It can withhold funds. Transfers made independently from that treasury are outside the receipt guarantee. A positive score plus a banked delivery or permanent steal qualifies for 5/3/1. Ties use deliveries then lower seat. Published in both READMEs and [BUSINESS.md](../../BUSINESS.md). CI covers pickup exclusion, the eight-owner settlement packet (871 bytes) and ranking.
5. **Week and float.** Per-owner per-Week totals survive eviction from the top 20. Rust covers eviction, re-entry and rollover. Only visible legacy totals can be initialized from the old board. Switch at a fresh Week. The host atomically reserves the entire roster against wallets, IPs, UTC day and outstanding peak float before opening. It deducts refund liabilities and protects a 50M lamport floor. The quota endpoint reports measured, returning, first-room and peak amounts. Room sends and indirect commit returns are reconciled from finalized transactions after release and product delivery. Missing evidence keeps the hold. A single process owns each durable journal. Tests cover insufficient funds, later-member failure, restarts, midnight, duplicate owners and double reconciliation.
6. **Bot sends.** The worker checks level, gate, stun, vault, lock, distance, cooldown and closing time, suppresses a repeated in-flight target and reads back movement. Movement regression tests cover the exact stun boundary. For the comparable rate run `cd backend && node --import tsx scripts/er-rate.ts 109 110`. Page finalized ER signatures mentioning the Room PDA in groups of 1,000, deduplicate and divide rows with non-null err by all rows per room. This includes other senders and excludes preflight rejections. Baseline 109 was 107/3,836 (2.789%) and 110 was 237/4,292 (5.522%). Repeat on new full-length bot rooms after rollout. The final local 60-second room measured 1.43%. The hosted target remains open.
7. **Market.** The transcript records the accepted SOL sample and window end, signed basis points, realized volatility, sampled roll and outcome. The replay displays the observed window and distinguishes gaps. Normal sirens use a 30-second return. The separate guaranteed dump event uses the existing 300-second rule. The recorded market input comes from the program. Independent oracle history was unavailable.
8. **Draws and speed.** New transcripts include the opening VRF draw, bot order and contested drop details including the pickup seat when recorded. Reconstruction checks the draw, without re-simulating movement. The public index stores transaction pointers. The browser checks ledger evidence independently. `/proof/<id>` serves an existing index or a pending status and starts backfill. New rooms schedule indexing on close. History availability, RPC throttling and first-time backfill can exceed three seconds. Missing, incomplete and unsupported records never count as passes.
9. **Avatar lifecycle.** Spawn and release use EphSystem. The local harness inspects the confirmed transaction logs for deprecation warnings.
10. **Host a heist.** One 0.01 devnet SOL test transfer buys one scheduled event. The server checks the finalized canonical System transfer and memo, exact signer, treasury, amount, genesis, time window and single use. Invitees prove a session and must be ready at the deadline. Four to eight owners play, with remaining seats disclosed as bots. Refunds persist the signed transaction before sending. The public booking receipt links payment, room, settlement, attendance and awards. Attendance requires a settled delivery or permanent steal from another human. See BUSINESS.md for measurement, costs, commercial gates and remaining custody risks. EARNING.md and ECONOMY.md now point there. Payment rejection, concurrent reuse, restart, cancellation, roster and return-count tests run in the backend suite. The offer was exercised at 390×840 through artwork selection, wallet picker, back and dismissal. No browser wallet payment was sent.

| Room | Legacy rules | Draws verified in CI | Indexed verifier, elapsed ms |
|---|---|---:|---:|
| 91 | 1 | 216/216 | 939 |
| 109 | 1 | 216/216 | 689 |
| 110 | 2 | 216/216 | 690 |
| 111 | 2 | 215/215 | 665 |

One sequential Node run of `indexed(id,hints)` per row using the bundled signature hints. Includes fresh public RPC transaction and archive reads. Excludes page load, rendering and index construction. Historical archives cannot acquire the additional v3 fields. The variable transcript is bounded by 10,240 bytes. Check capacity before enabling hour-long rooms.

## Claude's ordered rollout checklist

1. Apply the client integration below in the UI worktree before building. Keep matchmaking closed during migration. With the old server still running, settle or recover every old room and drain all WEN, SOAR and claim jobs. Back up the durable data directory. Old rooms have no entitlement PDA. A clean Week boundary avoids carrying forward incomplete totals for evicted owners. Confirm the existing game has contiguous boards for this Week and next Week.
2. From `backend`, run `cargo test`, `npm test`, `npx tsc --noEmit -p .`, `bash scripts/build-v3.sh` and `anchor idl build -p crasho -o target/idl/crasho.json`. Compare with `cmp target/idl/crasho.json sdk/src/idl/crasho.json`. Check program data capacity, upgrade authority and rent. Upgrade the existing program using the team's normal devnet release procedure. Confirm the finalized loader slot, deployed bytes and ER refresh. Pin the last verified pre-v3 range only after checking for intervening upgrades.
3. Upgrade the published Anchor IDL using that same build, fetch it back, compare it and distribute the checked-in SDK JSON with the server and game. Do not reinitialize Config, Market, Keeper or existing product accounts.
4. Verify the existing WEN mint, private supply, host treasury and SOAR boards. Only for missing products, use `npx tsx scripts/setup-products.ts "$HOST_KEY_PATH"` before transferring authority. Run `npx tsx scripts/reward-policy.ts inspect "$HOST_KEY_PATH"`. Cross-check its public game and mint independently. The Config admin runs `npx tsx scripts/reward-policy.ts init "$ADMIN_PATH" "$GAME" "$MINT"` once. Then the current SOAR authority runs `npx tsx scripts/reward-policy.ts transfer "$HOST_KEY_PATH"` once. Confirm the policy PDA is sole authority and the board offset matches. This is an authority migration. An old host binary cannot undo it.
5. Verify host funding, Keeper and action escrows, the payer for first vault rent, refund liabilities, quota overrides, and the client treasury pin against Config. Keep one writer on the backed-up `CRASHO_DATA_DIR`. With the service stopped, backfill additional closed room numbers using `node --import tsx scripts/index-proofs.ts <ids...>` against that directory. Check pending rooms. Preserve the journal on release.
6. Start the matching server with the current persistent volume. Check startup policy verification, Week, TEE, oracle, products, `/health`, `/quota` and `/proof/91`. Serve the game build with the same backend origin and route rewrites. Smoke-test unpaid, refunded and delivered events, a qualifying prize, duplicate redemption rejection, score order, Bell, releases, and the new replay. Compare finalized host debits and per-room ER rates before opening normal traffic.

### UI handoff

The title import is already in the parallel session's `titleControls.ts`. The invite, registration and lobby credit hooks are in the allowed network module. The 3D sign needs one call in `game/src/online/arena.ts`, outside my write scope. In the async arena function, immediately before the declaration containing `buildTown(world)`, insert

```ts
if (new URLSearchParams(location.search).has('night')) {
  await (await import('./bookingInvite')).installStreetBanner(world).catch(console.warn)
}
```

The installed mesh uses existing art. Verify the sponsor sign from the street camera on a booked match. No other game files outside the allowed paths were edited in this session.

## Verification

- Backend `cargo test` passed 99, failed zero, one ignored. `npm test` passed 66 including archive, v3 tamper, booking, receipt and reservation regressions. `npx tsc --noEmit -p .` passed.
- The SBPF v3 build produced a 1,138,576-byte ELF with flags 3. Anchor rebuilt the IDL and `cmp` found no difference from the tracked SDK JSON. The JSON change remains in the worktree, per the no-commit instruction.
- Game `npx tsc --noEmit`, `npm test` (113 plus 76 word-budget screens at each of two sizes) and `npm run build` passed with the parallel UI changes present. Scoped `git diff --check` passed.

## Local booking evidence

The harness exercises the booking service, SDK, Host and program directly with disposable signers. The HTTP wallet flow is a separate client surface. Local signatures below refer to temporary ledgers that were stopped and removed. They have no public explorer URLs.

**Below minimum** — no registrations, one finalized System transfer with memo and a full 10,000,000-lamport refund. The buyer went from 100,000,000 to 99,995,000 lamports after its network fee.

```text
Booking 8b4d87e4382ff3660630ffdb3243bc04
Payment Wta7evRy9Aipck4TWi6K6jytwX5gJSiK92Ner5z5rEpZhzwngnje4qJKsM9ePJ6SA9Jp3ZaX49R33pgJqm8vSNA
Finalized slot 8
Refund QcThnk2fSGA2CWn7dtcac3W1jNYP6dJMrAbceHrP6u3NaET3EjpWw8Hd5zvCKpKoyFPewUDM6cBfkXR5n3o6xYS
```

**Failure after binding** — a separate four-owner run with the bundled production-fee VRF binary opened room 0 and stalled at ER reseed. Host recovery aborted the unstarted room, verified release, closed the room, then finalized a refund. Both Avatar transactions passed the no-deprecation log assertion. The room's abort debit was 69,906,976 lamports before session and enrollment costs.

```text
Booking ef42b95ef7badd7908831ed283377c28
Payment 4FZsj6Ea7cLt2sD6bK7maxURoUVWFsmQnJB2xf68EntH6WkdtaA512xc72c3MPGdYff2NaT94JSDat1DW2S9iztv
Finalized slot 9
Spawn 2cYzQx9ecunKvv7nUoThwtjvhvnuTxKLLV3bSL4oSJbn5RmFZmkdPCjxb3WEp9bcaTLA7yec6kzpqNuruyZaYbiK
Despawn 544eb5W7YM5RhEtkpgBH77jt6zyepGHJqHCR1Xr2SjawP4t8gmkJh6RhUssCwXdo8Po3doE73Poe58jnLGXpCQPZ
Close 2EoXEw1s1wj2MfSroJdmcm1KQ1yACRYr6FVFZfE7RDMsAmSHfntwTd3CM8X2xeBQGiqthpKaSciMXMsPufscS8Yi
Refund 4Ywy2V6szxW7Zn1LFuykr2jVvFpjhGTL4Xw58xcmuEKF2fJgE32BZVagt4BMxz7qP8eGSSgMJsWMB3iWyVX18dKF
Recap refunded, 4 invite opens, 4 enrolled owners, 4 bot seats, 0 qualified finishes
```

**Delivered night** — the [saved public receipt and local evidence](booking-local.json) contain the exact owners, scores, signatures and bot counters. The [raw v3 close archive](../../backend/tests/archives/local-v3.json) is a CI fixture. Each local run started a new genesis, which is why every room number is zero.

```text
Quote 91e335839d4154651aac9c0ea84f8777, art 0, 1 room, 10000000 lamports
Sponsor DuBMQcq5Te87HmDzW18VNmdxzWF28q4asHBRgFBTqAdS
Treasury C9rjkuy2u1cY9tyzfN5hhhVHENNWdUxPigUyfVcW2SHE
Payment 2tymae1saT4oBRoAFLVt57ft7Tz4jGoBgEPr4wQo81wGobdHWSPAALvU5bYxFY3E3xztAC1C23QS8URU8aTCJXeQ
Verified at finalized slot 9. Second verification rejected.
4 invite opens, 4 signed registrations, 4 joined owners, 4 active bots
Room 0, both VRF queues fulfilled, 8 Avatars
Market tick 5MS4sctHNAz3nziEdA7YFJ3uJcHEQhhdZdz1VkRJQQaJNTBEKcK3HJUcJpujDRR5x9CkMB5FZNCjXaKURadbWQBZ
Start 5HFUCjj33H2ob7MbN2ELth7uECgvtnSZfLm3KdH9snF5fpepvqmLS8TohEvYSBMFhYfmTnTQhLJmdAYtxe2Nw1gR
Live 1797710473 to 1797710533, Week 2971
Magic Action settlement 5tmK6AUP3SMBjS6ZPkrB2LPQGxj7RQowMTwRvbt8emxM2vWcTFnrZu4FkFvJZKaApNCQVdk2orc2tBReciRnyEq9
Close 4mJdAjtuKMM5qpo4NBkg3LhGjje9uLcdRcfBEEsE7xbjpyhdTfdShL3HcByoR7RsPqkHB1NhG4WKrLzfunAzz9xP
SOAR 4 of 4 submitted. Replay v3 52 of 52, roll 36, Slow.
Recap delivered. Qualified 0, returns 0, prize units 0.
```

The four enrolled test owners signed joins and stayed idle. The four bots played. This demonstrates exclusion of idle seats. The delivered run did not exercise a positive WEN transfer or a qualifying human finish. The single real SOL account read supported opening. The rest of the local minute lacked continuous oracle history and the replay marked the window incomplete. No synthetic sample, callback or settlement was inserted.

**Measurement.** Four sessions cost 7,632,480 lamports, or 26,213,920 including SOAR enrollment. Opening through delegation and Avatar creation cost 121,710,056 before credits. The final room ledger debit of 74,163,656 matched the independently measured host change exactly. Earlier reconciliation missed a separate 528,000-lamport human Home credit. The worker now includes credits between the room's own signed Home writes. Total including enrollment was 100,377,576. The test transfer is separate from costs.

**ER failure rate.** After correcting the queue, an initial 60-second run had 20/867 failures. The observed failures were 18 oracle submissions and two Send It attempts without a complete window. The final run staggered the welcome requests and checked the market window before submission. All four bots reported zero rejected steps (682 sent), four successful grabs and no action failures. The full ledger still recorded **12/842 = 1.43%**. The interim read at 667 signatures showed nine same-slot VRF failures and one missing request. The last two failures were not individually classified before teardown. See MagicBlock's [VRF error definitions](https://github.com/magicblock-labs/solana-vrf/blob/cacbdd8213727fbf1747a52bb394a32f5f881e4d/api/src/error.rs). The aggregate missed 0.5%. Keep all oracle and scheduler attempts in the denominator on the hosted retest.

### Reproducing the integration run

Use an isolated macOS arm64 workspace. The harness starts and stops the validator, ER, read-only price bridge and two VRF services. It uses loopback for every write. It needs the actual SOAR executable and network access for a public SOL observation. There is no local TDX attestation claim. The test clock uses the local 60-second minimum and the local quote has a shorter lead time.

- Use Agave 4.5.0-rc.1, ephemeral-validator 1.1.1, the local dumps and VRF oracle 0.4.1 distributed with the 2.2.0 package, and the empty Sc9 test queue JSON from 0.12.0. The 2.x validator itself hit an LMDB permission error here. The harness initializes the full Sc9 queue from the earlier empty snapshot retaining its delegated owner. Agave 3.1.11 could not decode the commit.
- Build the unchanged game program sources for the local loader using the build script's toolchain with `--arch v0` and a separate output directory. Use the v3 binary for the actual release. Build [MagicBlock's published VRF source](https://github.com/magicblock-labs/solana-vrf/tree/cacbdd8213727fbf1747a52bb394a32f5f881e4d) with `cargo build-sbf --arch v0 --manifest-path program/Cargo.toml --features ephemeral-test-queue`. This [upstream local feature](https://github.com/magicblock-labs/solana-vrf/blob/cacbdd8213727fbf1747a52bb394a32f5f881e4d/program/src/fees.rs) enables the ER test queue fee convention. Do not use that test configuration for deployment.
- From `backend`, set `LOCAL_VALIDATOR` to the Agave test validator executable, `LEGACY_ER` to the 1.1.1 ER executable, `MB_ROOT` to the 2.2.0 installation's `node_modules/@magicblock-labs`, `MB_EMPTY_QUEUE` to the empty Sc9 file, and `CRASHO_SO`, `SOAR_SO`, `LOCAL_VRF_SO` to the three local binaries. Run `node --import tsx scripts/booking-local.ts`. For the minimum check, set `REFUND_ONLY=1`. The script logs the quote, payment, joins, settlement, recap and cost before removing its temporary ledger.
