ROUND 11: SERVER RELIABILITY (Nick is asleep; autonomous). You are Astra 6.3 in projects/scappa-v2. This round you MAY
edit backend/server/ (Claude approves, scoped to the four items below). Still do NOT edit backend/programs/, never
deploy, never read/print/copy anything in .keys/ (only pass CRASHO_HOST_KEY="/Volumes/Extreme SSD/Projects/grokbot/projects/scappa/backend/.keys/devnet-host.json").
No mocks, no fake success. Do not commit. Stop everything you start; low RAM.

Read qa/round10/BUGS.md and qa/round10/REPORT.md first. Fix, in this order:
1. Room opening (the big one: 4/7 starts). In backend/server/src/host.ts the readiness wait only checks room, avatars and
   Homes are owned by the program on the rollup; it does not check the RoomSecret, and it proves visibility, not
   writability. RequestReseed then fails preflight with "Account is immutable". Fix: include the secret in readiness;
   then treat "Account is immutable" / blockhash-not-found / VRF-pending preflight failures in seal, reseed and start
   as transient: re-read status and retry with bounded backoff (e.g. 6 tries over ~20 s) before giving up; log the
   phase and error fully (no newline truncation over the websocket). If it still fails, abort and release must also
   retry until the Homes are released (bounded, then escalate loudly), and index.ts must keep a failed/recovering room
   id + release status visible in the read API instead of discarding the runner.
2. Closed receipts: capture the final room (points, winner, ranks) BEFORE closeOut and include them in the `over`
   frame and /rooms history (rooms.ts / host.ts wrapUp ordering).
3. Bots and runaways: bots.ts priority 9 must aim at the runaway's current position on the program's time-dependent
   route (mirror logic.rs's route maths, read only) and only GrabRunaway when on the street segment and in range.
   Treat NotLiquidated after a Tick liquidation as a benign race (re-read the pad, don't retry blindly). Skip bot
   actions the program would reject for an obvious reason (locked target, no tag target, empty hands).
4. The compute-overrun at the bell (room 46): this is a PROGRAM issue: do not change the program. Just make sure the
   host fallback path stays robust and add the measured CU numbers to qa/round11/REPORT.md for Claude.

Prove it live on devnet: open 10 rooms in a row with the same two browser players (plus 2 solo rooms), recording the
start success rate and every automatic retry/recovery; target 10/10 with zero manual host cleanup. Then one full PvP
match to settlement showing the over frame now carries points and winner. Evidence in qa/round11/.
`cd backend && npx tsc --noEmit -p . && npm test` (add server unit tests for the retry classifier and the runaway
route); `cd game && npm run build && npm test`. Write qa/round11/REPORT.md. Final answer: per item, files changed,
before/after numbers, honest gaps.
