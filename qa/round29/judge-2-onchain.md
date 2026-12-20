# Round 29 · Judge 2 · On-chain engineering

**8.4/10.** I reproduced the deployed binary and verified real settlement, but the host still controls prize funding and refunds, an ambiguous opening can block matchmaking, and the replay accepts a Bell that recorded no result.

20 December 2026 · `backend-v2` · `79909cb` · Solana devnet. I inspected the current sources, hosted replays and ledger evidence before reading [Round 27](../round27/judge-2-onchain.md), [28A](../round28a/REPORT.md) and [28B](../round28b/REPORT.md). I opened no rooms and submitted no transactions. Room 114 was already in progress when I observed it. I distinguish observed failures from risks inferred from the code. Rust filenames refer to `backend/programs/crasho/src`, server filenames to `backend/server/src` and client paths to `game/src`.

## What to keep

- **Reproducible release.** I rebuilt a clean Git archive offline with the locked dependencies, platform-tools v1.56, target `sbpfv3-solana-solana`, release flags `-Zremap-cwd-prefix= -C link-arg=-z -C link-arg=defs` and LLVM stripping. The 1,141,904-byte v3 ELF matched [ProgramData](https://explorer.solana.com/address/2avdFgM5oCCgaFia7q5FKms3mJqc7jQaoXq1aRDBXmHB?cluster=devnet) at slot **534,898,442** on the public Solana RPC, MagicBlock base RPC and TEE. SHA-256 with trailing zero padding removed was `4abdb840855dbce08e711548fcd17a1d6e6074261c7862eb83847a33e511d311`. The existing ignored local binary was stale at 1,138,576 bytes. The [published IDL](https://explorer.solana.com/address/EQaFHMDo3ennPCS4maKNMmQq7vxbX1UijMoVTSNTV7B1?cluster=devnet) decompressed to identical SDK JSON, including all 75 instructions.
- **Consent and replay protection.** Monotonic room IDs, unique owners, two-party joins, a typed and expiring session PDA scoped to CRASHO, exact-message sponsorship, owner-only sequenced Core exports and detached-Home checks before closure are meaningful protections. See `lib.rs:305–333,533–552,1765–1786,1840–1858,2238–2248,2332–2348`, `safety.rs:25–70` and `trust.ts:34–94,300–333`.
- **Real settlement and score authority.** Room 113’s scoring Bell gave seat 1 1,128 points and the human zero. [Validator-paid settlement](https://explorer.solana.com/tx/4xoMcNKHewTRCDigMxbYvCHGTDE6g7EaEDWUZ94x8cQvkerzCgDi519gfy27jnuEzJdardckiANNawquNfqUs9sK?cluster=devnet) invoked SettleRoom on undelegation at slot 534,901,422. The [481-byte entitlement](https://explorer.solana.com/address/7u3kBQRYpXN8b3Wv3UZPev13DAu6ABAmbxy8HhQedwRm?cluster=devnet) survived close with Week 2971, human seat 0, delta and units zero, sequence 1 and consumed mask 1. [Redeem → SubmitScore](https://explorer.solana.com/tx/3MgHqJZ1Rj15rWUcwcKM5QitMfPk8HG28BMZ2QxWcQhat5Sf729hqQyRbMnTnsQpWRo7dN2aFjw2XaY8UZKge62i?cluster=devnet) followed at slot 534,901,456. I read the [SOAR game](https://explorer.solana.com/address/8kVCoYvHH5iLx5cyerKYxsW4eneMEREfFARnPmXUh7DU?cluster=devnet) and confirmed its only authority is the [policy PDA](https://explorer.solana.com/address/23f5onaDqQpm2udyqmBWxLH2529uQxyzQAGgtrf8x6X1?cluster=devnet). [Explorer settlement](judge2/settle.jpg) · [Award history](judge2/awards.jpg)
- **Historical replay works again.** Hosted [91](judge2/91.jpg), [109](judge2/109.jpg) and [110](judge2/110.jpg) each gave 216 matches and zero differences under v1, v1 and v2 respectively. [113](judge2/113.jpg) gave 236/236 under v3, including seven starter sets, four sirens and a contested drop. The fourth SOL window correctly disclosed missing data. The client checks oracle transaction signatures and ordered outputs. Inner CPI bytes and historical execution still depend on the RPC. See `replay/oracle.ts:35–87`.
- **Tests worth retaining.** The clean archive passed 99 Rust tests. The one ignored workload also passed separately against a fresh 9,312-byte TEE Market snapshot at slot 1,098,635,183. That is a CPU exercise. All seven archive tests passed, including negative decoder cases. Only real ledger reads count toward the chain measurements below.

## Failed transactions in real rooms

I ran `backend/scripts/tick-cu.ts` with `EVERY=1 SINCE=0` separately for `ROOM=109`, `110` and `113`. I independently paged finalized Room PDA histories on both networks, checked every failed receipt by payer and logs, cross-checked ER counts with `scripts/er-rate.ts` and decoded each scoring GameOver. A successful tick may be a no-op. The table counts signatures mentioning that Room PDA, excluding preflight-only errors and transactions touching just other accounts.

| Room | Successful / failed / unread ticks | Tick CU p50 / p99 / max | Scoring Bell tx CU | ER failed / total | Base failed / total |
|---|---:|---:|---:|---:|---:|
| 109 | 600 / 0 / 0 | 89,367 / 98,708 / 156,340 | 129,985 | 107 / 3,838 (2.79%) | 3 / 17 |
| 110 | 600 / 0 / 0 | 83,839 / 97,328 / 154,502 | 143,486 | 237 / 4,294 (5.52%) | 4 / 18 |
| 113 | 600 / 0 / 0 | 83,544 / 102,959 / 166,735 | 144,199 | 7 / 3,519 (0.20%) | 2 / 16 |

- **109** had 95 host Step/Locked, three Grab/Empty, two YoinkStart/Rehold and seven oracle VRF/Immutable failures. Seat 3 won with 734.
- **110** had 126 host Step/BadLevel, 29 Step/VaultShut, ten Step/SweptStun, six Step/Locked, 58 Grab/TooFar and one [RequestReseed/Immutable](https://explorer.solana.com/tx/3n6Y4shXQ1q9jVUXPiVRs3A9iHfuP1nS2LyCmkge51yL91SggWCa9eCTTuobAGmXQCj6zp2mwFxLAAaZqkws21rj?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app). Another signer had one Step/Locked. Six oracle calls failed Immutable. Seat 1 won with 697.
- **113** had seven [oracle VRF/Immutable](https://explorer.solana.com/tx/2mMbTuszKWaG4cyoJEwSNpma2H5xuYVXpdqtLXWXEATvJ9XDJiZ6ydhwHYiTfwJ3qhoVAD5VGDD8GoKRfa6U5yVe?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) failures and zero failed host gameplay transactions. All nine base failures across the three rooms were oracle-paid VRF error `0x1` [as seen in 113](https://explorer.solana.com/tx/aZJCnFEN1C7XnxQxTZK1rd2VnhQj4G2s2tT2auWeDdyN6ctnGmoB449H8oYD54cmynqRaCSLgJEYcEZ6NuwEPUd?cluster=devnet). The old rooms each had two more successful ER signatures than the Round 27 snapshot. The failure counts agree.
- The sampler reported **zero Bells** in all three rooms because it selects RoomSecret and Bell omits it (`backend/scripts/tick-cu.ts:14,68–78`, `lib.rs:757–768`). Counting the scoring Bell requires a separate lookup. A zero-failure Tick summary alone would have missed all 351 ER failures above.

### A qualifying payout on the current release

I followed [room 114](https://crasho.201-18-198-162.sslip.io/proof/114) through close. Its [Bell](https://explorer.solana.com/tx/EGKCfsh8wH2LguknE3rvcfxwa36oW3HkNkvA2D22UpS27x1ebttPGxzTTpZBmZpLKLuUZmUULh19effNe2WJE2V?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) recorded seat 7 winning with 937. Seat 0, the only human, scored 130 and finished eighth overall. The live room showed one delivery. I verified [settlement](https://explorer.solana.com/tx/2kyFscmbyYUVQtXAS9eVoy4kGiT31qgknzRfou4qSm91tBkaYv7Ky1WVFXga8tiYbd9etgHpDGxm6UNoCNzWfbmh?cluster=devnet), [SOAR submission](https://explorer.solana.com/tx/61SuVmmxeDAs36hHHQ96g6k4YfPhLd6KX68Axfv93F8Zrem81kJCbCESbQG5EzewajmVNsvucWgp8CXVz9NgSiwQ?cluster=devnet) and [withdrawal](https://explorer.solana.com/tx/2ocdEBNZSgtuD4g7CGxgFFBpQW82BNh9T1gs2575Mv8qcqQbXmpM3G4Sve34Er5yagEPEHTrVoXB4HUeW5WmETku?cluster=devnet) at finalized slots 535,036,932, 535,036,955 and 535,036,979. The [award](https://explorer.solana.com/address/6iMAFNHnTNRwuz8jLxtqk9rkTeNvgVkVRqw1drYAc7np?cluster=devnet) had delta 130, five units, both eligibility flags and consumed mask 3. The canonical [player ATA](https://explorer.solana.com/address/F4oKpu8atZMBwxj28V2S8UfZkf8GLmmfkfND8r6FNkVN?cluster=devnet) received **5 zero-decimal devnet WEN**. The private transfer remains server-reported. This payout follows the published human-only rule.

The additional Room PDA scan found 7/3,776 ER failures (0.19%), six oracle Immutable and one host RequestReseed/Immutable, plus two oracle failures in 16 base transactions. No bot action failed. I counted the reseed transaction once, separately from the server retry message.

## Top 10 fixes to reach 9/10

Ranked by impact. S, M and L indicate small, medium and large engineering changes.

### 1. Fund prize obligations before admitting rooms · L

The [mint](https://explorer.solana.com/address/EXH7RRBikastpFnqNP5fUBwCtXFHRRQm1cpYe3xRkqCG?cluster=devnet) showed 1,000,000 units and the live host as mint authority. The [policy vault](https://explorer.solana.com/address/GKpNNzMhY2RyJGpeWcTmJnw6Z5cJRnSDfEGCB1Y4YgKP?cluster=devnet) was absent before 114 and held zero afterward. The worker funds it inside the withdrawal. The program enforces destination, amount and single redemption, but the host can withhold funding. Rotating the host also changes the derived mint, game and relay identities (`wen.ts:50–61,98–100,162–166,193–234`, `soar.ts:8–15,28–33`, `rewards.rs:148–165`).

Separate the fee payer from issuance and treasury control. Pin product addresses independently of the current host, revoke issuance or govern it separately, and reserve the maximum eligible payout per room from a capped, prefunded pool. Keep the private payout path with a timeout claim against that reserve using the same consumed bit. Test host rotation with unsettled awards.

### 2. Recover the next room ID after an uncertain opening · M

The server reserves ID N before sending, but RoomRunner learns N only after the opening returns (`host.ts:206–210,220–235`, `rooms.ts:65–69`). A lost or dropped send with a recorded signature survives `cancelUnsent`. If it never landed, Config still points to N. Startup scans only IDs below the counter, and another reserve for N is refused (`index.ts:123–135,235–242`, `trust.ts:192–199,216–235`). This can stop **all new rooms**. A missing signature also stalls reconciliation indefinitely (`accounting.ts:39–59`).

Persist each opening attempt with its signed message, last valid block height and roster before broadcast. Reconcile pending IDs including the current counter on restart and periodically. Recover a landed room, charge only proven fees on a failed transaction, and retire a provably expired unsent attempt so N can be reused. Preserve the hold and alert on unresolved history. Test a process exit before send and a lost response on both sides of finalization.

### 3. Make booking payments recoverable without the buyer’s browser · L

The wallet sends SOL directly to the host. The client then posts the signature for verification. An in-window transfer can finalize after the tab closes, remain an unknown liability, and lose its quote after expiry plus one day (`online/booking.ts:158–184`, `booking.ts:111–115,136–138,160–173`). A refund with an expired blockhash and no status stays pending at `booking.ts:319–331`. Session and claim approvals check daily budget without the room flow’s refund-adjusted float guard (`index.ts:89–96,365,397`).

Create a booking escrow PDA in the payment transaction, bind its quote, payer, artwork and deadline, and permit one delivery or timeout refund. Until then, independently index finalized treasury transfers by memo, retain unmatched payments, reserve refund principal across **every** sponsor route, and reconcile expired signatures before replacement. Exercise tab closure, a stopped host and duplicate verification against a real validator.

### 4. Verify the scoring Bell and the player’s receipt in the browser · M

I ran the tracked `indexed()` against real finalized RPC data twice. Room 113’s [immediate Bell](https://explorer.solana.com/tx/65GUpsVZHmV7QqGukitgzebBroZgViUeYbTwqpiNCj8xhTzQP9i3bJXFGpLdVWaNT3xgNW4BZoqXwJaunsbKhbou?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) consumed 25,897 CU and emitted no GameOver. Its [scoring Bell](https://explorer.solana.com/tx/5wKMzeJg1JA6Gz12RqQDvnT9cnCZgMEkqoqy5KzL45qsnu19jPxsB1FGmZWjjKTokHBzTjCxBAVBeWzvirA5jETf?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) consumed 144,199 CU and emitted GameOver. The server supplied the correct one. Both hints produced a decoded Bell link and 236/236 draws because the client checks the instruction label (`replay/history.ts:207–235`, `replay/receipts.ts:30–60`). The [sheet](judge2/sheet.jpg) distinguishes links from decoded calls, while `online/ui.ts:557–589` still takes paid and ranked from JSON.

Require a CRASHO-scoped GameOver for this room, decode winner and scores, and compare human deltas with the finalized awards PDA. Publish deliveries for tie checks. Derive the SOAR entry and verify its sequence/score, mint, token owner, ATA delta and redemption bits before showing confirmed outcomes. Preserve independent draw, result and payment verdicts. Add copyable signatures and explain the [Explorer custom RPC prompt](judge2/bell.jpg).

### 5. Separate Solo progression from competitive rewards · M

[Room 114](judge2/114.jpg) demonstrates that a single eligible human always takes the largest prize, whatever the bots scored. [Explorer shows the five-token payment](judge2/withdrawal.jpg). The three-per-day bot limit restricts permanent inventory. Room-only thefts still award points, and every human’s points enter the same Week total even without qualification (`game.rs:203–206,246–299`, `rewards.rs:45–69`, `BUSINESS.md:28`). This is an incentive problem under the stated rules. I found no duplicate payment.

Give Solo its own progression board and a bounded participation allowance per owner and period. Require a disclosed minimum of independently qualifying human opponents for the competitive 5/3/1 pool. Enforce the distinction from the settled roster and delivery evidence, including lone PvP fallback, and show the available reward before joining. Test repeated rooms, reset boundaries and mixed bot rosters.

### 6. Make a timed-out Home rescue compatible with later settlement · L

A human can rescue after a dead crank leaves a room LIVE for 600 seconds past its deadline (`logic.rs:500`, `safety.rs:47–56`, `lib.rs:634–651`). Later host recovery still calls EndRoom with all eight original Homes, and `play_tick` checks their addresses but never rechecks each Home’s current room (`host.ts:437–451`, `lib.rs:883–896,1899–1915`). A rescued account may no longer be writable on that rollup or may belong to a later match. The normal release path already understands changed bindings. I did not induce an outage.

Freeze final room scores and seat-specific cleanup obligations before the first timeout rescue. Finalize once from that frozen record, and apply inventory cleanup or insurance credits exactly once to a still-bound Home or a separately redeemable receipt. Reject writes into a subsequent room. Test a missed Bell, owner rescue, requeue and delayed recovery on real local runtimes.

### 7. Remove discretionary starter assignment after the base draw · M

The public seed arrives before bot Homes are created. The host currently loops in seat order, but the program draws by a mutable nonce and pad slot with no seat binding. Any valid bot seat can be initialized next. Replay checks which order occurred (`lib.rs:397–404,557–579`, `game.rs:1096–1100`, `host.ts:263–274`, `replay/history.ts:177–196`). This leaves the placement of stealable starter inventory to the operator after the seed is known. I saw no evidence of manipulated ordering.

Commit the roster and mode before the request, require Solo to have one human, then derive each starter from a versioned domain, seed, room, seat and pad. Alternatively enforce the next canonical bot seat in the instruction. Verify that rule in the matching replay version and test reordered batches. Keep the v3 decoder intact.

### 8. Put releases and configuration changes under verifiable governance · M

The same `4H2h…MFFg` address controls upgrades, [Config](https://explorer.solana.com/address/3Kw9jA9Kky8b2vmHh1hQXwSbFjnWh1osB1uPi5pwZZ3H?cluster=devnet) and the IDL. Fresh initialization accepts any signing admin. The live Config is already initialized. The periodic guard recognizes SpawnRunners and logs failures, so an incompatible build retaining that instruction can pass (`lib.rs:150–192,2400–2413`, `host.ts:177–192`, `index.ts:57–65`). A v3 tag and catalog digest identify draw rules only.

Require the deployment authority for first initialization. Move upgrades and sensitive Config changes to a delayed multisig with a rotation path. Publish a signed release manifest with commit, build flags, IDL and executable hashes and effective slots. Compare both runtimes before admission, stop new rooms on mismatch while keeping recovery available, and link the applicable release from each replay.

### 9. Reconcile the two Week leaderboards and constrain board creation · M

Immediately after 114, [Week 2971](https://crasho.201-18-198-162.sslip.io/week/2971) had 68 rooms, 20 on-chain top entries and a maximum of 4,114. [SOAR](https://explorer.solana.com/address/E9dGgSWiotBsET9J2tKP3zDr3PUk5T5yUFDkxo2afLTV?cluster=devnet) exposed three rows led by 609. The UI uses SOAR alone. First settlement seeds a legacy total only from the visible top 20. The policy adapter also forwards host-supplied board creation parameters, while redemption requires an exact arithmetic board sequence (`lib.rs:1720–1728`, `online/home.ts:32–51`, `rewards.rs:171–188,215–232`, `soar.ts:51–60,119–138`).

Show the coverage start and source for each board. Backfill only independently reconstructible deltas or start a complete season at rollover. Reconcile owner totals against SOAR submissions and flag missing sequences. Have the PDA construct the next board’s canonical ID, descending order, score bounds and single-entry policy. Reject skipped or duplicate weeks.

### 10. Make the release test prove a complete, contested match · L

The eight-human harness checks for a nonempty set of ticks and released Homes, yet does not fail on rejected ticks or require a scoring Bell and settlement CPI (`backend/scripts/eight-human.ts:183–192`). The newer WEN test supplies a fake entitlement fetch (`backend/tests/round28.test.ts:144–164`). [Round 28B](../round28b/REPORT.md) demonstrated four enrolled but idle owners on local runtimes. Room 114 adds a real positive payout. Neither proves contested multi-owner settlement, restart or replay resistance.

Run the real programs on disposable validators for stale joins, revoked sessions, Core export/import/return, interrupted payments, duplicate redemption and out-of-order SOAR submissions. Require an authorized full eight-player devnet run with active competing seats, expected scheduler coverage, explicit failure counts by payer, one scoring GameOver, one settlement, eight detached Homes, correct cumulative deltas and exactly one withdrawal per qualifying award. Archive public receipts with the release. Make the sampler follow the Room as well as RoomSecret.

## Round 27 findings reconciled

| # | Verdict | What changed and what remains |
|---|---|---|
| 1 · Closing instant | **Fixed** | LIVE and strict clock checks cover actions, ticks and callback points. Bell timing derives from the stored end. See `safety.rs:4–23`, `lib.rs:758,804–808,1054–1058,1612,2126–2131`. |
| 2 · Send It | **Fixed** | Remaining exposure and cooldown survive release, stale or carried intervals pause exposure, and liquidation precedes survival at equality. See `safety.rs:85–116,402–433`, `game.rs:821–853,1112–1115`. |
| 3 · Replay versioning | **Fixed** | Bounded legacy deployment ranges, tagged v3 catalog, explicit failures for unknown versions and all four requested hosted replays passing. See `replay/draw.ts:5–31` and `backend/tests/archives.test.ts:7–32`. |
| 4 · Prize custody | **Partly fixed** | Program-owned awards, consumption bits, real SOAR policy authority, pickup exclusion and an actual qualifying payout. Host-funded WEN and the Solo incentive remain. See fixes 1 and 5. |
| 5 · Weekly totals | **Partly fixed** | OwnerWeek preserves new contributions across eviction, with re-entry and tie tests in `rewards.rs:289–318`. Legacy coverage and the visible board still diverge. See fix 9. |
| 6 · Sponsorship | **Partly fixed** | Atomic roster hold before opening, separate peak and net estimates, finalized reconciliation and stored retries. [Quota](https://crasho.201-18-198-162.sslip.io/quota) quoted 48,990,421 first, 44,814,221 returning and 74,224,691 peak lamports, with 250M IP and 1B daily limits at the initial read. See fixes 2 and 3. |
| 7 · Bot failures | **Fixed in both current samples** | Prechecks, serialized decisions, confirmed movement and Avatar readback in `bots.ts:103–115,169–176,259–274,335–342`. No failed host bot actions in 113 or 114. Oracle retries remain visible. |
| 8 · Player proof | **Partly fixed** | Labels, layers, links, starter draws and wave rolls improved. The verifier consumes recorded volatility and drop inputs. It cannot reconstruct all 61 or 301 accepted closes or independently replay the pickup seat (`replay.rs:43–56`, `market.rs:54–105`, `replay/draw.ts:268–324`). Keep these labeled as recorded inputs. See fix 4. |
| 9 · Upgrades | **Not fixed** | Independent reproduction succeeded, as in Round 27. Single authority, first initialization and runtime admission checks remain open. See fix 8. |
| 10 · Real-chain tests | **Partly fixed** | Real archive fixtures, booking and refund evidence, and a new live positive award strengthen the evidence. I did not run a Core round trip, a paid booking or an eight-human match. See fix 10. |
