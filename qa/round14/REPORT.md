# CRASHO • Round 14 playtest

## Live result

The production browser build connected to https://crasho.201-18-198-162.sslip.io with an independent sponsored guest. No local match server, program changes, deployment or seeded account state. Room **76** returned the Magic Action settlement message at 353.3 seconds on the harness clock. [Room account](https://explorer.solana.com/address/3paBxGQYX295pGsBWh1nPMnCsiqpEyg6U17fRxfuMkBU?cluster=devnet) · [WebSocket messages and visible actions](hosted/online.json) · [hosted /rooms receipt](room76.json).

The Playwright driver used the visible direction arrow and hand label to send movement keys and E. It was swept, grabbed on the street, placed on floor 1, raided, got home with loot and eventually filled four pads. The driver did not click Bench after filling the pads. This run used the deployed bots. A server deployment by the owner is required for a live pacing comparison.

| Final rank | Runner | Points | Deliveries |
|---|---|---:|---:|
| 1 | 100x Larry | 2,833 | 1 |
| 2 | Copy Cat Carl | 2,565 | 1 |
| 3 | Short Sally | 1,964 | 1 |
| 4 | Airdrop Andy | 1,556 | 2 |
| 5 | Forever Bag Benny | 1,523 | 5 |
| 6 | Stable Sid | 1,321 | 5 |
| 7 | Diamond Dan | 932 | 3 |
| 8 | Guest | 570 | 3 |

The recap counts one banked steal. Its 8,117 Wen is Home net worth from the SDK. The server’s separate ranks.wen field is 6,277, the room score accumulator. The win order uses points and deliveries. [Desktop](hosted/1440-results.jpg) · [Phone](hosted/390-results.jpg) · [Provisional state](hosted/390-provisional.jpg).

An earlier attempt, [room 75](room75.json), also closed by Magic Action. The single-process browser exited before its recap. [Earlier session](online/online.json). No settlement was inferred from a timeout.

## Pacing

[Identical Practice driver](pace.mjs) · [before](pace-before.jsonl) · [after](pace-after.jsonl). Three deterministic seeds (11, 73, 100), 60 ticks per second, no market feed, same actions before and after. These simulations use returning-player rules to isolate pacing from the guide. Numbers below are the median of the highest rival score in each run.

| Player input | 60 s before → after | 300 s before → after |
|---|---:|---:|
| Stationary | 650 → 340 | 3,206 → 1,093 |
| Built-in Auto | 630 → 430 | 3,795 → 2,080 |

Bots can still win. The budget limits new trips and upgrades as a function of elapsed time and human progress. It leaves defence, already-carried loot and earned points alone. The server uses the strongest human progress, checks predicted and confirmed home position and removes the double human weight. Its pure pacing and location predicates are exercised by [server tests](../../backend/tests/round14.test.ts). The client and Practice enforce home-only manual locks. That restriction is not a change to the deployed program.

## What changed

- Practice teaches a pickup, the blue stripe, earning, a real ground-floor raid and an escape. One scout leaves the neighbouring pad exposed for the first raid. The first guided wave starts closer, with five seconds of warning, after a street pickup. Skip restores the normal cadence. Reload clears the active threat and schedules a new one. Online guidance follows real inventory, available pads and chain arrival times. It cannot move the server’s first wave.
- Both cameras use a padded ray with immediate shortening, eased extension and nearby sign cutaways. Practice steering uses the same gates, stair bays and vault plates as bot navigation. Online arrows route around locked circles. Street pickups are free, so the ranking balances rate, travel distance and a local search radius.
- Bank, income, shield, Crash, goal and carry stay visible. Less frequent actions live in Base or Menu. The hand no longer advertises an unavailable Grab. The market explains the effect on income. Results put the player first, with a podium, compact standings and an expandable season section.
- Five event motifs, a short award banner and opt-out camera punch cover Legendary pickups, banked steals, survival, liquidation and Airdrop. Practice Send It waits for a newer price, ignores duplicate samples, cancels unfilled orders, and tests the adverse threshold before expiry. Practice additionally holds the extra yield until success. This is a deliberate Practice balance choice. The deployed program’s payout timing is unchanged.
- Bench suggestions compare stored and active rates. Upgrade buttons name the shortfall or location. Shield expiry gets a 15-second warning. Shared settings, touch-specific help, tab cues, discovery styling, offline Retry, leaderboard tabs, number formatting and one-use title wallet selection complete the menus.
- The flat red rectangle in judge 1’s screenshots is Ultra Rare Pepe Pepper. [The model](../../game/src/render/toys.ts) already builds its trading-card slab in 3D. Kept the approved artwork. The brand loader covers the first world render, and an empty collection turntable says “Unboxing…”.

## Verification

[Game checks](check-game.log) and [backend checks](check-backend.log) include the requested type checks, production build and test suites. The game includes [guide, steering, lock, serialization and camera tests](../../game/tests/round14.test.ts) and [captured oracle history](../../game/tests/game.test.ts). Vite still warns about large chunks. No new software was installed.

## Visual evidence

[Screen comparisons](SCREENS.md) cover 1440 × 900 and 390 × 844. Practice and front-door baselines were captured before editing. Hosted comparisons use the earlier judges’ images where available. The table marks missing baselines for online subviews. The last desktop Collection pass measured zero overflowing tier labels. [Post-change screen log](after/screens.json) records a 108 px phone HUD including Skip (12.8% of 844 px) and no visible button or range smaller than 44 × 44 in the sampled Practice and title views.

[Play the first two minutes](practice/index.html) locally or open the [frame directory](practice/). The capture uses the built-in Auto toggle on a fresh profile. These are 88 timestamped screenshots covering 120.2 seconds, with no generated intermediate frames. [Input driver](first.mjs) · [HUD text and saved counters](practice/first.json). At the final read the simulation had completed 7,406 ticks, three deliveries, one steal and two saves.

| Seconds | What to look for |
|---:|---|
| 2.4 | [Street pickup](practice/390-frame-0024.jpg) |
| 4.9 | [Placement and earning](practice/390-frame-0049.jpg) |
| 11.0 | [Raid](practice/390-frame-0110.jpg) |
| 17.4 | [Loot returned](practice/390-frame-0174.jpg) |
| 21.6 | [Street warning and escape route](practice/390-frame-0216.jpg) |
| 29.1 | [Green candle surrounded by lava](practice/390-frame-0291.jpg) |
| 34.1 | [Survival award](practice/390-frame-0341.jpg) |
| 37.6 | [Return trip](practice/390-frame-0376.jpg) |

A separate browser run [reloaded during the wave](reload/390-midwave.jpg). The [resumed run](reload/390-resumed.jpg) retained 91 Wen, +22/s and the carried creature, scheduled the next Crash in 44 seconds and hid the tutorial. [Reload observations](reload/resume.json).

## Change map

Paths below are relative to game/src unless stated otherwise.

| Item | Main files |
|---|---|
| First run and reload | main.ts, save.ts, game/state.ts, game/tick.ts, game/guide.ts, online/match.ts |
| Camera | render/boom.ts, render/view.ts, render/homes.ts, online/arena.ts |
| Rival pacing and local locks | game/bots.ts, game/economy.ts, backend/server/src/bots.ts at repo root |
| HUD and results | ui/hud.ts, online/ui.ts, ui/round14.css |
| Steering and pickup range | game/physics.ts, game/guide.ts, online/rules.ts, online/match.ts |
| Rewards | audio.ts, ui/moments.ts, main.ts, online/match.ts |
| Economy and Bench | game/economy.ts, game/tick.ts, ui/panels.ts, online/home.ts |
| Touch, Settings, markets and Collection | ui/preferences.ts, ui/guide.ts, ui/panels.ts, ui/round14.css, opening.ts |
| Retry, lobby and leaderboards | opening.ts, online/index.ts, online/network.ts, online/ui.ts |

## Limits

- Both TypeScript checks passed. Game build passed with the bundle-size warning. Game tests passed 46/46 and backend tests 23/23.
- No script or console errors were recorded in the completed hosted and two-minute Practice runs. The separate airplane-mode check recorded four expected disconnected resource requests. Some earlier single-process Chromium attempts exited during capture, including [native browser exits](browser-exits.txt). The complete captures used fresh browser launches.
- After room 76, the last client pass refined gate steering, goal distance, expiry handling, lock and market copy, net-worth labels and menu spacing. The hosted screenshots predate those refinements. There was no additional live room after that pass.
- Phone evidence is from Chromium viewport and touch emulation. Auto demonstrates timing and reachability, not first-time human comprehension. Camera colliders cover the major solids and built slabs. Decorative edges and every possible viewing angle have not been exhaustively tested.
