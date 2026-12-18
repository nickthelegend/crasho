# CRASHO · Round two playtest

**Verdict — I wanted another run after the first narrow escape. I wanted a much quieter HUD by the third.** The original ten-minute run ended with the camera inside a staircase and 32.5 million Wen that couldn't buy a missing ingredient. The retest ended at home with both ingredients, a clear view of the pads and a working Next Cycle button. Both screen sizes reached the first reset at **8:07**. I held the button after the ten-minute checkpoint and verified R1 on both.

[Title](round2/after/desktop-title.png) · [Play on a phone](round2/after/phone-live.png) · [All 64 stamped portraits](round2/portraits-64.png) · [All 64 Three.js models](round2/toys-64.png) · [Action sequence](round2/actions/)

## Five fixes in order of impact

1. **Give the first Cycle a credible finish.** In the baseline, Auto targeted a secret Insider from across the map. By 90 seconds it printed 60,038 Wen/s while the card still lacked Foundation Sold Noodles. Auto now respects the 5 m discovery radius, takes a short first delivery, targets missing ingredients, and makes room for better earners on full pads. Every second refresh reserves existing Yellow and Orange listings for the two targets if missing. I set R1 to 975,000 Wen, up from 550,000, to fit the new income ranges. Auto returns home for approval and never spends the player's Wen.
2. **Get the runner out of the stairs.** The approach to a ramp could send the runner against a side wall, then put the wall between the avatar and the camera. Route selection now exits the stair lane, accounts for the closed vault and cuts away obstructing stairs. Auto tracks the direction of travel. Deliveries rose from five to seven on the comparison seed.
3. **Keep rendering from delaying input.** The renderer culls distant objects, uses cheaper geometry earlier on Low, skips multisampling on narrow screens and adapts the 3D resolution under sustained pressure. Text and touch targets stay at native CSS resolution. In a separate 96-pad stress scene at 1280 × 800, the plaza went from 65 draw calls and 224,839 triangles at full detail to 48 and 97,210 on Low.
4. **Make the escape route obvious.** Teal stairs, lime trim, directional chevrons, a climb prompt and a shelter indicator distinguish safe ground from the five road colours. The warning gives the time until the front reaches the runner. The progress strip follows the five zones. The phone warning displaces secondary guidance. [Crash approaching](round2/actions/33-the-crash.png) · [Safe on the deck](round2/actions/05-high-ground.png)
5. **Make a moving grab and a one-handed check easier.** A street tap now buffers for 200 ms and reaches 2.08 m, up from 1.8 m. Yoink still requires a 1.5 s hold within 1.6 m. Ground acceleration and braking are 41 and 55 m/s². Full joystick travel takes 43 CSS pixels. The phone uses larger action targets, a two-column pad grid and a three-row tier selector. A final desktop pass fit Genesis in the visible tab row and added an overflow assertion. [Desktop book after that fix](round2/book-desktop.png) · [Phone book](round2/after/phone-book.png) · [Touch grab](round2/actions/phone-grab.png)

## Same seed, same game time

The before build already had the expanded roster, new feeds and ownership rules. The art team revised 36 portraits during the review. The final build uses the latest placements. Different routes mean these are time comparisons, not identical camera poses.

| Desktop at 10:00 before | Desktop at 10:00 after |
| --- | --- |
| ![Runner obscured by the stairs](round2/before/desktop-600s.png) | ![Home with the card ready](round2/after/desktop-600s.png) |

| Phone at 0:42 before | Phone at 0:42 after | Final approach at 0:58 |
| --- | --- | --- |
| <img src="round2/before/phone-042s.png" width="220" alt="Crowded warning"> | <img src="round2/after/phone-042s.png" width="220" alt="Directional climb warning"> | <img src="round2/after/phone-058s.png" width="220" alt="Arrow-marked teal stairs"> |

| Checkpoint | Before | After |
| --- | --- | --- |
| First wave | [Desktop](round2/before/desktop-042s.png) | [Desktop](round2/after/desktop-042s.png) |
| Pads | [Phone](round2/before/phone-pads.png) | [Phone](round2/after/phone-pads.png) |
| Deliveries / discoveries / street escapes | 5 / 7 / 9 | 7 / 9 / 9 |
| Bank + pile at 10:00 | 32,524,950 Wen | 3,135,598 Wen |
| Production at 10:00 | 64,038 Wen/s | 12,900 Wen/s |
| First Cycle | [Still missing Noodles](round2/before/desktop-cycle.png) | [Ready](round2/after/phone-cycle.png) · [R1 desktop](round2/after/desktop-next-cycle.png) · [R1 phone](round2/after/phone-next-cycle.png) |

In the final run both copies were in base by 2:00. Total Wen reached 215,734 at 5:00 and 1,022,682 at 7:00. Returning home, depositing the pile and clearing the runner's hands made the card eligible at 8:07. Auto waited for confirmation and income continued.

The [ten-seed check](../game/tests/curve.ts) gave first-ready times of 487, 589, 608, 539, 539, 609, 627, 431, 608 and 574 seconds, in seed order 20261218 then 1–9. Median **9:41.5**, range **7:11–10:27**. Nine of ten fell inside 8–12 minutes. This measures Auto with neutral moods. Skilled players, luck, upgrades and live moves can change the curve.

## Frame measurements

| Chromium viewport | Before fps | After fps | Before → after p95 frame interval | Raw results |
| --- | ---: | ---: | ---: | --- |
| 1440 × 900, Auto quality | 9.55 | **17.91** | 199.7 → 60.4 ms | [Before](round2/before/desktop-metrics.json) · [After](round2/after/desktop-metrics.json) |
| 390 × 844, Low quality | 22.22 | **50.69** | 57.6 → 23.1 ms | [Before](round2/before/phone-metrics.json) · [After](round2/after/phone-metrics.json) |

Playwright ran headless Chromium at DPR 1 with ANGLE/SwiftShader software WebGL. For each live opening I waited 1.8 seconds after the ticker appeared, then counted animation frames for about six wall-clock seconds at the starting gate. The desktop samples were 58 frames in 6.074 s and 108 in 6.031 s. The phone samples were 134 in 6.031 s and 305 in 6.018 s. These short samples exclude the accelerated simulation. **Desktop remains below the 60 fps goal.** A phone-sized viewport does not establish performance on a physical phone or MacBook Air.

## What I tested

- [Round two driver](../game/tests/round2.mjs) ran a fresh ten-minute game before and after at each size. Each used the Play and Auto controls, seed 20261218, seven bots, 36,000 fixed ticks, no position or inventory edits and 18 checkpoints. The development clock advanced between renders. It aligned the camera with the runner for captures. Oracle polling was disabled for these timed comparisons, hence the offline banner. The live openings and production fallback test ran separately.
- [Manual-control scenarios](../game/tests/play.mjs) used scripted input and staged encounters to verify [grab](round2/actions/03-grab.png), [bank](round2/actions/06-place.png), [earn](round2/actions/07-earn.png), [Send It](round2/actions/08-send-it.png), [liquidation](round2/actions/09-liquidated.png) on recorded SOL data, [upgrade](round2/actions/10-upgrade.png), [Yoink](round2/actions/11-yoink-hold.png), [escape](round2/actions/13-yoink-banked.png), [chase](round2/actions/15-chase.png), [tag](round2/actions/16-tag.png), [lock](round2/actions/17-lock.png), [sale](round2/actions/19-sold.png), [Moonswap](round2/actions/21-swap-reveal.png), [vault](round2/actions/32-rug-vault.png) and both [base](round2/actions/24-share-base.png) and [loss](round2/actions/29-loss-card.png) cards. The touch test combined joystick and jump, then tapped Grab.
- [Feature checks](../game/tests/features.mjs) staged the [final second](round2/holding.png) of a Common timer, verified [Owned](round2/owned.png), season credit and save/reload, counted every book tab and checked [Insider silhouettes](round2/after/phone-insiders.png). Units also covered interrupted theft, reset on transfer, eligibility, season rollover, bounty and special spawns. [Season points](round2/season-earned.png) are local practice only. **Owned = practice. Real ownership comes later.**
- The [33-account capture](../game/tests/feed-snapshot.json) came from MagicBlock devnet slot 1082163986. Replaying the original prints with an aged timestamp check for equities and metals produced five [market closed labels](round2/market-closed.png). This is a staged closure, not evidence of an exchange halt. Production handled a deliberately failed primary request and [received live fallback quotes](round2/production-fallback.png). No substitute prices were generated.
- The gallery checks all 64 front-facing decal centres and eight points around each one against the actual mesh. Six obstructed mounts were adjusted before the final pass. Tests passed with **20/20 unit tests**, a clean TypeScript/Vite production build and **zero browser console errors or uncaught page errors** in the gameplay and production checks. SwiftShader logged readback performance warnings while capturing the large gallery.

## Judge’s notes

**Beautiful?** The opening poster and stamped portraits are the strongest screens. The street's colours now explain where to go. Close inspection still exposes much simpler lighting, faces and props on the 3D toys. The contrast is especially visible on the detailed crowd portraits and soft goods.

**Funny?** “My stop loss is a pair of shoes” earns its place during a chase. A liquidated asset physically running away is funnier than any ticker joke. Repeat bot lines lose their surprise fairly quickly.

**Instantly understandable?** The run, grab and teal-stair escape read well. On the phone, the top quarter still has too many competing numbers. Bank, pile, sale price and wealth are four different quantities that take time to learn.

**One more run?** The incoming wall and a risky steal create a genuine choice. Auto waiting for a manual reset is a good stopping point. A one-hour Common hold and a 24-hour high-tier hold are much longer than this playtest. Long-term retention and manual-player balance remain unproven.

**Other limits.** A delayed traditional-market feed can look closed. Genesis needs a verified opening SOL sample from the first UTC minute of the day or the scheduled Dev hour. A browser that missed the open has no daily reference. The season, bots, bounty and progression are local. No real money, wallet, token or prizes are connected.
