# Round 31 · Judge 2 · On-chain engineering

**8.7/10.** I reproduced the deployed program and traced a paid room through all four scores and three payouts. A four-way tie still let seat order decide every prize, booking refunds depend on the operator, and the release evidence stops short of a contested eight-player match.

20 December 2026 · `backend-v2` · hosted build `0bf94f0` · program `f792c72` · Solana devnet. I checked hosted replays, source and public ledgers before consulting [Round 29](../round29/judge-2-onchain.md), [30A](../round30a/REPORT.md) and [30B](../round30b/REPORT.md). I used settled rooms, opened zero new ones and sent no transactions. This is a functional and design review of the safeguards and observable outcomes. I did no exploit testing or fault injection against the service. Rust paths start at `backend/programs/crasho/src/`, server paths at `backend/server/src/`, and game paths at `game/src/`.

## What to keep

- **Reproducible deployment.** I built a clean Git archive of the manifest commit offline with its locked dependencies, platform-tools v1.56, target `sbpfv3-solana-solana`, flags `-Zremap-cwd-prefix= -C link-arg=-z -C link-arg=defs` and `llvm-objcopy --strip-all`. The 1,252,648-byte ELF hashed to `49b5377ccc50e70fa5c631520c9577e053c415ac672397e04bb1afa158e5e3f2` after removing trailing zero padding. I ran the server release verifier against the [manifest](https://crasho.201-18-198-162.sslip.io/release/117), MagicBlock base and the TEE's loaded LoaderV4 executable. An independent public Solana RPC read at finalized context slot 535,111,979 matched [ProgramData](https://explorer.solana.com/address/2avdFgM5oCCgaFia7q5FKms3mJqc7jQaoXq1aRDBXmHB?cluster=devnet) deployed at **535,058,878** and the [76-instruction IDL](https://explorer.solana.com/address/EQaFHMDo3ennPCS4maKNMmQq7vxbX1UijMoVTSNTV7B1?cluster=devnet). Its compact JSON hash was `1ffbc6ceeb1415317579ed689ae76b92f45eb3c5934ad2efe1d917fff837022f`. Program source and Cargo inputs were unchanged through HEAD.
- **Consent at the account boundary.** The program requires a monotonic room ID, unique roster, configured host, correct Home PDA and an owner or scoped, expiring session. A live match has one closing instant. I verified both signatures on each of 117's four finalized Joins and rederived each Home and session-token PDA from the roster and signer. See [seat 0](https://explorer.solana.com/tx/jxQtbbsqvuarQiyZyioSgDuZvMrHiTCk4TH2SoK6BUNUgwP6zTEzV5JAkneed6gUfyMCYNRH8vE3SJ5rEysxggw?cluster=devnet), `lib.rs:302–332,538–557,2267–2277`, `safety.rs:5–7,25–45` and `trust.ts:34–94,343–374`.
- **Real prize backing.** The [mint](https://explorer.solana.com/address/EXH7RRBikastpFnqNP5fUBwCtXFHRRQm1cpYe3xRkqCG?cluster=devnet) had 1,000,000 units, issuance and freeze authorities both absent. At the same finalized snapshot the [policy vault](https://explorer.solana.com/address/GKpNNzMhY2RyJGpeWcTmJnw6Z5cJRnSDfEGCB1Y4YgKP?cluster=devnet) held 9,000 and the [Pool](https://explorer.solana.com/address/FtN1UpM2CjoWSdhhiUhAZPckaajxefy46dLVLPdUe1WE?cluster=devnet) reserved zero. Multi-owner opening reserves nine, close returns the unearned balance, and redemption consumes a bit in the same transaction as the transfer. Solo uses a separate board. See `rewards.rs:45–47,65–120,195–230` and `lib.rs:1862–1870`.
- **Recoverable, independently readable history.** The [hosted verifier](judge2/replay-117.jpg) showed zero differences for 91, [109](judge2/scores-109.jpg) and [110](judge2/scores-110.jpg) at 216 checks each, 113, 114 and [116](judge2/scores-116.jpg) at 236 each, and [117](judge2/scores-117.jpg) at 240. Room 114 correctly retained its old five-unit award. Rooms 91, 109 and 110 have no surviving Entitlements account and show “Award verification unavailable.” I also blocked only the browser's request to `/proof/117`. [Direct ledger fallback](judge2/fallback-117.jpg) returned the same draws, Bell and payments after 627 TEE requests. The draw verdict took about 14 seconds. All ledger responses were real. The draw counts cover deterministic draws. They exclude gameplay actions.
- **Tests worth keeping.** In the clean archive 101 Rust tests passed. The separately invoked ignored workload also passed using a fresh 9,312-byte TEE Market account at slot 1,100,464,906. That measures host CPU behavior. Seven selected real archive tests passed, six devnet and one local-validator capture. I counted no simulated RPC response as chain evidence.

## What room 117 actually proves

The [payment](https://explorer.solana.com/tx/4aLB9xnjcxtnoYYYovxcMwAyk9f7Hd1A3u5i9aRzyhYpitGQ5Q5dFiZEahVi2obe3wKVsUTsGUq7qNF6VdqSyZnE?cluster=devnet) credited 10,000,000 lamports to the treasury at slot 535,106,325. The room opened at 535,107,850. A fresh read-only `auditRoom(117, 4)` found 600 successful ticks, one [scoring Bell](https://explorer.solana.com/tx/CboFMkaDvsuvjKdvUZ5GbL7k9dCa5mm6iZMPBoD5aVRSBPQ2yJdURDjDtGWcFKKR8qfi5fXfZcBN2LuXsUQL4kW?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app), one validator-paid [settlement CPI](https://explorer.solana.com/tx/FE3iiZgYunDtJ7g2Wa9F8XsF3Azr7zitLpcc88eKfWhQxUg71JWpGGUXfyVZ3WoemNb27PKpwN5VoS3isjLN7R8?cluster=devnet) at 535,109,192 and four detached Homes. The [close](https://explorer.solana.com/tx/4hw9XFNToARJbcUTvVSUjruQhfPMU9LVy9y2zsbzhtndE1JkPb5dnuLAL6KPpAVGizShaHCXRFPbkfTK6H3i8B3?cluster=devnet) followed at 535,109,220.

I matched all four award objects against the [saved receipt](../../backend/evidence/booking-a249f9fe5441c4bf4d9743ca8b10e269/receipt.json). The [489-byte policy 3 account](https://explorer.solana.com/address/BKSZNW1wW9xtFCMgpUEBSiELnQmJHfXdRtPzGx6CCghv?cluster=devnet) recorded sequence 1, total 125 per owner and consumed masks 3, 3, 3, 1. All four SOAR writes and the three zero-decimal associated token account (ATA) increases matched. [Explorer settlement](judge2/settlement.jpg) · [Explorer withdrawal](judge2/withdrawal.jpg) · [TEE connection prompt](judge2/bell.jpg). Explorer requires a custom RPC for the Bell. Public settlement and recipient balances can be checked separately from private transfer execution.

| Seat | Creature delivered | Finalized SOAR slot | Finalized WEN slot | WEN |
|---|---:|---:|---:|---:|
| 0 | 3 | [535,109,227](https://explorer.solana.com/tx/4aV8AKcu4co6LM6pPEAXhGQDYA1JTPsZx11XUEPC7GGH7g3ragmLxUkSeYNmKiFGxx3L5zjSyAW8TC6QvX8rnvEn?cluster=devnet) | [535,109,251](https://explorer.solana.com/tx/64JV6WHBYEk7on7jdDMMVoShm4FLJLuahTcL2rten9cQPTUvuCFYTrghJNQ7wVtRNcrdXTwqxPh8YDw9MRwxGrxX?cluster=devnet) | 5 |
| 1 | 8 | 535,109,258 | [535,109,285](https://explorer.solana.com/tx/45eV3t5uqJqP7LDcf3fCWUNe41XU8wTRnd9uLW8afe6FqM929MxEf7EUV358Cza24myUMCnqVwh3Zq2K76vKUEij?cluster=devnet) | 3 |
| 2 | 6 | 535,109,292 | [535,109,317](https://explorer.solana.com/tx/59gF5pvjw67qsBPhAJzwUxQPikWoEwhJ3EcDaEexykirjMxxLufNwC5pzxfbh8rAwRSRuHPfSupPMRorzUBRjyoo?cluster=devnet) | 1 |
| 3 | 14 | 535,109,324 | — | 0 |

Each seat's Grab and Place paired on the same creature. All four were common. Their 125 each is consistent with 5 pickup + 20 placement + 100 discovery (`lib.rs:1146–1152,1176–1180`, `game.rs:357–359`, `economy.rs:148–156`). The Bell proves the totals. A full ledger of every point source is unavailable.

## Failed transactions in settled rooms

I paged the finalized Room PDA history on both layers with `backend/scripts/room-audit.ts:50–92` and read every failed receipt. Counts include oracle submissions. They exclude preflight-only errors and transactions that never mentioned the Room. The adjusted column removes only confirmed base-queue Immutable copies on the TEE, from numerator and denominator.

| Room | Raw TEE failures | Adjusted TEE failures | Solana failures | Release |
|---|---:|---:|---:|---|
| 109 | 107 / 3,838 (2.79%) | 100 / 3,831 (2.61%) | 3 / 17 | historical |
| 110 | 237 / 4,294 (5.52%) | 231 / 4,288 (5.39%) | 4 / 18 | historical |
| 116 | 6 / 3,775 (0.16%) | 0 / 3,769 | 2 / 16 | current |
| 117 | 5 / 706 (0.71%) | 0 / 701 | 1 / 17 | current |

- **109** had 95 host [Step/Locked](https://explorer.solana.com/tx/2HtubrHTefTDSojirf6gn1ZPiSRwGxAEPH7o23Jc2QALkbUPou2nqTMVEWCJwpQYBLjebhzymoJPo3dXZ1asEDRc?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app), three Grab/Empty, two YoinkStart/Rehold and seven oracle Immutable failures.
- **110** had 126 host Step/BadLevel, 29 Step/VaultShut, ten Step/SweptStun, six Step/Locked, 58 Grab/TooFar and one RequestReseed/Immutable. A different payer had one Step/Locked. Six were oracle Immutable.
- **116 and 117** had no failed gameplay transactions in this census. All 11 TEE failures were [oracle Immutable](https://explorer.solana.com/tx/3g6Ny4Cdr2GRLJsXhU2SkXCxa1Gwk3XpcXSGS1wVMy3UjjtMzL6i94Zr2HkvuLFUCtuTZwEWSzsXCAnTwsKuvspN?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app). Across all four rooms the ten base failures were oracle-paid VRF errors [0x1](https://explorer.solana.com/tx/3WVpDY1244xsZy492KAM6qApCgmtNgJWtyuuHAG6xQfuoK1nZKmWsrqui2zRPcquWpUdmXyTBWk5ecUpZ96maNEL?cluster=devnet).

I separately ran `backend/scripts/tick-cu.ts` for each requested room with `ROOM=<id> EVERY=1 SINCE=0`. The sampler now follows Room, filters the immediate no-op Bell and reports CRASHO program consumption. Whole-transaction Bell CU includes another 477 units in both samples. A successful tick can still be a no-op.

| Room | Successful / failed ticks | Unread receipts | Tick CU p50 / p90 / p99 / max | Scoring Bells | Bell CU program / transaction |
|---|---:|---:|---:|---:|---:|
| 109 | 600 / 0 | 0 | 89,367 / 94,959 / 98,708 / 156,340 | 1 | 129,508 / 129,985 |
| 110 | 600 / 0 | 0 | 83,839 / 93,185 / 97,328 / 154,502 | 1 | 143,009 / 143,486 |

## Top 10 fixes to reach 9/10

Ranked by impact. S, M and L denote small, medium and large changes.

### 1. Give equally performing players an equal chance at the podium · M

[Room 117](judge2/scores-117.jpg) made the issue concrete. Four owners each delivered once and scored 125. The lower seat won each tie. Seat order alone separated five units from zero. The rule was followed exactly. The same comparison drives the winner, prize rank and verifier (`game.rs:1125–1132`, `rewards.rs:92–119`, `backend/sdk/src/awards.ts:77–96`). The booking flow uses organizer priority and check-in order to assign seats (`booking.ts:380–408`, `index.ts:322–330`). I saw no evidence of an organizer changing the order in 117.

Keep points and deliveries first. For exact ties, use a versioned permutation derived from the first private VRF result after roster commitment, with a separate domain for tie order. Store the tie order at start so the Bell can use it without the private account. Recompute it from the released seed in replay. Apply the same order to displays, winner, profile wins, awards and replay. Preserve the old comparator for historical rooms. Show the tie rule and the minimum of two qualifying owners before consent. The wallet screen currently gives the same qualification hint in both modes (`online/index.ts:105–121`).

### 2. Give the buyer a refund path independent of the host · L

The payment for room 117 went to the live room fee payer `BGjD…B1Nx`. The signed memo, independent scan and protected float improve recovery. The actual transfer still goes straight to that wallet, and a server-held signer must send a refund. A restored past order requires review because placement reports live off-chain (`booking.ts:64–72,143–148,289–309,526–552,598–628`, `index.ts:55–63,111–119`).

Fund a booking PDA in the payment transaction. Bind the signed quote, beneficiary, sponsor, artwork digest, event time, delivery conditions and deadline. Record one terminal state. Release funds on verified settlement and the agreed signed placement evidence, or let anyone trigger a deadline refund to the original sponsor. Treat rendering attestations as off-chain claims. Keep sponsorship float separate and demonstrate refund with the worker stopped.

### 3. Make release authority and historical execution independently checkable · L

I read the same `4H2h…MFFg` authority in Config and ProgramData. Config has a 24-hour delay. The upgrade path still relies on a single signing address. The detached manifest signs program, slot, commit, hashes and flags. The room-to-release association lives in the server journal. Replay links the JSON, while admission checks today's binary (`lib.rs:174–190,2429–2437`, `backend/sdk/src/manifest.ts:13–26`, `index.ts:67–85,124–125,387–389`, `replay/index.ts:38–44`, `replay/history.ts:544–589`).

Add a delayed threshold-controlled on-chain release approval before rotating upgrade and Config authority. Support a governance PDA approval in both verifiers, since a PDA cannot issue today's detached signature. Bind an immutable release ID to each opening and surviving entitlement. Record activation and retirement slots, check the entire room interval at replay, and distinguish operator-observed TEE bytes from historical execution evidence. Rehearse a rotation with open obligations.

### 4. Put the ten-minute reserve claim in the player's hands · M

The current program permits an independent payer after settlement plus 600 seconds. The unsigned builder is in `wen.ts:359–382`, and the worker invokes it in `wen.ts:283–291`. The game stops polling after roughly three minutes and exposes no equivalent action (`online/ui.ts:643–708`). The public site's ordinary claim endpoint builds a Core collectible claim (`index.ts:434–452`). Room 117 exercised routine payment only.

Move the builder into the browser-compatible SDK. Display the finalized entitlement, beneficiary, unpaid amount and chain deadline on both replay and results. Offer an unsigned, shareable transaction for a funded fee payer once due, then verify the ATA change. On real disposable runtimes demonstrate worker stoppage, independent payment, delayed relay return, exactly one player credit and a balanced Pool. Keep devnet WEN labeled as having no cash value.

### 5. Refresh incomplete reward proofs · S

The [score](https://explorer.solana.com/tx/4aV8AKcu4co6LM6pPEAXhGQDYA1JTPsZx11XUEPC7GGH7g3ragmLxUkSeYNmKiFGxx3L5zjSyAW8TC6QvX8rnvEn?cluster=devnet) and [payout](judge2/withdrawal.jpg) for seat 0 landed six seconds apart. The worker processes scores and payouts sequentially (`products.ts:282–301`). The results poll memoizes a resolved verification promise and clears it only on error. A valid “ranked, payment pending” snapshot can therefore keep reporting pending after payment. This is a code-path finding. My post-close replay showed all three payments.

Cache immutable draw and Bell evidence separately. Refresh award history while any expected receipt is missing and whenever the consumed mask advances. Only retain completed seat proofs. Link the exact verified score and transfer from the corresponding seat, and offer a manual refresh on replay (`online/ui.ts:659–684,706`, `replay/index.ts:163–192`). Check this across real staggered finalizations without reloading.

### 6. Show the weekly credit the program actually granted · M

[Week 2971](https://crasho.201-18-198-162.sslip.io/week/2971) returned 70 rooms, 20 Week entries led by 4,114, eight [SOAR entries](https://explorer.solana.com/address/E9dGgSWiotBsET9J2tKP3zDr3PUk5T5yUFDkxo2afLTV?cluster=devnet) led by 609, **zero of 20** Week entries marked matched and a separate one-room Solo board. Legacy coverage explains why the lists differ. The season panel shows only SOAR. The Home panel calls `seasonPoints` “Week points,” even though finish adds raw points before qualification, board selection or caps (`online/home.ts:32–52,84–90`, `game.rs:1121–1124`, `rewards.rs:99–105`, `index.ts:540–552`).

Label raw Home points accurately. Read the two actual OwnerWeek counters for the selected week. Show Solo allowance remaining, competitive credit, SOAR submission status and coverage start. Reconcile the union of both lists, classify pre-policy rows separately and verify completeness after rollover before announcing it. Do not infer legacy deltas from a truncated top 20.

### 7. Require sustained play and real recovery evidence for release · L

The [paid rehearsal](../../backend/evidence/booking-a249f9fe5441c4bf4d9743ca8b10e269/receipt.json) reported four headless placements and four bots. Across Room transactions outside the private-account stream I counted 60 Steps by the four guest signers (4, 10, 18, 28), four Grabs, four Places and no bot Steps. The [last Place](https://explorer.solana.com/tx/34Bq4mPZSwLuBLsRXUXXTHUUeXfMREz5G15XNz5HjqGyfbW53ypDRqm7myT76TR3xdm52xryVtibniCaJGWQ1KMb?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) was at TEE slot 1,100,354,243, before the first siren at 1,100,355,894. The script returns after one delivery per owner (`backend/scripts/qualify.ts:18–24`). The saved JSON also lacks the action list now written by `backend/scripts/booking-devnet.ts:209–235`.

Archive a current, authorized eight-owner room with actual play across multiple waves, competing pickups, heist or defense, and replayable signatures by seat. Separately require evidence of bot activity in a mixed room. Retain the 600-tick, single scoring Bell, settlement CPI, Home and payout assertions. Add disposable real-validator runs for interrupted opening before and after broadcast, missed Bell through timeout and requeue, and lost refund confirmation. The current opening test substitutes RPC methods (`backend/tests/round30.test.ts:15–67`). No credit for those as ledger trials.

### 8. Use the same evidence requirements on both replay paths · M

The index-free replay succeeded. It returned `owners: undefined`, however, while indexed replay decoded the roster. The fallback searches just 16 unseen Avatar signatures for the Bell. The SDK compares award owners only when an owner array is supplied (`replay/history.ts:265–295,447–492`, `backend/sdk/src/awards.ts:76–114`). The two matching screens therefore establish different facts.

Share one opening, roster, join and settlement decoder across indexed, full-history and CLI checks. Pass the rederived owners to every award verification, page to the scoring event and show an explicit incomplete result on missing coverage. Separate expected historical absences from RPC failures. For [wave 6 of 117](judge2/fallback-117.jpg), launch was 1,797,761,875 and GameOver was 16 seconds later, before a slow wave could clear. Show “match ended during wave” when the clock proves it. Preserve “unknown” for missing evidence (`logic.rs:411–412,469–470,675`, `replay/history.ts:395–404`).

### 9. Make the sponsorship quote match the admission decision · M

[Quota](https://crasho.201-18-198-162.sslip.io/quota) quoted 50,954,996 lamports fresh, 46,778,796 returning, 76,189,266 peak and 177,956,036 for eight fresh seats. At my read IP and day remaining were 283,429,876 and 783,429,876. Those are changing balances. The single availability flag compares an IP/day quote and one-seat float. Actual admission also checks wallet budget, a separate Solo ceiling, dated reservations and roster-specific peak. Reconciliation replaces global and wallet estimates with actual debit but leaves the Solo tally at estimated net (`trust.ts:191–231,283–307`, `index.ts:108–132,490–494`).

Use one side-effect-free quote function for admission and display, then reserve atomically. Give separate fresh, returning and grouped estimates. Mark checks that need a wallet or final roster as provisional. Return the limiting budget and reset time. Either reconcile the Solo debit too or call that ceiling an admission allowance. Verify quoted and charged amounts against a complete hosted invoice including returns, fees and relay costs.

### 10. Publish both failure thresholds and keep their denominators stable · S

[Room 117's receipt](../../backend/evidence/booking-a249f9fe5441c4bf4d9743ca8b10e269/receipt.json) records 0.7082% raw failures and `underTarget: true`. The latter is correct for the adjusted 0/701 metric. [Round 30B](../round30b/REPORT.md) defined a strict all-attempt threshold below 0.5%. The classifier currently uses endpoint-string equality, queue presence and Immutable text (`backend/scripts/room-audit.ts:50–90`, `backend/scripts/er-rate.ts:4–7`).

Return explicitly named raw and adjusted pass flags, both fractions, and links for excluded signatures. Identify the network from configuration and confirm each excluded transaction's payer, VRF call, queue and error, including when an archival endpoint serves the same history. Keep the raw threshold in release comparisons. Report 117 as a raw miss with zero observed gameplay failures.

## Round 29 findings reconciled

| # | Verdict | Evidence and remaining boundary |
|---|---|---|
| 1 · Prize funding | **Fixed** | Prefunded Pool, capped mint, canonical vault, common redemption bit and delayed independent payment. Verified on-chain balances and three payments. The public claim experience and rotation drill remain in fixes 3–4. |
| 2 · Uncertain opening | **Fixed** | Signed bytes, slot, expiry and roster persist before send. Startup and 20-second checks distinguish landed, failed, pending and provably expired attempts. Ambiguous history stays held. See `host.ts:220–239`, `accounting.ts:97–139`, `index.ts:642–667`. Real process-exit evidence remains outstanding. |
| 3 · Booking recovery | **Partly fixed** | Treasury scans, self-contained signed memos, refund retry and protected liquidity now cover a closed browser. The operator still holds principal and executes refunds. See fix 2. |
| 4 · Scoring Bell and award proof | **Fixed** | The no-op Bell lacks scoped GameOver and is excluded. The current decoder checks deliveries, winner and tie order. Verified SOAR sequence, SPL CPI, recipient balance deltas and consumed bits in 117. See `replay/receipts.ts:91–110` and `backend/sdk/src/awards.ts:118–237`. See fixes 5 and 8 for display and fallback limits. |
| 5 · Solo progression | **Fixed** | Policy 4 covers Solo and lone PvP. First three rooms per owner per week, up to 500 qualifying points each, no WEN. Competitive awards require two qualifying owners. Room 116 showed Solo +0. Distinct wallets do not establish independent people. |
| 6 · Timed-out Home | **Fixed** | A LIVE Home cannot detach. Timeout runs the scoring Bell first, and all eight current bindings are checked. See `lib.rs:639–659,855–892,1931–1940`, `backend/sdk/src/index.ts:663–695`. I did not induce a ten-minute outage. |
| 7 · Starter assignment | **Fixed** | The roster precedes the draw, Solo requires one owner, and the program and v4 replay enforce canonical bot order. See `lib.rs:302–317,562–569`, `rewards.rs:47`, `replay/draw.ts:284–286`. |
| 8 · Upgrade governance | **Partly fixed** | Authority-gated initialization, Config delay, signed manifest, published IDL and both active executables verified. Threshold governance and historical room binding remain open. See fix 3. |
| 9 · Weekly boards | **Partly fixed** | Canonical SOAR construction, ordered submissions and coverage metadata are present (`rewards.rs:232–267,287–315`). Player totals and visible coverage still differ. See fix 6. |
| 10 · Contested release evidence | **Partly fixed** | The sampler sees the scoring Bell, the audit asserts settlement and awards, and the four-owner paid devnet path is real. Local drills reported in 30B and the hosted rehearsal do not demonstrate sustained eight-owner competition or all recovery paths. See fix 7. |
