# Round 32B · release handoff for Claude

This is a local candidate. The judges reviewed 0bf94f0. The checkout started on b4f869d with the Round 31 reports. No deployment, commit, new wallet, privileged change, transaction submission to devnet or message to MagicBlock. No grade, buyer, renewal, refund or opening-speed improvement is claimed from these changes.

**Hold admissions during the upgrade.** New opens require an approved release and a 24-hour wait after approval. The existing result parser in the parallel UI work also needs the 545-byte change below before rollout. The release signer, two independent reviewers, a third council member and any governance vault must be supplied by the operator. No production pilot is enabled.

## What was verified

| Check | Result |
|---|---|
| backend · cargo test | 104 passed, 0 failed, 1 ignored. The existing captured_market_tick_workload requires an explicit market snapshot. |
| backend · npm test and npx tsc --noEmit -p . | 86 passed and typecheck clean. The new cases are in [round32.test.ts](../../backend/tests/round32.test.ts). |
| backend · anchor idl build -o target/idl/crasho.json, cmp target/idl/crasho.json sdk/src/idl/crasho.json, bash scripts/build-v3.sh | IDL matches byte for byte. SBPF v3 built. [Sizes and hashes](build.json) include both the full ELF and release hash, and both file and canonical JSON hashes. |
| game · npx tsc --noEmit, npm test, npm run build | Passed on the shared workspace. 128 tests, word budgets for 76 screens at two sizes, production build. This includes concurrent UI changes. |
| Offline opening wire check | IDL-built unsigned transactions measured 732 bytes for Solo, 862 and 958 for booked four- and seven-owner rooms, and 811 for eight owners without a base request. Each fits the 1,232-byte packet limit. No simulation or send. |
| Read-only replay | [Room-by-room results](replay-checks.json). All 18 settled rooms from 91 through 119 produced 4,030 draw checks and zero differences. Rooms 92–95 and 107–108 needed full history. Indexed and full reads also agreed for 91 and 117. The finalized base histories of 96–106 have CloseRoom and no SettleRoom. Room 99 includes AbortRoomBase. There is no scoring result to certify for those eleven. |
| Read-only award recheck | The replay script also checked the surviving awards for 113–119 with decoded owners. Empty payment or ranking signatures are preserved. Solo rooms with no submission do not acquire an invented SOAR receipt. |
| Read-only audit and cost control | [117 audit](room-117-audit.json) and [117 invoice](invoice-117.json). These are historical records from the previous program. They cannot establish v5 performance. |

From the repository root run `bash backend/scripts/replay-range.sh` or `FULL_HISTORY=1 bash backend/scripts/replay-range.sh 91 117`. For the read-only controls run the following from backend. The rate command intentionally exits nonzero for 117.

```sh
npx tsx scripts/invoice.ts 117
node --import tsx --input-type=module -e "import {auditRoom} from './scripts/room-audit.ts'; console.log(JSON.stringify(await auditRoom(117,4),null,2))"
npx tsx scripts/er-rate.ts 117
```

## On-chain findings

| Rank | Change | Evidence and remaining check |
|---|---|---|
| 1 | v5 freezes the roster before the first private VRF draw. At start the program uses the canonical mixed seed, SHA-256 of 32 zero bytes followed by that output. It shuffles ranks 0–7 using the separate crasho/tie/v5 domain, Room PDA, mixed seed and byte counter, with rejection sampling before each Fisher–Yates swap. Points and deliveries still come first. The Bell, profile win, prize calculation, products and replay use the same lower-is-better rank. TieOrder and the retained receipt expose it. | [Rust ranking](../../backend/programs/crasho/src/game.rs), [award test](../../backend/programs/crasho/src/rewards.rs), [SDK verifier](../../backend/sdk/src/roster.ts). The fixed zero vector gives 2,6,7,1,3,0,5,4. Both replay paths compare against the verified callback. Historical 117 keeps the original outcome. |
| 2 | Each v2 date funds a 145-byte Night PDA derived from night, sponsor and the 16-byte date ID. The buyer pays 10,000,000 lamports plus persistent rent and network fees. Payment commits the treasury, date and signed memo digest. Binding requires at least four owners and a start window of −30 to +180 seconds. Release before start +1,200 seconds requires the matching settled competitive entitlement, attendance and two native Ed25519 checks for distinct roster owners and session signers. Each signs the escrow, room, terms digest and owner. At the deadline anyone may refund the principal only to the original buyer. The terminal account survives. | [Program](../../backend/programs/crasho/src/booking.rs), [offline builder](../../backend/sdk/src/night.ts), boundary test and two-date journal recovery test. GET /refund/ID?payer=PUBLIC_KEY supplies a wire. With the host absent, build refundNight({id,sponsor}), set a recent blockhash and the caller as fee payer, sign and broadcast after the deadline. No treasury signature. A rendering report remains a client assertion. Legacy transfers retain their old refund procedure. |
| 3 | Delayed 2-of-3 approval binds the canonical manifest digest, finalized loader slot and intended authority. Activation checks loader state, records activation and retires the previous release at the replacement deployment slot. Each open checks deployment and authority. Receipt and opening bind the digest and interval. Browser and server accept a governance PDA via on-chain approval. An on-curve authority also needs its detached signature. | [Council](../../backend/programs/crasho/src/releases.rs), [verification](../../backend/sdk/src/manifest.ts), duplicate reviewer test and interval/rotation tests. A missing manifest or interval crossing retirement fails verification. Approval controls admission. An untransferred loader key still controls upgrades. The TEE hash is a current observation. No retrospective TEE attestation or retroactive approval is claimed. |
| 4 | The existing permissionless redeem rule is exposed by [claim.ts](../../backend/sdk/src/claim.ts). GET /wen/ROOM/SEAT?payer=PUBLIC_KEY reads finalized Clock, Policy and entitlement and returns beneficiary, mint, vault, destination, pending units, now, unlockAt and tx. The default payer is the beneficiary. Before unlock or after consumption tx is null. After settlement +600 seconds any funded signer can create the fixed player ATA and redeem once. Replay rebuilds locally, simulates, checks signed bytes and refreshes the ATA receipt. Home looks up to eight recent pending journal candidates and checks them against finalized state. | Before, exact-unlock, independent payer, summary and consumed-bit tests. [Replay controls](../../game/src/replay/claim.ts). The local RESERVE_DRILL below exercises worker stop and restart. An outstanding private relay returning after an independent claim still needs a separate real ER run. |
| 7 | The booking driver records play in each browser. The audit requires 600 ticks, one scoring Bell, one settlement CPI, detached Homes, verified awards, early and late signed actions per human, a delivered contested drop, human heist or defense, and bot movement when mixed. Recovery switches cover opening interruption and a missed Bell. | 117 has 68 actions, 4 detached Homes and fails sustained play. Drop delivery establishes custody, without proving two human attempts. A fresh eight-owner run, mixed bot run, timeout requeue and interrupted opens remain operator gates. |
| 8 | Indexed replay, fallback and CLI use the same opening, signed join, roster and settlement decoder. Both replay paths pass owners to award checks. Fallback pages Avatar history to scoring and can scan the Room if an SDK action hint was omitted. Missing coverage fails explicitly. | [History](../../game/src/replay/history.ts), [roster](../../backend/sdk/src/roster.ts), [range check](../../backend/scripts/replay-range.sh) and the replay results above. |
| 9 | GET /quota?wallet=KEY and reservation share the side-effect-free room budget planner and dated float guard. Fresh, returning and eight-fresh-on-one-IP estimates expose net, peak, limiting budget, reset and provisional assumptions. The server commits the checked reservation synchronously. Solo remains an admission allowance. | Shared-network, cooldown, limits and non-mutating quote tests. The actual roster, concurrent reservations and current balance govern final acceptance. Live quoted-versus-finalized cost comparison is still due. |
| 10 | [Failure classification](../../backend/server/src/failure-rate.ts) pages finalized Room history, deduplicates signatures and checks configured network, failed VRF instruction, oracle payer, queue, program, Room and Immutable error. GET /proof/ROOM points to /failures/ROOM after indexing. Both thresholds are strictly below 0.5%. underTarget follows rawPass. | 117 total 706, failed 5, raw 0.7082153%, **fail**. strayBaseCallbacks 5, rollupTotal 701, rollupFailed 0, adjusted 0%, **pass**. Start through scoring inclusive is a separate 0/684. All five links, slots, logs and both fractions are in the audit. Exactly 1/200 fails. No denominator substitution. |

On-chain 5 and 6 are owned by the UI session. Replay also has manual award refresh and links each verified seat to its receipts.

## MagicBlock findings

| Rank | Change | Evidence and remaining check |
|---|---|---|
| 3 | v5 commits drop ID, creature and listing at spawn. DropAction encodes spawn, Grab, Steal on interception and Place. A carry marker follows inventory moves. DropSummary commits the transition count at the Bell. Replay checks scoped program logs, actual instruction, room, avatar, signer, prior holder, matching Grabbed or Placed event, delivery and award owner. The trace cannot choose the winning seat. | [Trace decoder](../../game/src/replay/draw.ts), [chain binding](../../game/src/replay/history.ts), v5 trace test, Rust pickup and interception tests. A new hosted drop-to-deposit receipt remains due. |
| 4 | Inspected MagicBlock's upstream oracle at cacbdd8213727fbf1747a52bb394a32f5f881e4d. Queue filtering depends on magicblock-core, while the public TEE returned core. This is a plausible cause requiring upstream confirmation. The request has no routing flag. Callback account changes cannot select the oracle bank. The base starter draw precedes bot Home creation. Eight-human rooms already skip that draw. | [Issue ready for Claude](MAGICBLOCK-ISSUE.md) includes primary source links, successful base receipt, all ER failures, reproduction and expected behavior. No upstream message sent. The mixed-room raw miss remains open. |
| 6 | WaveAtBell records the unfinished wave and masks. Replay separates swept, sheltered without save points and outside the band. Missing v5 outcomes fail. Legacy cutoffs are identified from the launch and scoring clocks where possible. | Bell and replay checks, including 117 wave 6. Legacy masks are never invented. A v5 last-wave capture is outstanding. |
| 7 | Preparation overlaps seed waiting with blockhash and Home reads, parallelizes independent profiles and Homes, signed joins and paired delegation batches, drains writes before recovery, and delegates the Room last. The server records open, base wait, consent, profile/Home, joins, bots/secret, delegation batches, Room delegation, propagation, spawn, market, seal, private draw, start and arm. GET /rooms groups recent samples by fresh and returning with p50/p95 and queue wait. | Browser logs guest, matched, playable and first control timestamps separately. A scheduled wait is included in queue time. The rehearsal fails if any matched-to-input result reaches 25 s or is absent. No new timing sample is available. Measure unscheduled join-to-input separately before claiming the target. |
| 8 | Same reserve path as on-chain 4. Claim recovery remains accessible from replay after results polling ends. | SDK transaction test. Home hook below. |
| 9 | [Execution decoder](../../backend/sdk/src/hydra.ts) checks each decoded tick, crank and Bell against the keeper, preceding eHydra instruction, executor signer and derived task PDA. The index records executions with signatures, slots, scoring and commit intent. Replay labels samples separately and distinguishes host scheduling, fallback and unverified calls. | [117 audit](room-117-audit.json) records 610 executions including 600 ticks, six scheduled reseeds, two Bells with one score, host start and arm. Archived transaction test checks altered task/executor and host attribution. A schedule log alone cannot prove a base commit. |

## Money findings

| Rank | Change | Evidence and remaining check |
|---|---|---|
| 1 | [Order and recap](../../backend/server/src/pages.ts) read CRASHO_CONTACT, escape it and display “Setup required” if blank. A delivered package has a voluntary renewal request and reference. A subsequent signed package can link the prior order. The order draft remains local. | Tested contact escaping and renewal linkage. Interest is nonbinding and public. No external contact, real price decision, paid conversion or verified renewal. Record the denominator and refusals separately as described in [BUSINESS.md](../../BUSINESS.md). |
| 2 | [booking-devnet.ts](../../backend/scripts/booking-devnet.ts) opens the public invite in 4–8 separate contexts using game/tests/browser.mjs. Each goes through guest admission, actual controls and the 3D arena. The rendered mesh callback signs a room-specific acknowledgment, retries the same report and the server retains signed evidence. v2 rejects headless reports. Rehearsals are labeled. | Signed quorum/retry tests. The driver saves three timed views per context, input records and a final audit on successful delivery. This driver has not run against v5. Separate operators and devices are still needed to establish genuine attendance. |
| 3 | One signed v2 order can reserve both starts atomically, exactly 604,800 seconds apart. It funds two separate PDAs in one transaction, with individual invites, refund states, a linked recap and calendar link. First start is within seven days. | Two-PDA serialization, overlap, second-date reconstruction and lost-journal tests. Choose the pair option for the package. The automated single-night drill cannot establish a seven-day return. |
| 4 | [invoice.ts](../../backend/scripts/invoice.ts) supports room, retired attempt and booking IDs, separate ledgers, principal, disposition fees, peak before receipt, rent, credit movements, unresolved approvals, attempts, optional overhead and contribution per return. | 117 covers 39 finalized transactions. Room 65,013,871 plus sessions 9,721,400 equals 74,735,271 lamports. Peak 79,911,601, fees 230,000, booking transfer 10,000,000, net debit 64,735,271. Overhead and contribution remain null. Residual account movements do not establish recoverability. Eight-seat, repeated, failed and refunded controls remain due. |
| 5 | Wallet-signed RSVP precedes funding. First eight plus a capped replacement pool can enroll. Each date reserves ten approvals, including no-shows. A co-signed session consumes a slot and is journaled to the date. Short-lived pending-send protection covers ambiguity. Existing IP, wallet, daily and Solo controls remain. | [Budget](../../backend/server/src/trust.ts), RSVP and shared-IP tests. Approval is a conservative cutoff. A signed transaction that never lands may use a slot until reconciliation. The invoice separately flags missing finalized signatures. |
| 6 | New series IDs are order-specific. The recap compares the first delivered cohort with its linked second date, reports new qualifiers, intersection, rate and full package lamports per return. Game-wide returns and organizer-signed counts remain separate. Flags cover reciprocal play and identical cohorts. | Cohort and renewal isolation tests. Commercial status is false for devnet. One wallet is not proof of one person. |
| 7 | [Organizer desk](../../game/src/online/booking.ts) saves one ordered multi-selection with a signature and acknowledgment. Recap and invites use capacity-filtered eligible, blocked, waiting and selected lists. Binding and finish compare each owner and seat. | Nine-RSVP, replacements, disconnect, capacity, cancellation and signed-report tests. Confirm reconnect and final signed joins in the operator run. |
| 8 | The booking page shows the price, pilot link, moderated crew, actual sign preview, local date, duration, delivery, custody and fee terms before purchase. The memo binds the approved name and artwork digest. Draft and wallet help are available. | Game build and [public offer](../../BUSINESS.md). The previous [117 rehearsal](https://crasho.201-18-198-162.sslip.io/recap/a249f9fe5441c4bf4d9743ca8b10e269) is labeled. Check 844×390 again after integration. |
| 9 | Settled scorecards use actual podium entries and indexed Rugged events, including a reversal when available. Signed attendance permits a free cosmetic. Copies, equips and subsequent qualified returns are distinct counters. | Attendance and unauthorized-equip tests. No WEN or gameplay effect. Home and rival rendering still need the two hooks below. |
| 10 | Separate treasury mount, public frontend pin, per-address scan cursor, permissionless deadline refund, [refund-drill.ts](../../backend/scripts/refund-drill.ts) and invoice reconciliation. | Legacy refund restart and v2 escrow recovery tests. A real missed-start refund, independent reviewer, timed restore, missed placement and duplicate drill remain outstanding. |

## Exact UI handoff

Only the parallel session should change these files. The game tests passing with older fixtures do not cover the new entitlement length.

1. In game/src/online/rules.ts replace the entitlement length guard with the following condition.

```ts
![481, 489, 497, 545].includes(data.length) ||
```

Replace the old 497-byte rank check and the adjacent policy declaration and early return with this block. The release digest starts at 497. An open receipt still contains zeros in its ranks.

```ts
const policy = data[48]
if (policy === 0 || policy === 2) return null
if (data.length >= 497 && [...data.subarray(489, 497)].sort().join() !== '0,1,2,3,4,5,6,7')
  throw Error('Invalid tie order')
```

2. In game/src/online/home.ts replace the dashboard signature. The existing opening.ts passes the full /home response. No change is needed there.

```ts
export function dashboard(h: HomeState & {
  wen?: WenBalance
  pennant?: { crew: string; room: number; equippedAt: number } | null
  reserves?: { id: number; seat: number; pending: number; unlockAt: number; vault: string }[]
  reserveReadIncomplete?: boolean
}, g?: Game) {
```

In the !g branch, insert these concatenations immediately before `face(best, 'heroFace') +`. The linked replay derives the transaction and lets another fee payer sponsor recovery.

```ts
(h.pennant?.equippedAt
  ? '<b>' + escape(h.pennant.crew.replaceAll('_', ' ')) + ' · #' + Number(h.pennant.room) + ' pennant</b>'
  : '') +
(h.reserves ?? []).map(r =>
  '<a href="/replay/' + Number(r.id) + '">' + Number(r.pending) + ' devnet WEN · room ' +
  Number(r.id) + ' · seat ' + Number(r.seat) + ' · claim from ' +
  escape(new Date(r.unlockAt * 1000).toLocaleString()) + ' ↗</a>'
).join('') +
(h.reserveReadIncomplete ? '<small>Some reserves unavailable. Check the room replay.</small>' : '') +
```

3. In game/src/online/arena.ts insert `let seenPennants = -1` next to `let rise = 0` above draw. Inside draw before `moodMap = prices` insert this code. The helper removes prior-room sprites and disposes their textures.

```ts
if (seenPennants !== room.id) {
  seenPennants = room.id
  void import('./bookingInvite').then(m => m.showPennants(world, room)).catch(console.warn)
}
```

## Ordered deployment checklist for Claude

These steps are future operator work. All chain-changing commands require the existing reviewed signers and an approved devnet window. Keep private files outside the repository and build context.

1. **Integrate and drain.** Apply the UI handoff. Review the full tree and record the actual reviewed 40-character commit. Verify independent signers, target authority, council membership, funding and a rollback plan. Close new sales, let legacy dates complete or resolve them with the sponsor, pause admission with CRASHO_PAUSE=1 and drain rooms, delegations, escrow liabilities, legacy transfers, claims, relays and unconfirmed sends. Snapshot the single-writer volume, previous image, binary, IDL, signed manifests and public authorities. Reconcile legacy treasury exceptions before changing the address. Do not run two writers.

2. **Reproduce the build.** From backend use the pinned platform-tools v1.56 and cargo-build-sbf 4.5.0. Run the checks above, then the following commands.

```sh
anchor idl build -o target/idl/crasho.json
cmp target/idl/crasho.json sdk/src/idl/crasho.json
bash scripts/build-v3.sh
PROGRAM_ID=CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN
solana program show "$PROGRAM_ID" --url devnet
wc -c target/deploy/crasho.so
```

At finalized read slot 535124811 the upgradeable ProgramData account was 1,252,693 bytes including its 45-byte header. Capacity was 1,252,648 bytes. The 1,329,200-byte ELF needs **76,552 additional bytes**. Re-read the allocation immediately before extending. Recompute max(0, ELF bytes − current payload capacity) if the artifact or allocation changed. Skip extension if already sufficient. This is an increment, never a target account length.

3. **Upgrade the existing program and publish the IDL.** With the reviewed fee payer, current upgrade authority and IDL authority, use the following for the measured allocation. Confirm extension, finalized upgrade slot and program hash before proceeding. Fetch the IDL and compare canonical JSON with the SDK. Confirm the executable actually served by the TEE LoaderV4 bank agrees with the release hash.

```sh
solana program extend "$PROGRAM_ID" 76552 --keypair "$PAYER" --url devnet
solana program deploy target/deploy/crasho.so --url devnet --program-id "$PROGRAM_ID" --upgrade-authority "$AUTH" --fee-payer "$PAYER"
solana program show "$PROGRAM_ID" --url devnet
anchor idl upgrade --provider.cluster devnet --provider.wallet "$IDL_AUTH" -f target/idl/crasho.json "$PROGRAM_ID"
anchor idl fetch --provider.cluster devnet "$PROGRAM_ID" -o /tmp/crasho-published.json
node -e "require('node:assert/strict').deepEqual(require('/tmp/crasho-published.json'),require('./sdk/src/idl/crasho.json'))"
```

4. **Enroll the council and approve the release.** SLOT is the new finalized ProgramData deployment slot. The council script exports instruction JSON only. Independently decode each export against the reviewed IDL, assemble it with a fresh blockhash in the operator signing flow, obtain its indicated signatures, submit and verify finalization. Initialize once with the existing Config admin. All arguments except the manifest are public addresses in the council commands. Reviewers must be distinct. Keep signer material off the server.

```sh
npx tsx scripts/council.ts init "$ADMIN_PUB" "$R1" "$R2" "$R3" > init-ix.json
npx tsx scripts/release.ts "$SLOT" "$COMMIT" > release-message.bin
npx tsx scripts/release.ts "$SLOT" "$COMMIT" "$SIGNATURE_OR_PDA" > release.json
npx tsx scripts/council.ts approve release.json "$PAYER_PUB" "$R1" "$R2" "$TARGET_AUTHORITY" > approve-ix.json
```

For an on-curve loader authority use its base58 detached Ed25519 signature over release-message.bin exactly, without a newline or wallet prefix. For a verified off-curve governance vault set SIGNATURE_OR_PDA to the literal PDA and TARGET_AUTHORITY to its signer address. The manifest digest excludes the signature. Check the digest, reviewer addresses, target and Release.after on chain. **Wait at least 86,400 chain seconds from approval.**

5. **Complete the authority decision, then activate.** If moving control, first verify the delayed multisig with a test execution. Use the [Config proposal, delayed apply, IDL and loader transfer sequence](../round30b/REPORT.md#L211-L233) with all current values unchanged apart from the verified vault signer. Check each authority. If governance is unavailable, an expressly approved on-curve release can use the existing authority, with the single-key risk still outstanding. Changing authority after activation requires a new deployment and approval. The loader must match the approved target at activation.

```sh
npx tsx scripts/council.ts activate release.json > activate-ix.json
# For later upgrades, instead supply the currently active release PDA.
# npx tsx scripts/council.ts activate release.json "$PREVIOUS_RELEASE_PDA" > activate-ix.json
```

Submit the reviewed activation through the signing flow. Confirm Council.active, activation slot and any previous retirement slot. Keep every public manifest for historical lookup. Install release.json as /opt/hk/crasho/release/release.json.

6. **One-time VPS treasury setup for Claude.** Run only on the VPS, with the approved Solana CLI available to root. Confirm the host file is readable by the container's node user and verify ownership after creation. This command refuses to overwrite an existing treasury. If a treasury already exists, reconcile its public address and custody before using it.

```sh
cd /opt/hk/crasho
sudo sh -eu -c '
  umask 077
  test -f keys/host.json
  test ! -e keys/treasury.json
  solana-keygen new --no-bip39-passphrase --silent --outfile keys/treasury.json
  chown --reference=keys/host.json keys/treasury.json
  chmod 600 keys/treasury.json
'
TREASURY=$(sudo solana-keygen pubkey keys/treasury.json)
HOST=$(sudo solana-keygen pubkey keys/host.json)
test "$TREASURY" != "$HOST"
printf 'Treasury public address %s\n' "$TREASURY"
```

Back up under independent custody, record a named reviewer and fund only the devnet fee buffer. Maintain the separate capped host float. The Compose file mounts the new key read-only at /keys/treasury.json and sets CRASHO_TREASURY_KEY. Outside Compose the server retains a host fallback for compatibility. Do not use that fallback for a hosted rehearsal. Two keys on one machine still share a compromise boundary.

7. **Migrate and stage paused.** Preserve the existing data volume, bookings, sponsor approvals, recovery state, product journal, releases, historical indexes and old treasury scan file. Each new treasury gets its own treasury-PUBLIC_KEY.json cursor and must catch up from finalized history. Preserve off-chain placement reports in the backup. Rebuilding a payment cannot recreate those signatures. The old address still needs review for late v1 receipts. Existing Room, Home, Profile and entitlement accounts need no conversion or blanket initialization. New Room state reuses the starter-seed area only after the transcript is committed. Entitlement bytes 0–480 stay unchanged. The optional deadline starts at 481, ranks at 489, digest at 497 and open/settle slots at 529/537. Existing accounts continue on their original rules.

Set CRASHO_PAUSE=1, CRASHO_CONTACT to the actual organizer contact, the trusted proxy and reviewed IP/day caps in backend/deploy/.env. If contact is absent the public copy says “Setup required”. From /opt/hk/crasho run the following.

```sh
docker compose --env-file backend/deploy/.env -f backend/deploy/docker-compose.yml up -d --build
docker compose --env-file backend/deploy/.env -f backend/deploy/docker-compose.yml logs --tail 120 crasho
```

Verify /health reports the expected program, release, distinct host and treasury. Its ok flag stays false while paused. Confirm devnet genesis, pinned validator, queues, oracle feeds, 300 s match, 10 ms slots, normal Weeks, SOAR, keeper, crank, reserve ATA and private relay stock. No new mint, policy initialization or issuance revocation is part of this upgrade. Restore any missing room manifests from approved backups. Preserve old indexes and rebuild missing entries from finalized history with scripts/index-proofs.ts only with the other writer stopped. The enhanced execution index is generated for new rooms. Do not rewrite previous room results.

8. **Build the client and verify staging.** From game supply both build-time variables. Use only the public treasury address from step 6. Check award parsing, preview, wallet and guest entry, the public contact and both dated invites. Verify the actual server address when staging elsewhere.

```sh
export VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io
export VITE_CRASHO_TREASURY="$TREASURY"
npx tsc --noEmit
npm test
npm run build
```

9. **Exercise disposable ledgers before broad admission.** From backend run each local mode separately. Use compatible local validator, SOAR, MagicBlock validator, oracle and empty queue inputs through LOCAL_VALIDATOR, SOAR_SO, MB_ROOT, MB_DUMPS, MB_EMPTY_QUEUE and LOCAL_VRF_SO as needed. These scripts create disposable test identities when run. No such runs were performed here. The local genesis admission fixture in scripts/local-admission.ts is only a way to test room recovery without waiting a day. Test the actual council flow separately.

```sh
INTERRUPT_OPEN=before npx tsx scripts/booking-local.ts
INTERRUPT_OPEN=after npx tsx scripts/booking-local.ts
MISS_BELL=1 npx tsx scripts/booking-local.ts
INDEPENDENT=1 npx tsx scripts/booking-local.ts
RESERVE_DRILL=1 npx tsx scripts/booking-local.ts
REFUND_ONLY=1 npx tsx scripts/booking-local.ts
ABORT=1 npx tsx scripts/booking-local.ts
REPEAT=1 npx tsx scripts/booking-local.ts
```

Check non-inclusion or landed opening, final budget reconciliation, owner timeout and requeue, independent release, early/duplicate WEN rejection, finalized vault and player ATA deltas, resumed worker, failed placement and a single terminal refund. To test a delayed private relay, stop between its commitment and withdrawal, allow the base claim, then restore the worker. Verify one player deposit and the relay returning to the reserve. A stopped base worker alone does not exercise this case.

10. **Controlled hosted checks.** In a restricted rehearsal window enable admission only for the intended testers, set CRASHO_PAUSE empty and recreate the service. Verify /health.ok and /quota.grouped before spending. The current browser driver pins the public devnet game and server, and requires the separate public treasury plus an existing, externally stored disposable buyer. It sends one paid rehearsal per invocation. Run each command as a separate reviewed date after reconciliation. Preserve every evidence directory even on a failed gate.

```sh
export CRASHO_TREASURY_ADDRESS="$TREASURY"
npx tsx scripts/booking-devnet.ts "$DISPOSABLE_BUYER" 8
npx tsx scripts/booking-devnet.ts "$DISPOSABLE_BUYER" 4
CRASHO_REFUND_DRILL=1 npx tsx scripts/booking-devnet.ts "$DISPOSABLE_BUYER" 4
```

For the missed-start case the script books without guests, tests an early refund by simulation, waits for chain time, discards the submission response, checks one finalized payout to the original sponsor and simulates a duplicate. To prove independence, stop the event worker on disposable infrastructure after finalized payment. An admission pause alone leaves the worker active. Check the fee payer in refund.json. If interrupted, resume **the saved intent** with the command below. Never create a second payment for an uncertain result.

```sh
CRASHO_REFUND_DRILL=1 npx tsx scripts/refund-drill.ts "evidence/booking-$BOOKING_ID" "$DISPOSABLE_BUYER"
```

Restore one writer from backup, confirm the same terminal signature and reconcile a late payment, missing placement, duplicate and past-date exception with the named reviewer. Pause on any mismatch. Record the one-hour reconciliation and 24-hour escalation checkpoints in [BUSINESS.md](../../BUSINESS.md). Use a separate approved paired booking for the same organizer and returning players seven days later. Preserve the qualifying wallet intersection and organizer count.

11. **Publish evidence and decide whether to reopen.** On a mounted read-only data snapshot, use the following invoice commands from backend. CRASHO_COST_FILE is optional JSON with actual nonnegative lamport costs for sales, moderation, support, recovery, hosting, oracle and acquisition. Leave it unset when unknown. Keep staff hours and conversion assumptions with the invoice.

```sh
export CRASHO_DATA_DIR="$SNAPSHOT_DIR"
export CRASHO_PAYER="$HOST"
export CRASHO_TREASURY_ADDRESS="$TREASURY"
npx tsx scripts/invoice.ts "$BOOKING_ID"
npx tsx scripts/invoice.ts "$ROOM_ID"
npx tsx scripts/er-rate.ts "$ROOM_ID"
```

For a retired attempt append its opening signature to the room invoice command. Compare approved, finalized, unmatched and returned amounts before interpreting contribution. Verify 600 ticks, one scoring Bell, CPI settlement, clean Home release, v5 replay with and without an index, per-seat rewards, both denominators, separate timing distributions and placement evidence. Run the archive regression again. Keep failed gates visible, including the oracle issue. Freeze sales and preserve recovery access if rollout checks fail. A previous server or program cannot safely be assumed to understand new active accounts or escrows. Drain them and use a reviewed compatible recovery release.
