# Round 27 · Judge 2 · Onchain engineering

**7.8/10.** I reproduced the deployed program and verified real settlement and prize delivery, but two of three advertised replays flag honest draws, the program has scoring gaps at match boundaries, and the host still decides and pays prizes.

19 December 2026 · Solana devnet · Hosted revision `712d5f8`. The checked-out `backend-v2` HEAD was `7a945b9`, which adds only judging prompts. I played hosted Practice, inspected the three hosted replays and Explorer, and read finalized histories for rooms 109 and 110. I also followed an independently started room 111 through payout. I opened no online rooms and submitted no transactions. I reviewed the code and live evidence before the earlier reports. Findings about possible state transitions below are from code review, not attempts against players.

## What to keep

- **Reproducible base program.** A clean archive of the hosted revision, locked offline Cargo release build for `sbpfv3-solana-solana` with platform-tools v1.56, the project’s remap/undefined-symbol flags and LLVM stripping produced a 1,082,440-byte v3 ELF. Its SHA-256 after trimming trailing zeros matched [finalized ProgramData](https://explorer.solana.com/address/2avdFgM5oCCgaFia7q5FKms3mJqc7jQaoXq1aRDBXmHB?cluster=devnet) at slot 534,863,762, hash `93c5a970b512781f23184f4e891e8c0e23c538cf32068281ca22fe90bf1e82af`. The [onchain IDL](https://explorer.solana.com/address/EQaFHMDo3ennPCS4maKNMmQq7vxbX1UijMoVTSNTV7B1?cluster=devnet) decompresses to the same JSON as the SDK, including all 71 instructions. The ignored pre-existing local ELF was stale. This was an independent rebuild, not a published verifier attestation.
- **Consent and recovery.** Monotonic room IDs, host plus wallet/session joins, exact Home binding, program-scoped expiring session PDAs, owner-signed sequenced Core exports and the detached-Home check at close are substantive. Keep the single-use queue challenge and exact-message sponsorship. See `lib.rs:294–296,513–532,1798–1816,2189–2199,2283–2319`, `safety.rs:4–50`, `ownership.rs:88–115` and `trust.ts:32–95,155–184`.
- **Real rollup work.** Each tested room had four successful keeper reseeds plus five callbacks, an immediate no-op Bell and one scoring Bell. I decoded the final `GameOver` events. [109](https://explorer.solana.com/tx/s4nbYhgWPtPGdwBWruhzxFGGXQNHppkiYrkSg6Nd4hkjJzm17Uawho7Fvfc7vxXaRJgRN9h5poky53RyBaUZE2g?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) went to seat 3 with 734 points and [110](https://explorer.solana.com/tx/4UCcwYh97abdZfnReY3yGvynEi91NfBAU9Zj7RwCCGcVdZG6Lr1XYEUoHMBeZ6e2fAEX1iPn8YxpzVgzdHPmN5fU?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) to seat 1 with 697. Both reached a successful Delegation Program CPI into `SettleRoom` on Solana. See [109 settlement](https://explorer.solana.com/tx/5Tucm1PYCkiAWqk9e8VzvELdxVhYPsvmnJN2ZsMyLypgXbCHJgxRFqTRgnw3b2NMVrKgoha2rnGxhMqGD6iGo62T?cluster=devnet), [110 settlement](https://explorer.solana.com/tx/3mPqJH2wtryBPXEeJNw6jPUoJU6Tz9BADeywAYJqbo9g6QnMJfugUSzke3SK9M9yx4UPXcJANzd1Z6wXDo4Up74V?cluster=devnet) and [Explorer](judge2/explorer-settlement.jpg).
- **Real product receipts.** In 111 the [Bell](https://explorer.solana.com/tx/vUpbvC2v9nVm33Q5LyhbGiMUPhJKqFirBqeA4YSbSkJ5dUQVc5h6mpVQGmK6jwZ63N6BT4HQxiMXZTEAkjWtNyb?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) put the sole human eighth, with 5 points and zero deliveries per the server. I verified the [SOAR submission](https://explorer.solana.com/tx/NUyo2FCgKypcTCsVYoESXvumFPjttToXN9LxioCQBPTxiPz3hPhj8WKmk6RDZmwns6dv8EuomP4tJCeKvhi7nNw?cluster=devnet), [withdrawal](https://explorer.solana.com/tx/5w8YUvsnbX7KvMkdieCmhhTmg2K8Haj8snKCVwU2qHPvdvhoJiVcL5hWPwyBJz4j76mR4Xz3TfoQrzsJyv9vSpqL?cluster=devnet) and the [canonical player ATA](https://explorer.solana.com/address/2hW6Sy3GQzTtaxW8EWz2wNMmTa7DVEpgeUeAb4wpm4ei?cluster=devnet) at 5 zero-decimal devnet WEN. The host paid the fees. The private transfer itself is server-reported. [Withdrawal memo](judge2/withdrawal-111.jpg)

## Failed transactions in real rooms

I ran `backend/scripts/tick-cu.ts` separately with `ROOM=109` and `ROOM=110`, each with `EVERY=1 SINCE=0`. I then paged the **Room PDA** independently on both networks, checked every failed receipt and grouped by payer, instruction and error. Counts cover signatures mentioning that PDA, excluding unrelated account-only transactions.

| Room | Successful ticks | Failed / unread ticks* | Tick CU p50 / p99 / max | Final Bell CU, whole tx | ER failed / total | Base failed / total |
|---|---:|---:|---:|---:|---:|---:|
| 109 | 600 | 0 / 0 | 89,367 / 98,708 / 156,340 | 129,985 | 107 / 3,836 (2.79%) | 3 / 17 |
| 110 | 600 | 0 / 0 | 83,839 / 97,328 / 154,502 | 143,486 | 237 / 4,292 (5.52%) | 4 / 18 |

\* The sampler reported zero unread receipts and zero Bells. Its room filter follows RoomSecret, which Bell omits (`tick-cu.ts:14,68–76`, `lib.rs:735–746`). Both Bells per room succeeded in Room history. A successful Tick can be a no-op (`safety.rs:152–160`).

- **109** had 95 host Step/Locked, 3 Grab/Empty, 2 YoinkStart/Rehold and 7 oracle-paid VRF/Immutable errors.
- **110** had 126 host Step/BadLevel, 29 Step/VaultShut, 10 Step/SweptStun, 6 Step/Locked, 58 Grab/TooFar and 1 RequestReseed/Immutable. Another signer had 1 Step/Locked. Six oracle-paid VRF attempts returned Immutable. This includes the [host reseed failure](https://explorer.solana.com/tx/3n6Y4shXQ1q9jVUXPiVRs3A9iHfuP1nS2LyCmkge51yL91SggWCa9eCTTuobAGmXQCj6zp2mwFxLAAaZqkws21rj?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app). I did not count the server retry message twice.
- All seven base failures were oracle-paid VRF program error `0x1` before CRASHO execution. [109 example](https://explorer.solana.com/tx/PW7Uc7Gp6riteLL6uXaERHL9SJvBb35ERwGznRnEwmvnQZBCTv2ydW2zPYomaVEhYm91Rn2b3i1cicatZdmARx6?cluster=devnet) · [110 example](https://explorer.solana.com/tx/3kHaohg2J1mJrcn96u3RCK7xJNQNFcpAiJbC8GvtC2sc3P3ceit8FKwY16CiBiTmMZqJSyagybh24ZhMk7RfiHJk?cluster=devnet). Neither human scored in 109 or 110. Both had zero prize, as specified.

## Top 10 fixes to reach 9/10

Ranked by impact. Rust paths below are under `backend/programs/crasho/src`, server paths under `backend/server/src` and browser paths under `game/src`.

### 1. Enforce the same closing instant for every scoring path · M

Tick stops at `ends_at`, while Step, Grab, Place, Collect, liquidation and callback scoring accept a LIVE status without the timestamp test (`lib.rs:780–785,1030–1035,1075–1100,1112–1134,1278–1286,1582–1597,2077–2082`). Room 110 ended at Unix 1797703467 and its scoring Bell landed at 1797703468. The one-second slack is intentional. A delayed Bell extends that gap. I found no evidence of a changed winner.

Use one onchain guard requiring LIVE and `Clock.unix_timestamp < ends_at` for every gameplay mutation. Allow pending VRF inventory reconciliation without late points. Schedule the Bell from the stored deadline and test the last second, equality, late Bell and host recovery.

### 2. Count only active market exposure for Send It · M

A filled position keeps an absolute expiry on a persistent Home. Finish and release leave it intact. The next live tick can award 40 points after time spent between rooms. At equality the code also awards survival without checking a threshold breach (`game.rs:364,812–840,1081–1099`, `safety.rs:62–93,107–121`). [The rules](../../GAME_DESIGN.md#L168) require the final sample first and active time (`GAME_DESIGN.md:160–168,620,667`).

Persist remaining eligible seconds and cooldown at release. Resume from the next live observation, excluding carried, stale and offline time. Evaluate the boundary price before awarding survival. Test a crossing on the last sample and a two-room gap longer than 120 seconds.

### 3. Version replays by the rules that ran · M

[91](judge2/replay-91.jpg) and [109](judge2/replay-109.jpg) each show 215 matches and one difference. Only Insider depth differs. [91 refresh 1](judge2/diff-91.jpg) expects −330 and records 33. [109 refresh 3](judge2/diff-109.jpg) expects −1459 and records −626. Both old values follow `540 − floor(d × 1540 / 2640)` exactly. Both closes predate slot 534,863,762. [110](judge2/replay-110.jpg) passes 216/216. Current `replay/draw.ts:84–88` uses today’s map for every archive.

Commit a rules version and catalog digest in the transcript. For existing archives select the historical decoder from verified deployment intervals and room start slots. Mark unknown ranges unsupported. Never choose a decoder by whichever output matches. Preserve both geometry fixtures and run all three real archives in CI.

### 4. Bind payout entitlement to settlement and separate treasury authority · L

Room 111’s last-place payout follows the stated positive-human rule (`products.ts:44–58`). A pickup alone is worth 5 points (`lib.rs:1100`). The [mint](https://explorer.solana.com/address/EXH7RRBikastpFnqNP5fUBwCtXFHRRQm1cpYe3xRkqCG?cluster=devnet) retains the host as mint authority. The same signer runs rooms, controls SOAR and derives the prize relays (`soar.ts:8–16,41–57`, `wen.ts:88–98,139–148,187–211`). The settlement instruction records no prize obligation.

Record the human ranking, policy version, owner, amount and claimed state in a program-owned settlement receipt. Require that receipt for a single spend from a capped prize vault, independent of the sponsor. Revoke mint authority for a fixed supply or put issuance under separate governance. Label Solo as a participation reward and reserve competitive podium awards for qualifying multiplayer finishes. Make the rule visible before entry.

### 5. Make the weekly ranking mathematically correct · M

`state.rs:414–430` promises summed weekly points. `lib.rs:2085–2098` forgets contributions outside the current top 20. The observed [Week 2971](https://explorer.solana.com/address/3BoxXempt3F3nmN1oR3gZgNHncnzCscBbaPkNUP3zAyL?cluster=devnet) cutoff was 587. Two scores of 400 by a new player would both disappear despite totaling 800. At 64 rooms the API had 20 Week entries and zero SOAR rows. After 111 it showed one SOAR player with 5. The UI reads only SOAR (`online/home.ts:22–40`). The different start dates alone can explain the observed divergence.

Persist each owner’s total per week before top-20 comparison. Publish that same total to SOAR, reconcile historical coverage where receipts exist and show the coverage start where they do not. Test eviction, re-entry, ties, week rollover and eight-seat packet size.

### 6. Reserve sponsorship before opening a room · M

I reproduced the [quota](https://crasho.201-18-198-162.sslip.io/quota) quote of 15,590,875 lamports from live rent rates. Defaults are 0.25 SOL/IP and 1 SOL/day, with a ten-minute session cooldown. The host funds OpenRoom and base VRF before seat approval or reward reservation. Per-seat charges are sequential and the journal only increments (`index.ts:74–84,308–328`, `host.ts:193–220,238–249`, `trust.ts:124–152`). An abandoned opening still costs fees. Earlier seats can lose allowance when a later reservation fails.

Atomically reserve all seats plus a bounded opening and retry allowance before the first send. Track refundable rent separately from net fees. Settle reservations from confirmed debits and refunds, keep ambiguous sends reserved, and expose a returning-player quote. Test disconnect, partial roster rejection, restart and midnight rollover.

### 7. Stop sending predictable bot failures · M

[Locked in 109](https://explorer.solana.com/tx/2HtubrHTefTDSojirf6gn1ZPiSRwGxAEPH7o23Jc2QALkbUPou2nqTMVEWCJwpQYBLjebhzymoJPo3dXZ1asEDRc?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app), [BadLevel in 110](https://explorer.solana.com/tx/4XSG8NJAUxDLrEMG58Z43qJob11jxyaKYLLoGWUNSGq7CYDTPUTPH9u5YX5GrsNi7aTFa2aQVuCgAQG1daN2SMpz?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) and [TooFar in 110](https://explorer.solana.com/tx/2r5UxnfsRyE1L7Zn63rdGE1bUgdae7a9J27ugsoZrQrC1CGxM8kX8XDJnsffU1dZtKW3hsbCmmygP98ytp6hiKvw?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) dominate. `bots.ts:184–224,305–312` advances local position before acceptance and exempts the bot’s own gate from its check. Rust checks every gate. The SDK skips confirmation for movement (`backend/sdk/src/index.ts:739–743,830–849`).

Mirror Rust’s destination-level, gate, vault and stun checks. Reconcile against the last acknowledged Avatar before changing floors or grabbing. Stop retrying blocked paths until the state changes. Track rejected signatures asynchronously by seat and reason. Retain onchain rejection checks and report oracle retries separately.

### 8. Show players exactly what the receipt proves · M

The [proof sheet](judge2/links.jpg) gives saved host links and independently decoded instructions identical checkmarks. Labels live in truncated hover titles. `online/ui.ts:447–457` displays paid from server JSON. `replay/receipts.ts:10–23` omits Bell and `replay/draw.ts:55–59,153–164` consumes the wave roll without checking the wave kind. The contested drop uses another draw (`game.rs:652–665,917–943`). The oracle signature covers the transaction message, with inner callback bytes supplied by RPC (`replay/oracle.ts:35–75`).

Give each link a visible, accessible name and network. Distinguish server-reported, chain-confirmed and recomputed results. Decode Bell and settlement, then check the actual mint, owner, delta and SOAR entry before showing paid or ranked. Record volatility, wave kind and drop inputs for replay or mark them outside coverage. Explorer showed a [custom RPC prompt](judge2/explorer-callback.jpg), then a [valid callback](judge2/explorer-tee.jpg). Explain that step and provide copyable signatures.

### 9. Make upgrades independently auditable and survivable · M

The same `4H2h…MFFg` address controls ProgramData, Config and the IDL. `lib.rs:148–190,2351–2364` allows first initialization by any signer on a fresh deployment. Today’s Config is initialized. `host.ts:166–182` only checks recognition of SpawnRunners, and `replay/history.ts:238–255` reads today’s binary even for older rooms.

Gate fresh initialization on deployment authority, use a multisig with a delay for upgrades and Config changes, and publish signed revision, build flags, IDL hash, binary hash and effective slots. Compare expected versions on base and ER before admitting rooms. Show the match release separately from the current one. Keep the verified-build workflow in `backend/scripts/verified-v3.sh:5–15`.

### 10. Make real-chain regression evidence a release condition · L

In a clean scratch archive 94 Rust tests passed. The one ignored workload also passed separately using a live 9,312-byte Market snapshot from TEE slot 1,094,822,886. That measures CPU logic. `backend/tests/round24.test.ts:103–195` replaces payment and RPC methods in several tests. `backend/scripts/eight-human.ts:183–192` accepts a nonempty tick set without checking failed ticks or decoding the settling Bell. The [Core collection](https://explorer.solana.com/address/3UesDz4mYq2g5Xnb1jCAazQgz4Fzgc4F9zLBwdU9h2QJ?cluster=devnet) had just [creation](https://explorer.solana.com/tx/5yzHQ9Z9EcdkFi8CsXDVJha2zVAbQC6KKYdj5pcGuhnfMkC9XQ5Vq5bPs1YdbJMbucBMzbbvLYN9xuSaLcTaqek1?cluster=devnet) in its returned history.

Run real programs on a local validator for claim, import, return, stale joins, expiry and payout restart tests. Require a separately authorized eight-human devnet run with confirmed gameplay, all Homes released, expected tick coverage, one scoring Bell, settlement CPI, exact score deltas and one withdrawal per eligible seat. Publish signatures and failure counts. Never credit a stubbed transfer as chain evidence.

## Earlier rounds reconciled

[Round 20](../round20/judge-2-chain.md) and [Round 23](../round23/REPORT.md) raised tick retries, oracle binding, keeper reseeds, Hydra authorization, claims and release verification. The tick error storm is absent in both samples. Keeper reseeds and signed callback comparison work. The Hydra executor check, room-bound attestation logic, sponsored Core claim and two-way bridge are present. I did not verify live attestation during my own match, an actual Core round trip or an eight-human stress run.

[Round 21](../round21/REPORT.md) added useful quota visibility. [Round 22](../round22/REPORT.md) established a hosted settlement. [Round 24](../round24/REPORT.md) has progressed from local product tests to a real payout and score, despite the stale “pending setup” text in `README.md:21–22`. [Round 25](../round25/REPORT.md) and [Round 26](../round26/REPORT.md) documented fixture limits. The historical depth warning in Round 26 now reproduces on two live links, and the proof sheet lost the visible labels described in Round 24.
