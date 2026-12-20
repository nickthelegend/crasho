# Round 30B: on-chain 8.4, MagicBlock 8.7, money 6.3 → 9/10

Judges on the live build (HEAD 79909cb): on-chain **8.4** (qa/round29/judge-2-onchain.md), MagicBlock **8.7**
(qa/round29/judge-3-magicblock.md), money **6.3** (qa/round29/judge-4-money.md). Read all three fully.

## Do, in this order
1. On-chain top 10 (all of them). For #8 governance: keep the current upgrade authority key (you cannot touch keys);
   add what is verifiable without new keys — a release manifest (program hash, IDL hash, slot) the server serves and
   the client checks, two-step config changes with a delay, admission checks — and write the exact multisig step for
   Claude in the REPORT.
2. MagicBlock #1, #2, #4, #8, #9, #10 (#3, #5, #6, #7 client display is the UI session's; give it any server field it
   needs, documented in the REPORT). #1 must link each wave to the VRF request/callback that produced it.
3. Money #2–#6, #8, #10 (#1 needs real buyers — prepare the priced offer and an order page, never invent buyers).
   #4: a paid booking is recoverable from chain alone (scan treasury memos) without the buyer's browser.
4. Failed rollup transactions < 0.5% per room, all oracle and scheduler attempts in the denominator (round 28B measured
   1.43%: same-slot VRF failures, oracle submissions). Find the causes and fix them; give a script that measures a
   hosted room from chain.
5. `backend/scripts/booking-devnet.ts <sponsor-key-path> [players=4]`: a REAL devnet booking on the hosted server —
   quote, pay 0.01 devnet SOL with memo, the server verifies, the scheduled PvP room opens at the booked time with N
   headless guest players that actually deliver/steal so they qualify, banner shown, recap/attendance and receipt
   printed with explorer links. Claude runs it after deploy with a disposable funded key (refuse any path under .keys).

## Files you own (a parallel session owns the UI)
backend/**, game/src/replay/**, game/src/online/{network,rescue,sponsor,history,magicblock,booking,bookingInvite}.ts,
root docs (*.md). Do NOT edit game/src/{ui,render,game,market}/**, main.ts or other game/src/online files; write any
client change needed there as exact code in your REPORT.

## Checks
backend: `cargo test`, `npm test`, `npx tsc --noEmit -p .`; anchor IDL rebuilt and committed JSON matches; game:
`npx tsc --noEmit`, `npm test`, `npm run build`. qa/round30b/REPORT.md: each item → change → test/evidence, the
failure-rate method and local result, and Claude's ordered deploy checklist (program, IDL, server, migrations, one-time
setup). Keep old rooms' replays verifying (91, 109, 110, 113, 114). No deploy, no commit, no keys, no devnet
transactions. Stop every process you start.
