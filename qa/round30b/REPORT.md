# Round 30B · release candidate and operator handoff

The three Round 29 reviews describe 79909cb. This work started on 362a3bc. Only backend, allowed network/booking and replay files, root documentation and this report are in scope. The concurrent UI work is separate. No deployment, commit or devnet transaction occurred. No existing signer files were used. Tests used disposable, in-memory identities on isolated ledgers. Hosted observations below are read-only measurements of the **previous** program.

## Release evidence

| Check | Result |
|---|---|
| Backend `cargo test` | 101 passed, one ignored test for an external Market snapshot |
| Backend `npm test` and `npx tsc --noEmit -p .` | 76 passed and clean types |
| `anchor idl build -p crasho -o target/idl/crasho.json` and `cmp target/idl/crasho.json sdk/src/idl/crasho.json` | Byte-identical working-tree JSON |
| Game `npx tsc --noEmit`, `npm test`, `npm run build` | Clean types, 120 passed, 76 word budgets in both orientations, production build passed |
| Program | Built sbpf and sbpfv3 using pinned platform-tools 1.56 and stripped with llvm-objcopy. The legacy local ER runs sbpf. The release target is v3. |
| Hosted history | Browser verifier run against actual public transaction data and the archived index. Rooms 91, 109 and 110 each passed 216 checks, 113 and 114 each passed 236. No mismatches. |
| Hosted 114 | Scoring Bell, four wave sources and both independent award proofs recovered. Sequence 1, total 130, 5 devnet WEN. Legacy one-human prizes remain historical. |

Local v3 SHA-256 without loader padding was `e7fc5eaf7452ce90ac39b50ee8cb15eaf9f49dc4768dcb7f7a507cf6ae501a67`. Parsed and compacted IDL SHA-256 was `1ffbc6ceeb1415317579ed689ae76b92f45eb3c5934ad2efe1d917fff837022f`. Reproduce and compare the actual deployment artifact before signing. The old Solana and TEE ProgramData both reported slot 534898442 and hash `4abdb840855dbce08e711548fcd17a1d6e6074261c7862eb83847a33e511d311`. There is no v4 deployment slot or signed manifest yet.

## On-chain review

| Rank | Change | Evidence and remaining boundary |
|---|---|---|
| 1 | `rewards.rs` and `lib.rs` reserve nine whole units in a shared Pool PDA before opening multi-human play. Check the pinned policy ATA and non-inflationary SPL mint. Close frees unearned units, each consumed prize frees its own units. One consumed bit covers eSPL, direct SPL and the public claim available 600 seconds after settlement. A late private withdrawal replenishes the reserve. Legacy awards cannot consume reserved funds. Mint and game no longer depend on the fee payer. | Rust pool accounting and local four/eight active matches paid 5/3/1 from the funded vault. A second real redemption was rejected. Stopped-worker claim is built with `claimPrize` in `server/src/wen.ts`. Private relay, ten-minute wait, hostile timing and rotation with outstanding awards still need the operator drill below. |
| 2 | `host.ts`, `trust.ts`, `accounting.ts`, `index.ts` persist signed bytes, signature, height, signing slot, roster and booking before opening. Startup plus a 20-second loop covers the current ID. A landed transaction enters recovery. A finalized failure charges only its fee. Expiry also needs retained address history, no status and the unchanged counter. Ambiguity retains the hold and alerts. | `tests/round30.test.ts` restarts the journal and covers pending, landed, failed, pruned and provably absent cases, then reuses the ID. Simulated RPC boundaries, not a kill of the production service. |
| 3 | A treasury signature makes each new booking memo self-contained. Both the direct receipt and independent scan use the identical signed transfer check. | See Money 4 and the journal-free reconstruction test in `tests/booking.test.ts`. |
| 4 | `replay/history.ts`, `receipts.ts` and `sdk/src/awards.ts` scope GameOver to the room and scoring invocation, check result and tie data, derive the award, policy, owner, board, score list and ATA, and inspect finalized Redeem inner instructions, cumulative sequence and token deltas. Scan the PDA even without a worker signature. | Rechecked 114 from ledger. [Weekly credit](https://explorer.solana.com/tx/61SuVmmxeDAs36hHHQ96g6k4YfPhLd6KX68Axfv93F8Zrem81kJCbCESbQG5EzewajmVNsvucWgp8CXVz9NgSiwQ?cluster=devnet) and [WEN payout](https://explorer.solana.com/tx/2ocdEBNZSgtuD4g7CGxgFFBpQW82BNh9T1gs2575Mv8qcqQbXmpM3G4Sve34Er5yagEPEHTrVoXB4HUeW5WmETku?cluster=devnet). Old GameOver records without deliveries cannot prove that tie-break independently. Live results integration is below. |
| 5 | Solo and lone PvP use Week PDA number + 1,000,000,000. At most 500 credited points in each of the first three rooms per owner per Week. No Solo WEN or competitive submissions. PvP requires two qualifying humans, then ranks by points, deliveries and lower seat. | Rust canonical-seat, qualification, tie, cap and bot-exclusion tests. `/health.rewardRules`, `/week/:n.solo`, README and BUSINESS describe the distinction. Wallets do not establish independent human identities. |
| 6 | A LIVE Home cannot detach, even at timeout. The SDK calls the same scoring Bell after end + 600 seconds with the exact eight Avatars and Homes. Tick checks each binding. Finish freezes the room before release. Settlement consumes the pending receipt once. | Safety and rescue tests, complete local settlement and independent post-settlement release. A real ten-minute failed scheduler was not induced. |
| 7 | Open fixes roster and mode. Solo requires one human. `next_bot` enforces the next canonical seat using the starter nonce. The v4 verifier checks the same order and all-human openings skip the base request. | Rust reordered-seat tests, 4 + 4 and 8 + 0 local matches, archived v3 checks unchanged. |
| 8 | Initialization requires ProgramData authority. `update_config` stages the entire replacement, including next admin. `apply_config` requires the current admin after 86,400 seconds. Reproposal restarts the clock. Release checks cover the authority signature, slot, SBPF v3 executable, canonical on-chain IDL, pinned queues, host, validator, SOL feed and timing. Server checks at boot, every minute and before reserve. Browser compares the bundled IDL and both runtimes before session admission. Recovery remains separate. | Hash/padding/version tests, live read-only cross-check and IDL comparison. The authority stays unchanged. See the release and future multisig procedures. |
| 9 | Policy constructs the next SOAR board with checked ordinal and PDA, exact title and collection, descending top 20, bounds and single-entry rules. `/week/:n` reports both sources, coverage and discrepancies. OwnerWeek settlement and submission counters enforce ordering. | Real local SOAR game and two boards. Sequence 3 before 2 rejected. A fresh worker then delivered both rooms. Preserve Week 2971 as partial, with policy submissions from room 112. Start complete comparative reporting at Week 2972, contingent on uninterrupted reconciliation. No inferred historical scores. |
| 10 | `room-audit.ts`, `eight-human.ts` and `tick-cu.ts` follow Room as well as the secret and Avatar, reject failed ticks, require 600 for five minutes, one scoring Bell, one delegation settlement CPI, detached Homes and correct credits. | Disposable validators rejected stale seat authorization, revoked session, duplicate redemption and out-of-order submission. `core-local.ts` exercised sponsored claim, Bench and Cold import, duplicate and wrong-ID rejection and return. Full local run below. Hosted eight-owner release evidence still required. |

## MagicBlock review

| Rank | Change | Evidence |
|---|---|---|
| 1 | The draw verifier snapshots the active callback index, nonce and roll at each siren. The history verifier binds the corresponding room request, VRF CPI, verified output, chronological siren and optional next callback. | Room 114 waves 1–4 use callbacks beginning `35KcGJ`, `4g5WTx`, `qZvnTg`, `328EsM`. Wave 4 was chosen before slot 1098647663. The callback at 1098647683 is later. A regression test covers two draws under one seed and a delayed callback. |
| 2 | v4 logs shared SOL witnesses with a four-byte head and 61 or 301 little-endian closes. Zero records a gap. The private trace commits SHA-256. Replay checks digest, integer 60-second realized volatility normalized to the 0.6% cap, 30-second context, odds, roll, speed and applicable five-minute trigger. CrashClear supplies saved/swept masks. The trace also records the original listing displaced by a contested drop. | Flat, incomplete, varying and altered windows tested. Six witnesses and 236 checks passed in the five-minute run. Local start-only publisher produces gaps. Historical summaries lack raw closes. For 114 wave 1 the calm odds were 60/30/10 and roll 97 picked Fast. The 30-second change was context. |
| 4 | Same capped reserve, private delivery and permissionless timeout as on-chain 1. | Base SPL actually paid all three positions. New private delivery still awaits the funded devnet migration. |
| 8 | LIVE winner 255 means unarmed, 254 means armed. Fixed accounts, task and time permit a keeper retry. Host recovery rereads the marker, gameplay waits for arming, and delayed fallback remains. `CrashoClient.releaseSettled(id)` lets a different payer return the Homes and secret without choosing a new binding or beneficiary. | Replaced the opening worker between StartRoom and ArmBell, called arm twice and saw one scheduled arm. In a separate eight-owner run an unrelated payer submitted three releases, waited for all nine accounts to return and the host reclaimed rent. The host still closes ephemeral Avatars and the base room. No process kill on the public validator. |
| 9 | Eight owners avoid unused base randomness. Private seeding is mandatory. Phase messages, timing fields and separate ledger slots replace the misleading aggregate VRF timer. | Eight-owner local opening omitted the bot draw. Four owners retained it. No hosted latency improvement is claimed yet. |
| 10 | SDK public reads report source, slot and fallback reason. Direct Home recovery rechecks delegation. Private writes stay pinned. | Router −32604, delegated and returned-owner transitions covered in `round30.test.ts`. |

### Rollup failure measurement

Run `cd backend && npx tsx scripts/er-rate.ts 113 114`, or substitute each completed room ID. The default is the public devnet TEE. Use `CRASHO_ER_URL` for a compatible archival endpoint. Wait for close and finality. Page finalized signatures for the Room PDA to exhaustion in batches of 1,000. Deduplicate only identical signatures. Count **every** ledger attempt including failed oracle submissions, no-op Bells, scheduler retries, host, bots and humans. Fetch the failed transaction with version 1 support and print payer, slot, signature, error and logs. Strict pass is `failed * 200 < total` independently for every room. Missing history, a stalled cursor or an empty result cannot establish a pass. RPC preflight rejections and traffic on unrelated shared-market accounts are outside a Room ledger denominator.

| Run | Failed / total | Rate |
|---|---:|---:|
| Earlier local four-seat control without oracle pacing | 6 / 886 | 0.6772% |
| Local abort before release clock fix | 1 / 10 | 10% |
| Local abort after release clock fix | 0 / 9 | 0% |
| Local four new owners plus four active bots, 60 s | 0 / 997 | 0% |
| Same four owners, next two rooms, 60 s each | 0 / 254 and 0 / 254 | 0% each |
| Local eight new owners, 60 s, independent release | 0 / 430 | 0% |
| Local eight owners, 300 s | 0 / 943 | 0% |
| Hosted 113, previous binary | 7 / 3,519 | 0.1989% |
| Hosted 114, previous binary | 7 / 3,776 | 0.1854% |

The five-minute observer saw 600 ticks, seven reseed callbacks, six CrankReseed calls, one initial request, one ArmBell and two Bell invocations including the immediate no-op. All eight qualified. This run exposed an omitted recovery-worker close credit in the local instrumentation. It finished the game and replay but failed its final cost assertion. Propagating the journal hooks and recognizing a finalized authenticated close fixed the discrepancy. The shorter eight-owner reruns matched actual balances, including the independent-release test. The repeated runs exercise active guest delivery with idle bot seats after the first room.

The cancellation drill found ReleaseHomes could land after abort confirmation but before the returned room clock was visible, failing with WrongStatus (6002). Recovery now waits for program ownership and SETTLED on Solana and, when delegated accounts remain, the ER. The rerun recorded no retry, matched the payer debit, reported no start or bots and finalized a full refund.

The stock local oracle could submit before the next eligible slot. Redundant bot welcome draws also put avoidable pressure on the same queue. Bot Homes already have three public starters. Removed those welcome requests and the test burst, waited for a changed slot and reread pending/due state before requesting a reseed. The loopback oracle transport waits for the next observed slot, then forwards every original signed request. It never fabricates success or drops a failure. `UNPACED=1` bypasses it. The remote oracle is operated by MagicBlock. Of the 14 old hosted failures, 13 were oracle submissions and one was a host reseed with immutable-account errors. Local pacing cannot change hosted oracle behavior. Recheck each new room after deploy and escalate any remote failures with the printed signatures. **The v4 hosted target remains unverified.**

For local reproduction use Agave test-validator 4.5.0-rc.1, the legacy 1.1.1 ER, bundled oracle binaries, compatible empty delegated Sc9 test queue and the local SOAR and VRF artifacts. Set `LOCAL_VALIDATOR`, `LEGACY_ER`, `CRASHO_SO` (sbpf), `LOCAL_VRF_SO`, `SOAR_SO`, `MB_ROOT`, `MB_DUMPS` and `MB_EMPTY_QUEUE` to the respective local paths. Run these separately from backend. The harness deletes its temporary ledgers on exit. Only SOL feed reads go to the public publisher. Repeat mode relays new feed values because the old validator otherwise caches the first one.

```sh
ABORT=1 node --import tsx scripts/booking-local.ts
REPEAT=1 node --import tsx scripts/booking-local.ts
HUMANS=8 INDEPENDENT=1 node --import tsx scripts/booking-local.ts
HUMANS=8 SECONDS_PER_ROOM=300 node --import tsx scripts/booking-local.ts
```

## Money review

| Rank | Change | Evidence and limits |
|---|---|---|
| 1 | [Offer and terms](../../BUSINESS.md) and server `GET /order` propose $79 for two dates a week apart, one five-minute PvP room per date, free entry, approved artwork and two recaps. The form prepares dated copy locally. | Room 114 is a real historical Solo example. There was no outreach, commercial order, payment or buyer validation. |
| 2 | `Bookings.finish` binds the roster and seat awards to the indexed settlement and join count. Separate settlement, attendance, placement and payment metrics. New orders require a qualifying wallet and two distinct signed roster placement reports. Browser sends after Three renders the banner. Automated reports are distinguished. | Active four/eight-owner tests qualified 4/4 and 8/8. With no renderer, both got an actual test-ledger make-good refund despite successful settlement. Quorum and distinct signers tested separately. A signed renderer report is not a human impression. |
| 3 | `accounting.ts` and `trust.ts` journal room, approval, close, relay and indirect rent receipts. `scripts/invoice.ts` deduplicates finalized signatures, joins order cash flows and reports payer, fee, failed instructions, account movements, credits, float and net per return. | See invoice table below. Local costs are base SPL, while 114 exercised the private relay. Hosted multi-owner invoices and overhead remain open. |
| 4 | Wallet persists the signed intent before broadcast. The server independently scans finalized treasury memos oldest first on startup and every 15 seconds, using a durable cursor. It verifies the exact signer, transfer, memo, treasury signature, amount, time, genesis and status. Duplicate and exceptional receipts remain liabilities. A missing bookings journal resets the cursor. Refunds persist identical bytes and only re-sign after proven expiry or final failure. Signature lookup and wallet-signed history work without browser storage. | Tests cover rebuilding with no booking file, racing verification, duplicates, restart, lost responses, expired sends and pruned history. Loopback orders were discovered by scanning without the buyer verify request. Preserve old unsigned quotes. If all records of a past date disappear, the chain restores payment and refund facts but cannot restore off-chain placement. Hold for operator review before paying again. |
| 5 | A four-minute quote reserves a dated slot, subject to ten-minute separation, a daily allowance and peak float. Imminent bookings protect room capacity, wallet and network. Sessions, claims and openings check liquidity including outstanding refunds, pending sends, active holds and recovery float. A separate Solo ceiling defaults to 300 million lamports per UTC day. | Booking overlap, shared-network, budget restart and shortfall tests. Quota is conservative. It cannot guarantee future network availability. A failed start enters the refund path. Keep a single writer per journal. |
| 6 | Up to 64 registrations, 30-minute check-in, live socket readiness, disconnect release, reconnect, waitlist and signed organizer replacement priority. Preflight the event and token lifetime before sponsored enrollment. Counts use actual roster results, not RSVPs. | Tests cover priority, no minimum and replacement. The invite shows the local date and zone. Cancelled orders report no start and no guessed bot count. |
| 8 | Stable series derives from the organizer wallet. Same-series and game-wide repeats are distinct. The readable `/recap/:id` omits wallet lists, links to absolute explorer and replay URLs and reports signed placement, check-ins, credits, price per return and reciprocal-play review. | Different organizers and same-series repeats tested. A return requires a previous delivered qualification. One series per sponsor in this version. Link tracking and wallet identity can be biased by resets and multiple wallets. |
| 10 | Devnet genesis, TEE, program, treasury and artwork checks. `CRASHO_PAUSE=1` stops admissions. `CRASHO_TREASURY_KEY` allows separate custody. The current devnet default is still the existing host. BUSINESS assigns operator deadlines, approval gates and a single capped future pilot. | Tested refund restart, expiration and journal restore. No production integration, independent treasury approval or live failover rehearsal took place. Changing custody also requires reviewed browser and CLI treasury pins and keeping the old scanner until all its liabilities clear. |

### Invoices in lamports

| Path | Fresh session + enrollment | Opening debit before returns | Room-only net | Combined |
|---|---:|---:|---:|---:|
| Hosted legacy Solo 114 | 2,430,350 | Peak including enrollment 68,701,816 | 42,602,921 | 45,033,271 |
| Local four new owners | 26,213,920 | 123,394,376 | 81,354,416 | 107,568,336 |
| Local eight new owners, short run | 52,427,840 | 128,869,296 | 120,262,336 | 172,690,176 |
| Local four new owners, cancelled after delegation | 26,213,920 | 123,394,376 | 70,960,800 | 97,174,720 |
| Local four returning owners, two more rooms together | 0 | Not separately sampled | 69,762,832 | 69,762,832 |

Run `npx tsx scripts/invoice.ts 114` from backend. Twenty-four finalized payer transactions form a continuous balance interval. Fees were 115,000 and credits 30,842,640. For v4 run `CRASHO_DATA_DIR="$DATA" npx tsx scripts/invoice.ts "$ROOM"` on a copy of the reconciled journals. Inspect `lines[].movements` and `instructions` for ATA, relay, score, badge and locked rent. When an ID was reused, select its retired attempt with a second positional argument, the original opening signature. A proven expired non-landing has zero opening fees and no receipt to fetch. A post-match claim is attributed to the owner's latest room. That is an accounting convention. Verify it against the booking before issuing an external invoice. Keep pending or absent approvals separate from finalized expenses.

The new local numbers match independently sampled payer balances. They exclude test booking receipts, subsequent refund fees and one-time setup. Opening debit is a point sample, not necessarily peak. Five-minute eight-owner opening debit was 137,499,696. The reserve model uses conservative roster ceilings, extra payout headroom and the larger opening estimate. A trace above 6,000 bytes retains its PDA rent. Estimate that from the actual account and rent minimum rather than assuming full close credit. No hosted abort, private multi-owner, labor, hosting, external oracle or keeper service invoice was available. Unknown costs are null. No assertion of positive contribution or real retention follows from a local repeat.

### Hosted booking rehearsal

From backend after the release, Claude runs the following separately, allowing quota and prior rooms to clear. Each invocation spends **0.01 devnet SOL plus network fees** from a disposable funded sponsor. The CLI refuses any path through a `.keys` component, including resolved symlinks. It pins devnet and the hosted endpoints. It does not request a faucet, deploy, or retry with a second payment.

```sh
npx tsx scripts/booking-devnet.ts "$DISPOSABLE_SPONSOR"
npx tsx scripts/booking-devnet.ts "$DISPOSABLE_SPONSOR" 8
```

Default is four, accepted range 4–8. Use the browser setup required by `game/tests/browser.mjs`. The script verifies the release and quota, obtains a signed quote six minutes ahead, saves intent before sending, waits for server verification, opens the public invite, enrolls independent ephemeral guests, approves exact seats and waits for the scheduled match. It uses the shared arena banner texture, captures headless screenshots, signs reports, makes the guests move, grab and place and checks each qualification. It waits for prizes, audits the finalized room and prints payment, match, Bell, settlement, attendance and explorer links. Preserve `backend/evidence/booking-<id>/` including intent, screenshots and receipt. On any uncertain payment, use the saved signature, never buy again to retry verification.

The automated browser renders the shared texture explicitly after opening the invite. Gameplay uses signed SDK clients. These screenshots do not prove an in-arena camera angle or a human view. The hosted path was not run under the no-devnet-transactions instruction. The refusal path and canvas renderer were exercised locally. The matching public rollout, actual host capacity and provider history are dependencies.

## Parallel UI handoff

No edits were made to other online files, the UI, arena, game loop, market or main entry point. The following are integration snippets for the UI owner.

**Readiness and phases.** In `game/src/online/index.ts` change the LIVE entry condition and add this branch immediately before the queued branch. The handler already clears the prior timer at its start.

```ts
if (state.r.status === 'live' && state.r.winner === 254) {
  // Keep the existing live-entry body.
}
```

```ts
} else if (msg.type === 'phase' && matched) {
  timer = window.setTimeout(timeout, 115000)
  progress('Opening room', msg.status)
} else if (msg.type === 'queued') {
```

`/rooms/:id.info.timings` exposes `openMs`, `baseSeedWaitMs`, `seatMs`, `delegateMs`, `sealMs`, `erSeedMs`, `startMs`, `armMs`. Use `index.openSlot` and `index.baseCallbackSlot` for base slot distance. An eight-human opening skips that draw. SDK `publicRead(key)` returns `{info,source,slot,reason}`. The source is Router, Direct base or Direct TEE. Home and Week endpoints include source metadata.

**MagicBlock 3.** Inside `online/ui.ts` in `showPrize`, replace the destructuring of weekly and wen with the following. Keep the existing Solo branch. The verifier derives both finalized receipts from chain. Do not substitute a server flag for a receipt. Cache successful history by room while polling the pending award.

```ts
const { delta, units, policy } = award
const { history } = await import('../replay/history')
const { verifyAwards } = await import('../replay/awards')
const proof = await history(g.r.id, () => {})
if (!proof.result) throw Error('Scoring receipt unavailable')
const verified = await verifyAwards(g.r.id, proof.result, weekOf(g.r.endsAt), proof.owners)
const mine = verified.find(x => x.seat === g.seat && x.owner === String(g.me.authority))
if (!mine || mine.delta !== delta || mine.units !== units) throw Error('Award mismatch')
const weekly = !!mine.ranked
const wen = !!mine.paid
```

**MagicBlock 5.** The server only supplies `/proof/:id.attestation` as a server observation and public account links. Keep raw challenges, nonces, quotes, collateral references and local verification timestamps in the browser. Do not export an RPC token. A verified challenge and matching delegation are separate from measurement approval. No approved build policy is supplied.

**MagicBlock 6 and 7.** `/proof/:id` exposes `release`, `indexStatus`, `index`, `links`, `results` and pending errors. The index fields are open, openSlot, base, baseCallbackSlot, bots, joins, arm, tick, requests, callbacks, sirens, windows, outcomes, bell, result, settlement and close. They are hints for `indexed(id, saved.index)`. The existing fallback is `history(id, progress)`. Results include seat, owner, board, deliveries, victims, qualified, attended, delta, sequence, total, prize, ranked and paid. Keep a successful Grab, Place or heist signature outside the rolling Step list. Replayed drop draws and displacement are checked. A historical recorded pickup seat alone is not independent Grab evidence.

In `online/sheet.ts` the parallel session already consumes `data.waveLinks`. To include each actual request and event, replace the mapping inside `links.push` with this spread. Use the selected wave number for the highlight.

```ts
...data.waveLinks.flatMap(w => [
  { label: 'Wave ' + w.wave + ' · VRF request', value: w.request },
  { label: 'Wave ' + w.wave + ' · Crash VRF source', value: w.callback },
  { label: 'Wave ' + w.wave + ' · Siren', value: w.event },
  { label: 'Wave ' + w.wave + ' · Next reseed', value: w.next },
].flatMap(x => x.value ? [{ label: x.label, kind: 'er' as const, value: x.value }] : []))
```

For an odds explanation use `w.odds`, `w.roll`, `w.draw`, `w.sample`, `w.trigger` and `w.outcomes?.[seat]`. Never use the last callback as the current wave source. An absent legacy outcome is unknown.

## Claude's ordered release checklist

These commands describe future operator actions. None ran against devnet during this round. Work from backend. Use approved operator signing facilities. Never put signer material, TEE tokens or private journals in evidence.

1. **Freeze and back up.** Stop new admissions on the old service. Finish or refund booked events and drain every active or delegated room, pending relay, 481-byte legacy unsettled award and old opening. Record Config.rooms, every pending expense and all paid orders. Cold-copy the entire data directory, current executable, IDL and deployment metadata. Keep one writer. Do not reuse the historical two-ELF rent benchmark as a v4 initializer.
2. **Reproduce.** Use the actual reviewed 40-character commit and pinned toolchain. Run both project checklists above. Rebuild the IDL and v3 executable, compare hashes and resolve any unexplained difference before upgrading. Verify the existing program ID, upgrade authority, IDL authority and Config admin independently. Leave authorities intact.

```sh
PROGRAM_ID=CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN
anchor idl build -p crasho -o target/idl/crasho.json
cmp target/idl/crasho.json sdk/src/idl/crasho.json
bash scripts/build-v3.sh
solana program show "$PROGRAM_ID" --url devnet
```

3. **Program, then IDL.** Upgrade the existing program with its current authority and approved payer. Record the finalized deployment slot from ProgramData. Wait for the TEE to serve the identical slot and executable. Publish the matching IDL with the current IDL authority. Check the fetched IDL against the reviewed JSON. No fresh initialization or blanket setup script on the existing cluster.

```sh
solana program deploy target/deploy/crasho.so --url devnet --program-id "$PROGRAM_ID" --upgrade-authority "$AUTH" --fee-payer "$PAYER"
anchor idl upgrade --provider.cluster devnet --provider.wallet "$AUTH" -f target/idl/crasho.json "$PROGRAM_ID"
anchor idl fetch --provider.cluster devnet "$PROGRAM_ID" -o /tmp/crasho-published.json
```

4. **Sign the release.** Use the existing upgrade authority to sign exactly the bytes of the first command's output using detached Ed25519, no newline, envelope or wallet prefix. The canonical payload is the UTF-8 JSON array in `sdk/src/manifest.ts`. Check the two hashes, full commit, build flags, program and slot first. Use the base58 signature in the second command. Publish only the signed public JSON.

```sh
npx tsx scripts/release.ts "$SLOT" "$COMMIT" > release-message.bin
npx tsx scripts/release.ts "$SLOT" "$COMMIT" "$DETACHED_B58" > release.json
```

5. **Stage the server paused.** Install the matching SDK, server, scripts and IDL. Preserve `CRASHO_DATA_DIR` and point `CRASHO_RELEASE` to the signed file. Set `CRASHO_PAUSE=1` before starting. Confirm clock, base genesis, pinned TEE, validator, queues, feeds, 300 seconds, 10 ms, normal Week mode, SOAR policy and collection. Keep the existing authority out of the server. Check session sponsor and shared-IP caps can cover `/quota.eightFreshLamports` and provide liquid peak float plus recovery and refund funds.
6. **Migrate state.** Keep `recovering.json`, `magicblock.json`, `sponsor.json`, `proof-index.json`, `bookings.json` and all legacy evidence. Back up new `treasury.json` and `releases.json` with them. Never delete an unresolved liability. Allow the initial full treasury scan to finish. Reconcile exceptions, scheduled-but-interrupted events and uncertain openings before unpausing. A lost cursor triggers a rescan. Restore related files from the same checkpoint. No SQL migration. Existing Config, Week, legacy receipt and replay layouts remain readable. PendingConfig is created on proposal, the Pool on first new opening, and v4 receipts include the eight-byte claim deadline.
7. **One-time reserve setup.** Confirm the policy game `8kVCoYvHH5iLx5cyerKYxsW4eneMEREfFARnPmXUh7DU`, mint `EXH7RRBikastpFnqNP5fUBwCtXFHRRQm1cpYe3xRkqCG`, private stock, permissions, decimals zero, supply at most 1,000,000 and no freeze authority. Confirm no pending legacy payout. With explicit operator authorization for **irreversible mint-authority revocation**, run `npx tsx scripts/setup-reserve.ts "$HOST_PATH" --revoke-devnet-issuance`. It commits a deterministic 9,000-unit relay, then funds the policy ATA and revokes issuance together. Check finalized vault balance, null issuance and freeze authorities, funded keeper and host escrows, SOL crank, current/next PvP and Solo Weeks and SOAR mapping. This is unrelated to the program upgrade authority. Do not rotate the host with private relays outstanding.
8. **Client and acceptance.** Integrate the UI snippets, publish the matching game with the correct `VITE_CRASHO_SERVER`, then restart the single writer unpaused. Inspect `/health`, `/release`, `/quota`, `/week`, `/order`, then replay 91, 109, 110, 113 and 114. Run the disposable four- and eight-owner rehearsals separately. Check the live banner in a real camera as well. Compare `/release/:id`, `/proof/:id`, `/recap/:id`, invoice and ER-rate outputs. Archive public receipts and a copy of the proof index, excluding private state. Check the selected release slot predates the opening.
9. **Fault drill and rollback.** On disposable infrastructure stop after StartRoom, after settlement, during private withdrawal and during refund confirmation. Re-arm from the marker. Run `releaseSettled(id)` as another payer, then let the host close. Stop payout work, wait past receipt offset 481, submit the unsigned `claimPrize` transaction with an independent funded payer and retry the worker. Require exactly one payout, the late reserve credit and no outstanding liability. Test rotation with an unsettled award using the fixed policy and base SPL, preserving access to the old relay until drained. If any gate fails, pause admissions and keep recovery running. Resolve v4 rooms and liabilities before any compatible rollback. Restoring an old server or binary alone cannot reverse issuance revocation or reinterpret new receipts safely.

### Config and future multisig

For a routine change, use the current admin to propose, inspect the PendingConfig PDA and wait at least 86,400 chain seconds. The current admin applies exactly the reviewed proposal. Recheck the pending fields immediately before approval. The old handover script now only proposes the Config change. Keep Config unchanged for this release.

**Future step only.** The current upgrade authority is `4H2h46CbM1TqEFwro6U3N2Dih7BiaZeqxf6LeJ32MFFg`. First implement and review verification of an on-chain release-hash approval by the governance vault. A PDA cannot issue the current detached Ed25519 manifest signature. Test the new verifier and recovery path with the current authority still in place. Separately obtain an approved delayed multisig, verify threshold, independent members, timelock, emergency procedure and a successful test execution. Use its **vault signer PDA**, not the multisig state address. No such vault or approval was supplied.

With `c` connected as current Config admin, `admin` its existing signing adapter, and `vault` the verified vault PublicKey, the Config instruction sequence is below. Send the second transaction only after independent inspection and expiry of the delay.

```ts
const cfg = await c.config()
const m = c.program.methods as any
const accounts = { admin: admin.publicKey, config: P.config, pending: P.pending }
const propose = await m.updateConfig(cfg.host, cfg.erValidator, cfg.vrfQueue,
  cfg.erVrfQueue, cfg.matchSecs, cfg.slotMs, cfg.devHour, vault)
  .accountsPartial(accounts).instruction()
await c.sendBase(new Transaction().add(propose), [admin])
// In a separate approved session after PendingConfig.after
const apply = await m.applyConfig().accountsPartial(accounts).instruction()
await c.sendBase(new Transaction().add(apply), [admin])
```

Verify Config.admin, then transfer IDL authority and finally loader upgrade authority. The skip flag is specific to a verified PDA that cannot co-sign a top-level CLI transfer. Verify each resulting account and have the vault execute a test proposal. Do not run these commands for Round 30B.

```sh
anchor idl set-authority -p "$PROGRAM_ID" -n "$VAULT_PDA" --provider.cluster devnet --provider.wallet "$AUTH"
solana program set-upgrade-authority "$PROGRAM_ID" --url devnet --upgrade-authority "$AUTH" --new-upgrade-authority "$VAULT_PDA" --skip-new-upgrade-authority-signer-check
solana program show "$PROGRAM_ID" --url devnet
```
