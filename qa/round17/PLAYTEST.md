# Round 17 · Steal, escape, defend

**Practice passed in a fresh Chromium profile.** The runner banked on attempt 1 and recovered the stolen copy for 80 points. These are scripted observations. A human fun score and live Solo results are still open.

## Before

The [Round 16 session](../round16/judge-1-gameplay.md) recorded 0/4 banked raids, no raid on the player's pads in roughly six unshielded minutes, sirens about 50 seconds apart, about 70% of the clock in Crash and no Send It unlock in about 20 minutes. Those were the judge's observations, not a replay with the same seed. [Before sheet 1](before-1.jpg) · [Sheet 2](before-2.jpg) · [Sheet 3](before-3.jpg)

## Fresh run · seed 4249033856

| Game seconds | What happened | Evidence |
|---:|---|---|
| 2.22 / 4.73 | Grabbed a real street listing and placed it. Ethena Depegasus · Printing Wen. | [Start](start.jpg) · [Timeline](practice.json) |
| 10.75 | Started hold one. Stable Sid was 45.67 m from home. | [Hold](hold.jpg) |
| 12.23 / 14.20 | Lifted the copy, still on lesson 4 with zero steals. Used the one 1.2 s Juke at the exit. | [Lift](lift.jpg) · [Touch](lift-390.jpg) · [Dash](juke.jpg) |
| 15.37 | Yoink banked! Hostile acquisition. Lesson 5 began at the bank. | [Banked](banked.jpg) |
| 20.05 / 32.13 | First siren with a bag. Safe! +50 pts · 7/8 survived. The candle paid 35 points plus 15 for the carried copy. | [Siren](siren.jpg) · [Clear](survived.jpg) |
| 48.62 | Four pads occupied. The stronger arrival increased production by 1 Wen/s. The displaced copy moved to the Bench. | [Undo](promotion.jpg) · [390 px](promotion-390.jpg) |
| 95.63 | Send It ready at 68.41 **wall seconds**. ETH had 62 real samples spanning 65.741 s. | [Ticker](ready.jpg) · [390 px](ready-390.jpg) |
| 600.00 / 660.00 | Shield expired, then the approach began a minute later. Short Sally is raiding pad 1! Tag her! | [Shield](shield.jpg) · [Arrow](incoming.jpg) · [390 px](incoming-390.jpg) |
| 664.60 / 664.62 | The runner intercepted the raider and was already within tag distance at the lift. Score went from 827 to 907 on the next tick. | [Lift against us](defend.jpg) · [Recovered](tagged.jpg) · [390 px](tagged-390.jpg) |

### Crash share

Siren times in game seconds were 20.05, 100.05, 180.05, 260.05, 340.05, 420.05, 500.05, 580.05, 660.05. All 8 intervals were 80 s. The first wave has a shorter guided route. Later duration varies by kind.

* Warning through clear took 16,049 of 43,200 ticks, or **37.15%** of the 12 minutes. This includes each 5 s siren.
* Launch through tail took 13,349 ticks, or **30.90%**. Staying in the plaza paid zero survival points.
* Practice and Solo use 80 s normally. PvP stays at 48 s for sustained pressure. Mega and high volatility retain the 48 s interval. Actual dump triggers can interrupt the normal schedule.

## How to reproduce

Run `cd game && node tests/round17.mjs` with the existing browser dependencies. The [driver](../../game/tests/round17.mjs) starts only the local game front end, opens a fresh profile, and uses the existing replay clock at 60 ticks per game second. It sends keyboard events and reads the HUD goal, waypoint and context. After the lesson it seeks a better producer, then guards the base. It fixes camera yaw and renders selected frames at 1152 × 768 and 390 × 844. The phone images are viewport checks. The run uses keyboard input.

The replay normally disables network polling. The driver connects the real Practice oracle to its normal feed input, waits on wall time for the unlock and accelerates later game ticks. No injected prices, inventory, rewards or bot positions. This measures game time, not real-time frame rate or sustained 12-minute feed uptime. In [practice.json](practice.json), sample tuples are count, latest publish second, price and elapsed observation milliseconds. Notice deltas cover that whole tick, so repeated notes on one tick must not be added together.

The earlier four iterations are [pass 1](runs/pass-1.json), [2](runs/pass-2.json), [3](runs/pass-3.json) and [4](runs/pass-4.json). All four also banked in one hold and tagged once. Replays exposed [a hidden Undo button](runs/before-promotion-390.jpg) and [the sack blocking the gate camera](runs/before-juke.jpg). The final screenshots above show the fixes. A separate 24-seed Practice test follows the built-in guide with Auto and checks for a bank within two holds. Neither the controller nor the bots guarantee a win.

## Rules and deployment boundary

* A bot chases the current carrier after 600 ms plus 80 ms per metre beyond 8 m. Patrols move away from home. The lesson seeks a legal ground-floor target whose owner is over 15 m away. Proximity still tags. Online lots are open circles and the guide routes around shut gates. Practice uses the actual doorway.
* The new Solo shield limit applies at hold start. The persistent active-play shield continues to count down normally for PvP. The squad starts assigning a legal, unloaded attacker at 112 s and gives the owner extra warning during the hold. Locks, fresh pads, the robbed timer and the lack of a free attacker can delay it. Online direction and alerts use confirmed hold and lift state.
* The existing Step level byte uses bit 7 to request Juke. Height checks use the remaining bits. Upper carry flag bits track one shared budget for overlapping stolen bags, preserving bit 0 for bounty. No account sizes, instruction signatures, SDK or IDL changed.
* A runner with bags compares travel time plus 1.5 s against local wave arrival. The early warning is covered by the two-map regression test. Two risk-taking bots can try to outrun the wave. Washed street finds return as pickups. Stolen copies go back to their owners. A full on-chain street rotates the oldest listing in the same block when one exists.
* Promotion skips contested, insured, owned and active contract copies. Practice compares current income and offers 10 s to undo. The program compares base rates and requires Bench space. Online Undo uses the existing at-home exchange for 15 s, which starts a new pad tenure. Airdrop and Moonswap detection distinguishes the new producer from the displaced copy.
* Send It needs 61 observed samples, a full minute and no gap over 3 s. Switching hosts keeps history. Closed and missing prices cannot enable a send. The browser run proves readiness, not a liquidation.

**No hosted room or local backend was run.** Claude needs to upgrade the program, then update the bot server and game. Verify Solo in a fresh wallet after deployment, including rollup step timing during Juke, the 90 s cap, the raid around 2:00, a paid ride on the results card and an on-chain promotion and Undo. Verify a PvP shield lasts past 90 s. No commit or deployment was made.

## Checks

[Captured check output](checks.txt)

| Directory | Command | Result |
|---|---|---|
| backend/programs/crasho | `cargo test` | 71 passed, 1 ignored by default (captured devnet Market workload) |
| backend | `npx tsc --noEmit -p . && npm test` | Typecheck passed, 28 tests passed |
| backend | `npx tsx --test server/src/bots.test.ts` | 4 passed. This file is inside the permitted server source directory, outside the package test glob. |
| game | `npx tsc --noEmit && npm test && npm run build` | Typecheck and production build passed, 69 tests passed. Vite warns about the large toys chunk. |
