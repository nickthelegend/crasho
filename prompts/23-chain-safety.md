ROUND 13: CHAIN SAFETY AND TRUST (autonomous). You are Astra 6.3 in projects/scappa-v2 (branch backend-v2). This round
you MAY edit backend/programs/crasho/, backend/server/, backend/sdk/ and game/src/online/ (only what the fixes need).
Never deploy, never commit, never send devnet transactions that change the program, never read/print/copy anything in
.keys/ or any .env. Never install software or browser extensions. No mocks, no fake success. Stop every process you start.

Read first: qa/round13/judge-2-chain.md (an independent judge's findings; S1..S12 and its TOP 12 table are the spec for
this round), BACKEND-V2.md, backend/README.md. Evidence and report go in qa/round13/chain/ and qa/round13/CHAIN-REPORT.md.

HARD RULE ON ACCOUNT LAYOUTS: Home, Profile, Week, Config, Keeper and Market are persistent accounts already on devnet.
Do NOT change their size or field order. Use existing reserved/padding bytes if they exist (say which), otherwise keep
the state somewhere per-room (Room, Avatar, RoomSecret are recreated every room, so those may change). If a fix truly
needs a persistent layout change, do not make it: write it up as a proposal in the report instead.

Fix, each with Rust unit tests in the program (cargo test --lib) and server tests where the server changes:
1. S1 OWNER CONSENT. A Home can only join a room with its owner's consent. Preferred design (no extra wallet popup): the
   client's existing session key (gpl SessionTokenV2 for home.owner) co-signs the join transaction the server builds;
   join_home requires that signer + a valid, unexpired session token for home.owner (reuse `authorize`). Guests sign with
   their local keypair. The server must refuse to queue a wallet whose consent it cannot get (ws /mm asks the client to
   sign; no signature, no seat). Update game/src/online for this flow and keep every existing error state readable.
2. S2 OWNER ESCAPE HATCH. New owner_release_home (owner or owner's session) on the rollup: allowed when the room can
   release (can_release) or when the room never went LIVE and RECOVER_AFTER has passed; clears in_room/claim/lifted/
   vrf_kind and commits+undelegates the Home. Add a "Rescue my Home" action in My Base (game) that appears only when the
   player's Home is stuck in a room, with plain copy.
3. S3 VRF RESET. release_homes and join_home clear vrf_kind; a pending Moonswap/Airdrop that never got its callback is
   refunded (Moonswap: refund the fee and return the 3 inputs, or land one floor-rate copy of swap_tier; pick one, test it).
4. S10 SOLANA-SIDE ABORT + DURABLE RECOVERY. abort_room_base (host, Solana) for rooms that are OPEN/SEEDED and owned by
   the program, ending in a state close_room accepts. Server recovery: persist the recovering set on disk (a small JSON
   file under a configurable dir, default ./data), sweep stuck rooms at startup, and handle the "parts delegated but the
   room never delegated" case (devnet rooms 32, 33, 35 are real examples: read them, and write in the report the exact
   host commands that would free their Homes; do NOT send them, I will).
5. S4 PUMP. Insurance payout = min(40x rate, 4x premium) and none if the thief's Home was robbed by the victim in the last
   300 s; revenge bonus only when not insured and the earlier theft was the same tier or higher. Test the two-wallet loop
   from the judge report and show it no longer nets positive.
6. S7 WEEK. settle_room requires the right Week PDA (week_of(ends_at)); callable only by the Magic Action / host path.
   Make sure the Week exists before a room starts.
7. S5 RENT DOS. The server sponsors a Home/Profile/session only after fix 1's signature; per-IP and per-day lamport caps
   (env-configurable, sane defaults), readable error when hit.
8. S8 SEND IT ENTRY. Entry price = the first market sample newer than the open (armed_at), not the last cached one.
9. S6 GLOBAL LOCKS. Remove writes to the shared keeper / fee vault from regular ticks (bell only), so rooms don't
   serialise on them. Prove with a test or a read of the instruction metas.
10. S9 + S12 COMPUTE AND REPLAY GUARD. Add a last_tick_slot (per room) guard so a tick runs at most once per scheduled
   slot. Get the heaviest tick lighter (judge suggests splitting mature/events/listings across alternate ticks and no
   Vec in economy::mature). Give a worst-case CU estimate for 8 humans x 12 pads x Send It from a unit-level measurement
   or the existing tick-cu tooling (backend/scripts/tick-cu.ts reads real rollup txs; no new devnet rooms this round).
11. GD polish that the chain should enforce (judge fix 12): 8 s re-hold ban per (thief, victim), 1.2 s post-sweep stun,
   0.25 s grab cooldown, in per-room state only.
12. Minor: liquidate checks now < lev_until; yoink_cancel checks status and check_home; release guards when room_clock
   is None.

Build: `cd backend && anchor build && scripts/build-v3.sh` must produce the SBPF v3 .so (scripts/deploy-devnet.sh refuses
v2 builds). Keep the IDL in backend/sdk/src/idl/crasho.json in sync. Checks that must pass at the end:
`cargo test --manifest-path backend/programs/crasho/Cargo.toml --lib`; `cd backend && npx tsc --noEmit -p . && npm test`;
`cd game && npx tsc --noEmit -p . && npm run build && npm test`.
Final answer: per fix, what changed (files), the tests that prove it, layout impact (must be none for persistent
accounts), deploy notes for me (order: program upgrade, then server, then game), and honest gaps.
