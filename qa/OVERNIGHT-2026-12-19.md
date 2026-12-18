# CRASHO overnight report (Dec 18–19, 2026)

The work is on branch `backend-v2` in `projects/scappa-v2`. It is local only: nothing is pushed or deployed, and the program is unchanged.

![overnight sheet](overnight-2026-12-19.jpg)

## Results

| | Before | After |
|---|---|---|
| Brand | Crash Bear, orange drippy logo | **Mertpooh** logo, icon, favicons, HUD, siren and loading screen; new opening (green CRAS climbs, red HO drops, lava splash, Mertpooh peeks, blinks, phone buzzes) |
| 3D brainrots | 4 new memes untested | All 64 rendered on turntables and checked; 9 fixed (#08 #15 #42 #45 #49 #54 #55 #57 #64) |
| PvP room opening | 2/3, then 4/7, with manual host cleanup | **10/10 in a row, zero manual cleanup** (retries kick in on their own) |
| Live PvP on devnet | untested | **19 rooms settled by Magic Action** across rounds 10–11, with 2 real browser players |
| Economy through the UI | untested | Yoink, tag-back, collect, upgrade, lock, sell, Send It, liquidation, runaway catch, insure, moonswap, Next Cycle, Bench, Cold Wallet: all live, with tx links |
| Game-over receipt | no points or winner for disconnected players | full points, winner and ranks; 24/24 matched independent Solana reads |
| Desktop fps (software render) | 19.5 | 34.8 (phone 53.8) |
| Tests | game 35, backend 5 | **game 42/42, backend 9/9** |

## Commits (oldest first)

1. `5518908` 3D: round-8 QA of all 64 brainrots, 9 fixes
2. `10e5bdc` online: bounded matchmaking retries, seat-keeping reconnect
3. `493e23c` perf: batched street props (desktop 19.5 → 34.8 fps)
4. `8551030` brand: Mertpooh replaces the Crash Bear; new opening
5. `6f04ba1` online: a failed room waits for the host release before retrying
6. `e6065ad` online: Bench and Cold Wallet swaps on a full Home, plus runaway timing, liquidation notices, Send It price freshness and the HUD fix
7. `bd25380` qa: round-10 live PvP and economy evidence
8. `6568a8c` server: opening retries, recovery until the Homes are released, full receipts, smarter bots
9. `e5dd0a6` qa: round-11 proof (10/10 openings)
10. `29d6dca` online: "Week of Dec 14" instead of "Week 2971"

## Still open

- **Program compute at the bell.** The bell instruction sometimes uses up its full 400k CU budget (seen in rooms 46 and 56). The host's automatic fallback ends and settles the room every time, but about 20 s late. Fixing it properly means splitting the bell work in the program and redeploying to devnet. That needs your OK, because I don't deploy overnight.
- **Bots never caught a runaway live.** The route maths is now correct and unit-tested, but no successful bot catch happened in the test rooms.
- **Retry exhaustion is unproven live.** No opening needed all six attempts, so the escalation path is only unit-tested.
- **60 fps on real hardware is unmeasured.** Headless software rendering gives about 35 fps on desktop and 53 fps on phone.
- **Wallet extensions are untested.** All play used guest session keys.

## Your calls

1. Approve a devnet program redeploy for the bell compute split (yes/no).
2. Fast-forward `main` to `backend-v2` (local, fast-forward only).
3. Push or keep local (unreleased, so local by default).
