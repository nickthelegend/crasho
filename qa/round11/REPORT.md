# Round 11 · Server reliability

18 December 2026 UTC · Solana devnet and MagicBlock · [Host log](host.log) · [Guest timeline](browser.jsonl) · [Verified receipts](verified.json)

**10/10 consecutive two-player PvP starts**, up from [4/7 in the Round 10 retest](../round10/REPORT.md). The same two guest wallets played rooms 54–63. Six of ten rooms hit the immutable-account preflight, seven times total. All seven retries stayed in their original room. There were **zero manual cleanups**, no aborts, and no missing room IDs. Two further solo starts and a separate full PvP match also passed. All 13 settled by Magic Action. One required an automatic host bell.

**24/24 browser receipts agreed** with 13 independently decoded final accounts, including all eight points, the winning seat and ordered ranks. All 13 settlement transactions contain ProcessUndelegation and SettleRoom. No browser console errors, page exceptions or missing frames were recorded. This is a finite series on one host. It does not establish a production failure rate.

## Room 66 · Full PvP

[Both over frames and released Homes](room-66.json) · [Independent Solana read](base-66.json) · [Settlement transaction](https://explorer.solana.com/tx/53kp6Yt6cYJXbjhaMzpokAXuXXpA8sYmUhgAJonF35jnyKZ2APRP3tTCZTGJoK4QAwEshhWp11WKg1knKs6M2gVo?cluster=devnet) · [Guest A result](13-closed-A.png) · [Guest B result](13-closed-B.png)

Room `5TxH8AkzoYDUzrFBfy3BGHYZNt1BTbRhqdaS5CNQkvHs` ran 300 seconds with six crashes. **Seat 5, Copy Cat Carl, won with 3,920 points.** In seat order the frame carried `[1231, 1097, 2238, 996, 1142, 3920, 1088, 1357]`. The results UI shows current Home worth. The extra `wen` field on each receipt rank is the room's accumulated score, so it differs from that UI figure. Neither changes the points ranking.

| Guest | Seat | Deliveries | Points | Screens |
|---|---|---|---|---|
| A | 1 | 10 | 1,097 | [Grab](13-grab-0-A.png) · [Place](13-placed-1-A.png) · [Wave](13-siren-3-A.png) |
| B | 0 | 13 | 1,231 | [Grab](13-grab-0-B.png) · [Place](13-placed-1-B.png) · [Wave](13-siren-3-B.png) |

[Rollup readback](rollup-proofs.json) matched 80/80 distinct non-movement UI signatures to successful transactions in 66. One additional grab by B failed TooFar and was excluded from those successes. Across 54–66 the same check matched all 13 initial reseeds, 13 starts and the automatic EndRoom to the correct room. The 13 seal signatures returned slots and null errors but the independent reader could not verify the room key in those responses. The proof file leaves those marked unverified.

## Opening ledger

The room links include both the HTTP receipt and captured WebSocket frames. Each wait below was for an immutable RequestReseed. The [log](host.log) preserves every attempt and the follow-up signatures. All 13 releases verified eight unbound Homes on Solana before close. Guest bindings were separately checked through the Home API before the next queue.

| Room and frames | Mode | Retry waits (ms) | Host bell | Winner (seat) | Confirmed slot | Magic Action |
|---|---|---|---|---|---|---|
| [54](room-54.json) × 2 | PvP | — | — | 5 | [534547367](base-54.json) | [cBH3EtG8x…](https://explorer.solana.com/tx/cBH3EtG8xA8BXssNfK6J9dX9M2BjAo8myTVBdEVbgPM2buGeJ1juZfwsnPAVaffNSd3kdV6vHV83QrTF5FXieN8?cluster=devnet) · [log](settle-54.json) |
| [55](room-55.json) × 2 | PvP | 750 | — | 2 | [534548773](base-55.json) | [54RUAorZb…](https://explorer.solana.com/tx/54RUAorZbzr5BJhQ9J6W45K4ow1gkaEqb9ndzSBMWpkprByLzQFLJhmcjTzeaY1QwBwpopPLGGfFJx4wYqTP2Z6T?cluster=devnet) · [log](settle-55.json) |
| [56](room-56.json) × 2 | PvP | — | Yes | 5 | [534550248](base-56.json) | [KUu91yC9A…](https://explorer.solana.com/tx/KUu91yC9ASFuEakrNZvvgzDoBpFRMB48fzZiAvpbj2oCqUHezXXrY4K4ZTWQdWGp7twJ1xAZiVaaJVkqWeYhiyB?cluster=devnet) · [log](settle-56.json) |
| [57](room-57.json) × 2 | PvP | — | — | 5 | [534551640](base-57.json) | [VBmma31Po…](https://explorer.solana.com/tx/VBmma31Poa4i8jXT1RbMvpXJXPLHv8tN36hojmNNQcmjtDcWaT84XsRM1KMpo5zuziEdzdke3YRxNkvDq6ijWWh?cluster=devnet) · [log](settle-57.json) |
| [58](room-58.json) × 2 | PvP | — | — | 2 | [534553009](base-58.json) | [8cTRjTCpa…](https://explorer.solana.com/tx/8cTRjTCpadYeC5PJf4nhCsxyPVT95PajtqJZgr63YFWuU2KGQaJwCxM9qLixfKT7NE1SbbVAwCXfM7hef7UbvHy?cluster=devnet) · [log](settle-58.json) |
| [59](room-59.json) × 2 | PvP | 750 | — | 5 | [534554391](base-59.json) | [5k7LGJaYQ…](https://explorer.solana.com/tx/5k7LGJaYQ2R8bn78VWz94xB1r2dxeYBG5EAMbBAhzdhhwGrUVTXxBZmwYWM9r92nNSmXoP8LYkWPqx3F4yKPEtfQ?cluster=devnet) · [log](settle-59.json) |
| [60](room-60.json) × 2 | PvP | 750 | — | 5 | [534555785](base-60.json) | [592TgpEBR…](https://explorer.solana.com/tx/592TgpEBR1eqwNtC6Jqpz62StE2gKsthPKBTumVLd1kTn44kFUHaLpsDaP5BCXamMjmiPsuxk3vNN4kafAyGHYJT?cluster=devnet) · [log](settle-60.json) |
| [61](room-61.json) × 2 | PvP | 750, 1500 | — | 5 | [534557180](base-61.json) | [5CLBNkjhc…](https://explorer.solana.com/tx/5CLBNkjhcR45YYdRVD163G4GR7nWC11vjjUsbhHDwm4XZFHAXB7v2mxXC7bx5KHUTnFNMyK6YQAFoVVMM2f5xbeB?cluster=devnet) · [log](settle-61.json) |
| [62](room-62.json) × 2 | PvP | 750 | — | 2 | [534558551](base-62.json) | [4XT1zi1xN…](https://explorer.solana.com/tx/4XT1zi1xNwr61hM2oAdFh3tSHN5kxUy2czaV9f5HAztVTnH7dw7zMwp8Qn47mLxyXyiS8SyFxHDUYDvptdG2t7i4?cluster=devnet) · [log](settle-62.json) |
| [63](room-63.json) × 2 | PvP | 750 | — | 2 | [534559929](base-63.json) | [3NrmSUopS…](https://explorer.solana.com/tx/3NrmSUopSmNzKiyxNv1gNbHCvp6feBcDC7myqzRFyRphwhG1d3RrDcsJEijTrNxCTTfZC7k14qs4gVMgS5sdBkib?cluster=devnet) · [log](settle-63.json) |
| [64](room-64.json) × 1 | Solo A | 750 | — | 1 | [534561281](base-64.json) | [2pueoGkQh…](https://explorer.solana.com/tx/2pueoGkQhyYELudKTH36kKe3d8vQSBtV9rBS7SPBQrtAUMMj1T1jcVS1nL4oDUNtp48vcFZHFbRajRMw6a3sRXNr?cluster=devnet) · [log](settle-64.json) |
| [65](room-65.json) × 1 | Solo B | — | — | 7 | [534562628](base-65.json) | [4ewa65WHr…](https://explorer.solana.com/tx/4ewa65WHr9sGy3zDq58mXR221ihdbnbf5nywh5S2EmeSoFG3xuKRJDWDfZS2gadXoWuoqrqBXWdzW83CeD7dJZdv?cluster=devnet) · [log](settle-65.json) |
| [66](room-66.json) × 2 | Full PvP | 750 | — | 5 | [534564012](base-66.json) | [53kp6Yt6c…](https://explorer.solana.com/tx/53kp6Yt6cYJXbjhaMzpokAXuXXpA8sYmUhgAJonF35jnyKZ2APRP3tTCZTGJoK4QAwEshhWp11WKg1knKs6M2gVo?cluster=devnet) · [log](settle-66.json) |

## What changed

### 1. Opening and release

[host.ts](../../backend/server/src/host.ts) now waits for the RoomSecret alongside the room, eight avatars and eight Homes. Account visibility alone cannot prove writability. Before each seal, reseed or start attempt the host reads the room and checks for an already completed operation, including a pending or completed seed. A seal retry also checks the permission account. It waits for a confirmed live room before starting bots.

[reliability.ts](../../backend/server/src/reliability.ts) classifies immutable accounts, expired blockhashes and VRF-in-flight or unseeded-secret diagnostics. Six attempts allow five sleeps of 750, 1,500, 3,000, 5,500 and 8,500 ms. Blockhash failures wait at least 2,100 ms to outlast the SDK cache. The nominal 19.25 seconds of backoff excludes RPC and confirmation time. Other opening errors go to recovery immediately. Logs identify the room and phase and retain multiline simulation details with query tokens redacted.

[rooms.ts](../../backend/server/src/rooms.ts) and [index.ts](../../backend/server/src/index.ts) record the ID as soon as Solana opening succeeds. A failed launch retains its phase, ID, full error, retry list and release state in the `recent` field of `GET /rooms` and at `GET /rooms/:id`. Unresolved releases also remain in `recovering` beyond the 50-room history window. The WebSocket retains the full failure text. The server reconstructs the room from chain data, retries abort only for an unstarted delegated room, and checks for a lost start confirmation before aborting. Release retries skip accounts already home. Close waits for all 18 base owners and all eight zero Home bindings. Exhaustion logs an operator alert and leaves the room marked `escalated`.

The exact immutable-account preflight recurred during RequestReseed. For example, [55](room-55.json) failed at 20:54:38.371 UTC, requested its seed at 20:54:39.451 and started at 20:54:40.111. [61](room-61.json) needed two retries. The failed simulations did not identify which writable key was immutable. The observed data supports a propagation race. It does not prove that RoomSecret itself was the late account.

### 2. Final receipts

Round 10 recorded three `over` messages without scores or winner in rooms 44, 46 and 49. [Host.wrapUp](../../backend/server/src/host.ts) now reads the settled Solana room **before** release and close. [RoomRunner.snapshot](../../backend/server/src/rooms.ts) copies points, winner and per-seat ranks, using descending points, descending deliveries, then lower seat. [index.ts](../../backend/server/src/index.ts) sends the same data in `over` and retains it in [history](history.json). A separate [read-only observer](observe.mjs) sampled confirmed Solana accounts before they disappeared, then looked up the successful SettleRoom transaction. [verify.mjs](verify.mjs) independently recomputes ranks from those snapshots and compares the scores against the actual WebSocket frames, room detail and history.

### 3. Bot decisions and liquidations

[bots.ts](../../backend/server/src/bots.ts) mirrors the [program route](../../backend/programs/crasho/src/logic.rs#L128) with whole-second age, 29 dm/s, integer distance, signed truncation, a non-catchable approach including the exact street mouth, and a bounce at the vault. Priority 9 ranks by current position. At submission it rereads the slot and avatar, checks runaway identity, street level, hand capacity and range now and 350 ms ahead. The [tests](../../backend/tests/server.test.ts) cover the gate, turn, return and the previous rooms 49 and 53. Bots serialize decisions per seat, check locked crossings and raid targets, and verify cargo or a thief against current avatars. [rooms.ts](../../backend/server/src/rooms.ts) prevents overlapping liquidation scans, rechecks the exact leveraged pad and refreshes it again on NotLiquidated. A vanished position ends the attempt. A still-active one needs another market check.

[Room 49](../round10/BUGS.md) had three TooFar bot catches and a NotLiquidated rejection. This series saw five actual liquidations across [57](audit-57.json), [61](audit-61.json), [64](audit-64.json) and [66](audit-66.json). The rollup audits of those rooms found no failed GrabRunaway or NotLiquidated. The [last bot samples](verified.json) also contain **no successful bot catch**. The route is regression-tested, but neither a successful live bot catch nor an actual NotLiquidated handling branch was proved. No market movement was induced.

**Follow-up during the series.** Fresh reads alone did not eliminate same-slot races. [55](audit-55.json) had four NothingToTag failures and four Airdrops that reached an already undelegated room at the bell. In slot 1087038583 of 58 a [successful tag](pvp/rollup-58-1087038583-65njMQ.json) took creature 17 from seat 2 as its [placement](pvp/rollup-58-1087038583-5rDdbM.json) failed with NothingCarried. [64](audit-64.json) had two locked Steps and one locked YoinkFinish. The server process running 54–66 kept its initial bot code throughout. The final bot changes reserve the last second for the bell, defer manual tags while Tick is advancing and read the gate on entry and victim pad before both raid instructions. See the separate retest below.

### 4. Bell compute and fallback

[Room 46 measurements](room46-cu.json) cover nine failed scheduled Tick transactions in slots 1086694841–1086694969. The scheduler spent **477 of 400,000 CU**. CRASHO exhausted **399,523 of 399,523 CU**. Total consumption reached 400,000. The failed executions cannot reveal how much more would have completed them. The same failure recurred in [room 56](audit-56.json), with ten failed Ticks in slots 1086984704–1086984960. The final scheduled tick rolled back. No program or scheduler budget changed.

[rooms.ts](../../backend/server/src/rooms.ts) checks base state at the bell even without an end notification. After 20 seconds [host.ts](../../backend/server/src/host.ts) rechecks both base and rollup status and the grace period before each bounded EndRoom attempt. For 56 the host intervened automatically at tick 600 at 21:05:33.668 UTC. [Host log](host.log) records rollup EndRoom signature `3ecsKqLWwxEVE52AWMF5mwyYSJvmJ1seNsbbFxg66hDdxHBXzxPbghzhXs1qkeBJ9YihZ7z2f9bmkKiEyVdt3fCz`. [Solana settlement](settle-56.json) still ran as a Magic Action. The [confirmed rollup EndRoom](rollup-proofs.json) used 86,429 of 200,000 CU. Ending the room and settling it were separate operations.

## Final bot retest · Room 67

After the 13-room series closed, I restarted the host with the additional bot guards and ran one extra solo room with a new guest. This retest is outside the 10/10 denominator. [Release and receipt](guard/room-67.json) · [Solana account](guard/base-67.json) · [Settlement](guard/settle-67.json) · [Result](guard/1-closed-A.png) · [Rollup audit](audit-67.json).

* The [last bot sample](guard/verified.json) recorded 55 successful hold starts, 55 successful finishes, 37 placements and seven Airdrops. The audit of 6,187 room signatures found **zero Locked, NothingToTag or 3007 wrong-owner errors**. Compare three Locked and four NothingToTag in [solo 64](audit-64.json) and the four 3007 Airdrop failures in [55](audit-55.json). This is one retest with different market and player behavior.
* Five gameplay errors remained. One placement raced a [Tick that returned creature 22 to seat 7](pvp/rollup-67-1087341114-5R7dea.json). The [seat 1 placement](pvp/rollup-67-1087341119-5GpamW.json) arrived five slots later with empty hands. The other codes were one Shielded, two Claimed and one NoPrice. A fresh read cannot reserve a target across two transactions. The audit also lists nine InvalidAccountOwner and seven Immutable entries in the room's general transaction history. These counts cover all signers and instructions. I could not attribute all of them to specific actions.
* The host verified the eight Home releases and the [observer](guard/verified.json) confirmed the delivered frame against a settled base read. No manual cleanup or additional opening retry was needed.

## Limits and reproduction

No opening exhausted the retry budget, so the terminal abort, partial release retry and operator escalation paths did not fire live. No blockhash or VRF-pending opening error occurred. Their classification is unit-tested. History and unresolved recovery entries are process-local. A host restart does not restore them. The 13 base reads each show six crashes and only one counted reseed, the initial one. The existing in-match siren reseed path deserves a separate investigation. The changes here concern the opening reseed.

The production preview used port 4183 and the game host used 8787. [Playwright](live.mjs) queued real sponsored guests in two isolated desktop Chromium contexts at 920 × 680. The first 12 matches used light movement and collection input to exercise repeated starts, release and requeue. [Match 13](play.mjs) used keyboard controls and buttons throughout the match. The SDK observer and [transaction audits](audit.mjs) were read-only. No state injection, program changes, deployment or manual abort. All browsers, observers, preview and server processes exited. Both ports were checked after shutdown.

For offline verification, run from this directory with Node. The scripts recompute the summaries from the archived receipts.

```sh
node verify.mjs --final
(cd guard && node ../verify.mjs --bot-check)
```

[Backend typecheck and 9/9 tests](backend-checks.log) passed with `npx tsc --noEmit -p . && npm test`. [Game build](build.log) and [42/42 tests](game-tests.log) passed with `npm run build && npm test`. Vite warned about the existing large toys bundle. Node printed a dependency deprecation warning.
