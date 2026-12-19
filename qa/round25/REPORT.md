# Round 25 gameplay

December 19, 2026 · Practice and five-minute Solo · local production builds

All six requested checks passed. [Selected test and browser output](checks.txt) includes the measured HUD widths and sign coordinates. No deployment or commit was made. A fresh hosted match and a new judge score are still outstanding.

## Evidence boundary

The guest client reached the [hosted lobby](p-online-lobby.jpg). The service retried rooms 101–104 and the rollup rejected each start at **1,241 bytes against a 1,232-byte limit**. See the [failure screen](p-online-failure.jpg) and [server events](p-online.json). No live match or settlement completed in that run.

Practice screenshots come from the production game in headless Chromium. The driver advances the actual simulation and loads normal checksummed saves at selected locations. It exercises the controls, including a real hold, home crossing, tag and Send It click. The leverage test uses the repository’s captured SOL updates for Larry’s order and waits for a fresh minute of live quotes for the player.

The 390 px online shots marked **Local program test** use a separate Vite production entry that decodes public Room, Home and Avatar bytes emitted by the Rust test through the SDK and renders the game HUD and arena. They show a controlled scoring scenario. There is no live wallet, attestation or transaction in those images. The clock and floor close-ups are isolated component checks. The local room itself shows “Unverified.”

## Judge fixes in priority order

Numbers correspond to [the gameplay regression tests](../../game/tests/round25.test.ts). Additional checks live in [program tests](../../backend/programs/crasho/src/game.rs), [bot tests](../../backend/tests/bots.test.ts) and the browser drivers below.

| Fix | Change | Evidence |
| --- | --- | --- |
| 1. Larry and the Insider | The carry ceiling is Rare plus one tier per completed Cycle, Speed level and Carry level. Guides prefer eligible gains within 10× current income. Larry still makes long runs. The shared upper curve starts at 240 Wen/s for Mertpooh, reaches 410–450 for Whales and 460–490 for Insiders. | [Guide](01-ladder.jpg) · [Mythic requires Speed 3](01-speed.jpg). Test 01 and Rust `round25_ladder_and_insider_yield` check every Whale and Insider. A full 300 seconds at neutral base rate now earns at most 147,000 Wen from one such pad, or 220,500 at 1.5× mood. Cycles and an independently activated Send It can still raise earnings. |
| 2. Bot steals after three | The three-copy UTC allowance applies at bank time. Subsequent bot steals earn points plus 60 seconds of base production immediately in room earnings. They consume no slot, create no claim, and add no Home cash, item or discovery. Human steals retain their ordinary rules. | [Full Home at 3/3](02-room.jpg) · [room standings](04-room.jpg). Test 02 and two Rust delivery tests cover a full bench, the fourth delivery, human sources and midnight rollover. Room earnings still appear in match statistics. |
| 3. Airdrop race | A prize is one tier above the weakest occupied pad, at least Rare, with progression caps beginning at Mythic. The shared online prize uses the lowest human progression and weakest human pad. Landings move away from scheduled launches by at least 20 seconds. The winner replaces the pickup prompt. Touching the courier with room in the bag transfers the prize once. | [Race](03-race.jpg) · [winner and chase arrow](03-courier.jpg). Both 03 tests and Rust `round25_drop_spacing_and_single_interception` cover the tier floor, slow-wave delay, pickup boundary and transfer. |
| 4. Heists and ranks | A steal awards 220–400 by tier, one point per 10 base Wen/s up to 300, 100 for robbing the current leader, and 25 for banking. Street placement pays 20–150. Rank gains name a rival actually passed. | [Practice bank and rank](04-bank.jpg) · [local Solo](04-room.jpg). The Rust comparison gives three distinct Common steals, including one against first place, **1,135 points** against **1,020** for four distinct Mythic grabs and placements including discoveries. The screenshot is after a fourth room-only Rare bank at 1,418. This comparison excludes unrelated activities. |
| 5. Collection noise | Score changes immediately. Only passive collection messages wait for a five-second batch or exit from the collection area, including a Practice Magnet. | [One collection line](05-batch.jpg). Test 05 batches 42 credits while displaying the bank award immediately. |
| 6. Loot value | Rival pad labels show what the viewer would earn with their own Cycle and the market mood. The owner’s Send It multiplier appears separately. | [Larry’s 5 Wen/s pad with 10× Send It](06-boost.jpg) · [warming feed](06-quote.jpg). Test 06 checks viewer and owner quotes independently. |
| 7. Repeat defence | Choose the highest-value eligible pad and a real runner at least 20 m away. Re-arm after 120 seconds when conditions allow. Practice can send two different raiders after minute 15. Five-minute Solo has repeat single raids. Standings track defences. | [Warning](07-warning.jpg) · [two pads](07-dual.jpg) · [1/1 defended](07-standings.jpg). Test 07 and the Solo scheduler tests check distance, cooldown, tag, value and distinct targets. Online standings use confirmed tags and losses. |
| 8. Camera and signs | Follow the moving runner while preserving a held movement direction and manual camera control. A hold frames the toy. Nearby online house signs disappear within 8 m. Projected signs and DOM labels respect the viewport and HUD. | [Pad hold](08-hold.jpg) · [Practice phone](08-phone.jpg) · [nearby labels](08-signs.jpg) · [floor projection](08-floor.jpg). Test 08 checks steering and centering. At 390 px the floor mesh moved from x = −48.45 to x = 8.00, ending at x = 297.87. |
| 9. Actionable cards and zero awards | Away from home, Send It gives a distance and pins the route. Cards explain unavailable actions. Missing or zero bonuses are omitted and placement feedback starts above zero. | [Away card](09-away.jpg) · [live 36 m chip](09-send.jpg) · [after the click](09-return.jpg) · [bank animation](04-bank.jpg). Test 09 covers numeric, bigint, string and missing bonuses. |
| 10. Reachable rides | The optional prompt budgets travel at current speed and a turn allowance. Practice includes the exit and climb. When too late, the guide offers an unguarded base or dry ground. Emergency shelter guidance stays available. | [Reachable](10-ride.jpg) · [too far with seven seconds left](10-dry.jpg). Test 10 checks both modes, including the stolen-bag penalty. |

## Round 22 phone regressions

- [One Crash pill](p-local-alarm.jpg) survived two notifications for the same siren. The browser asserts one siren image, “Safe” and an empty duplicate-toast lane. Sound remains enabled by the existing preference.
- [The floor sign](08-floor.jpg) fits even when its original projection crosses the left edge. The current shared sign reads “Build floor 2.” The [base panel](02-room.jpg) retains the price.
- [Clock fit test](08-clock.jpg) measures “TEE sealed ✓” at 61.66 px inside a 97.5 px clock. Pending and failed verification remain distinct. All three fit.
- The payout test in row 1 covers the revealed Insider outlier. Payout changes also flow through sale, premium, swap and worth calculations. Original collectible metadata is unchanged.

## Checks and reproduction

| Directory | Command | Result |
| --- | --- | --- |
| backend | `cargo test` | 93 passed, 0 failed. The existing devnet Market workload is ignored by default. Room listing and Home journal offsets passed. |
| backend | `npm test` | 49 passed |
| backend | `npx tsc --noEmit -p .` | Passed |
| game | `npx tsc --noEmit` | Passed |
| game | `npm test` | 107 passed |
| game | `npm run build` with an isolated output directory | Passed |

Run from the repository root. The local room driver cleans up its temporary build. Each browser driver closes its own browser and HTTP server. The separate [guest driver](../../game/tests/round25-online.mjs) requires an explicit online argument and uses a sponsored entry.

```sh
(cd backend && CRASHO_QA_FRAME=1 cargo test round25 -- --nocapture > /tmp/g25-qa.log)
cd game
node tests/round25-room.mjs /tmp/g25-qa.log
VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io npm run build -- --outDir /private/tmp/g25-ready
PROOF_ROOT=/private/tmp/g25-ready node --import tsx tests/round25.mjs
```

[Practice driver](../../game/tests/round25.mjs) · [Room driver](../../game/tests/round25-room.mjs) · [Local frame entry](../../game/tests/round25-frame.js)

## Shared files and Claude’s deployment steps

Round 25 needed two production call-site edits outside its assigned files. In `backend/programs/crasho/src/lib.rs`, grab marks the Airdrop in the existing street carry slot, yoink start checks progression, start and finish stop rejecting steals by daily count, and place bypasses storage and the Placed event for room-only banks. In `backend/sdk/src/index.ts`, the creature, rate and sale helpers read the effective match rates. The three-copy constant, account sizes, offsets and instruction signatures are unchanged by Round 25. A street copy with source zero and carry pad 255 identifies the prize. Score source 24 identifies the leader bonus.

1. Combine these changes with Round 24. Check the serialized Solo start transaction against the 1,232-byte limit before another hosted run. The failed hosted start is outside the gameplay edits.
2. Build and verify the combined SBF program, generated IDL and SDK together. Upgrade the program with Claude’s deployment workflow after current rooms finish. Round 25 needs no account migration.
3. Rebuild and restart the backend with the updated SDK and bot scheduler. Build the game afresh against the hosted server and publish the matching static assets. The isolated QA outputs are for testing only.
4. In a fresh hosted Solo room, verify the seal and siren at 390 px, bank a fourth bot steal, check that Home inventory stays unchanged after settlement, and compare room receipts with the new rates and score journal. Repeat the hosted gameplay judging pass.
