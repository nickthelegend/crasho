# Round 32B: on-chain 8.7, MagicBlock 8.8, money 7.4 → 9/10

Judges on the live build (HEAD 0bf94f0): on-chain **8.7** (qa/round31/judge-2-onchain.md), MagicBlock **8.8**
(qa/round31/judge-3-magicblock.md), money **7.4** (qa/round31/judge-4-money.md). Read all three fully.

## Do, in this order
1. On-chain top 10 except #5/#6 client display (UI session). #1: ties must not be decided by seat order; use the room's
   VRF output (or an equal split) for tied podium places, provably. #2: the buyer can reclaim a booking payment if the
   room never delivers, without the host (escrow PDA or equivalent; booking payments go to it, release on delivery).
   #4 with MagicBlock #8: a permissionless WEN reserve claim the player (or anyone) can send after the unlock, plus a
   server endpoint that returns the unlock time, vault, pending amount and an unsigned claim transaction. #10 publish
   both failure thresholds and keep their denominators stable (room-audit now reports `strayBaseCallbacks`,
   `rollupTotal`, `rollupFailed` separately from the totals; keep every number public).
2. MagicBlock #3 (bind the contested pickup to the award: commit a drop id + listing at spawn, emit Grab/Place/Steal
   with it, verify seat from chain events not the trace), #4, #6 (Bell-time summary event for an unfinished wave), #7
   (time to first playable input: measure each opening phase, parallelise or batch what is safe, target < 25 s from
   join to live), #9 (prove which ticks eHydra executed vs host scheduling, verified per decoded tick).
   #4: every room has 5–7 failed rollup transactions at opening: MagicBlock's VRF oracle (payer vrfkfM4u…) submits the
   *Solana-queue* (Cuj97…AxGh) seed callback to the rollup as well as to Solana, where one copy succeeds; on the rollup
   it fails "Account is immutable". Read MagicBlock's oracle source (github.com/magicblock-labs/ephemeral-vrf) to find
   why it routes to the rollup and whether the request can avoid it (e.g. request flags, request after delegation on
   the rollup queue instead, different callback accounts) — fix it if a program/server change does; otherwise write a
   precise issue for MagicBlock in qa/round32b/MAGICBLOCK-ISSUE.md (evidence links, repro) for Claude to send.
3. Money #2–#10 (#1 needs real buyers: never invent them; add an organizer contact field read from a server env var
   `CRASHO_CONTACT`, "Setup required" when absent, and an opt-in renewal on the recap). #2: a booking rehearsal where
   the booked players play the REAL game in browsers (game/tests/browser.mjs), not a standalone canvas. #3: one
   organizer series with two linked dates seven days apart. #10: refund rehearsal script and a separate treasury
   address support; write the exact treasury-key step for Claude (you cannot create keys on the VPS).

## Files you own (a parallel session owns the UI)
backend/**, game/src/replay/**, game/src/online/{network,rescue,sponsor,history,magicblock,booking,bookingInvite}.ts,
root docs (*.md). Do NOT edit game/src/{ui,render,game,market}/**, main.ts or other game/src/online files; write any
client change needed there as exact code in your REPORT.

## Checks
backend: `cargo test`, `npm test`, `npx tsc --noEmit -p .`; anchor IDL rebuilt and committed JSON matches; game:
`npx tsc --noEmit`, `npm test`, `npm run build`. qa/round32b/REPORT.md: each item → change → test/evidence, and Claude's
ordered deploy checklist (program incl. any `program extend` size, IDL, server, migrations, one-time setup). Program
changes must stay upgrade-compatible with existing accounts (rooms 91–119 must keep replaying and verifying). No
deploy, no commit, no keys, no devnet transactions. Stop every process you start.
