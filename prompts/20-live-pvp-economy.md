ROUND 10: LIVE PVP + EVERY ECONOMY ACTION ON DEVNET (Nick is asleep; work autonomously). You are Astra 6.3 in
projects/scappa-v2. Read qa/round8/REPORT.md first (what round 8 proved and its gaps: PvP untested, room 42 needed
manual host recovery).

Rules: do NOT edit backend/programs/ or backend/server/ (if you find a server/program bug, write it up precisely in
qa/round10/BUGS.md with evidence; Claude decides). Never deploy. Never read, print or copy anything in any .keys/
folder (only pass CRASHO_HOST_KEY="/Volumes/Extreme SSD/Projects/grokbot/projects/scappa/backend/.keys/devnet-host.json").
No mocks, no staged state, no fake success. Do not commit. Stop every server and browser you start; one server, at most
two browser contexts at a time (low RAM).

1. Live PvP: run the server as in round 8, open TWO independent Playwright browser contexts (two sponsored sessions =
   two players) and play one full room to settlement through the real UI: both players grab, place, upgrade, one
   yoinks from the other (hold on the right floor), the victim tags the thief back once, a bear wave hits, the room
   settles by Magic Action. Screenshots from both sides at each beat + the settle tx, in qa/round10/pvp/.
2. Every economy action, live, through the UI (not by calling the SDK directly, except to read state for evidence):
   collect, upgrade (each track), lock, sell, sendIt (2x/5x/10x) and a liquidation if the market moves, grabRunaway,
   insure, moonswap, nextCycle if reachable, Bench and Cold Wallet. For each: before/after on-chain state (read via the
   SDK), the tx signature, and a screenshot, in qa/round10/economy.md. Anything the UI cannot do, or that the chain
   rejects, is a bug: fix it in game/ (client) and retest; if the cause is backend, BUGS.md.
3. Room-opening reliability: reproduce the round-8 "room 42" failure if you can (open ~5 rooms in a row), find the
   root cause in the client, fix what is client-side, and record the success rate before/after.
4. `cd game && npm run build && npm test`; `cd backend && npx tsc --noEmit -p . && npm test`.
Write qa/round10/REPORT.md. Final answer: what works live (with tx links), what you fixed (files per fix, so Claude can
commit each fix separately), BUGS.md items, honest gaps.
