# CRASHO · Round 31 · Judge 1 · UI and game feel

**7.9/10.** The street sells the heist and the controls let me finish one cleanly, but the game hides a raid outcome in plain sight and gives me conflicting reasons to trust my score.

## What to keep

- The [desktop title](judge1/desktop.jpg) and [phone title](judge1/phone.jpg) make Start the obvious tap. The animated street behind the mascot, the raised lime buttons and the consistent line icons give CRASHO its own identity. The [mode picker](judge1/mode.jpg) distinguishes local and devnet play.
- The [desktop Practice HUD](judge1/pr.jpg) and [touch HUD](judge1/n-spawn.jpg) leave the middle open. A lit action, a marked target and a rate are enough to teach the first grab. The [numbered picker](judge1/n-pads.jpg) now matches the pads. Home got me back with an 86 m carry, then stopped for my tap.
- The [street](judge1/n-street.jpg) reads well at speed. The long sightline, colour changes and green stairs make route choices legible. The angry candle wall, [Stay](judge1/n-tail.jpg) and [Clear](judge1/n-clear.jpg) form the strongest sequence in the game.
- Keep the [sale preview](judge1/u-pawn_select_review.jpg), [share card](judge1/share.jpg) and [action receipts](judge1/n-actions.jpg). They show what I lose, what I built and what I actually did. The [pending](judge1/n-result.jpg) and [settled](judge1/n-final.jpg) states changed independently of reward delivery.

## Ten fixes to reach 9/10, ranked by impact

Paths start at `game/src/` unless stated otherwise. S means a local change, M spans screens or states, and L needs gameplay or camera iteration.

### 1. Reconcile match, Solo and weekly points · M

In [room 119](https://crasho.vercel.app/replay/119) I finished [seventh with 773 points](judge1/n-final.jpg). The card also says “Human #1/1”, “Eligible #1/1”, “+500 Solo points” and “No WEN”. [Proof](judge1/n-rewardProof.jpg) gives a total of 500. Back at [My Base](judge1/n-returnHome.jpg), “Week points” is 773. The [Solo lobby](judge1/lobby.jpg) says to qualify without saying what for. The title uses `h.seasonPoints` in `online/home.ts:78–91`, while the reward uses the award account in `online/ui.ts:646–700`.

Lead with “7th of 8 · 773 match points”. Replace the two one-person ranks with the credited Solo amount, its cap, and the real weekly game count. Show “Solo has no WEN” before Start. Keep competitive Week points separate from the Solo ledger and label the raw Home counter by its actual scope. Use the current [server rules](https://crasho.201-18-198-162.sslip.io/health) and finalized award, with a pending state if either is unavailable. Never infer a credit from the match score.

### 2. Make raid alerts readable and actionable · S

[The loss](judge1/n-late.jpg) cost 25/s. On a later [recovery](judge1/n-out.jpg), the [Inventory strip](judge1/n-loss.jpg) looked like a blank cream button. Its DOM text was “Bag recovered”. Computed text was #fff4cb over a #fffef3–#ffebc2 gradient, almost 1:1 contrast. The same issue hid “Stolen by #6 −25/s” earlier. See `style.css:30–47`, `ui/round26.css:1278–1299` and `online/match.ts:1497–1507`.

Set explicit dark ink and checkmark colours on the light outcome button. Keep Defend visually distinct. Preserve the outcome until acknowledgement or a readable replay on return to the street. Test both outcomes with the rendered colours. The presence of text in the DOM missed this defect.

### 3. Let the market explain a decision during play · M

The [market](judge1/n-market.jpg) showed PENGU at 25/s (0) and SHIB at 8/s (0). In the street, [carrying SHIB](judge1/n-carrying.jpg) switched the chip to a long dollar price, then [placement](judge1/n-placed.jpg) switched it straight back to SOL. Neither tells me what would change my income. [Send It](judge1/n-order.jpg) gives an entry, a liquidation line and a risk, but omits the upside and duration. See `online/rules.ts:88–100`, `ui/combat.ts:182–200`, `ui/marketHud.ts:78–104` and `ui/review.ts:13–36`.

Use the existing chip to show the carried toy’s current yield and signed change versus base. On a real threshold crossing, briefly show the affected pad and old → new rate. Explain the 60-second rule and neutral band inside Market. Show the projected boosted rate and duration next to liquidation in the review. Use live rule outputs, including neutral, stale and closed states. Preserve the current quiet HUD between changes.

### 4. Preserve the meaning of the next action · M

[After delivery](judge1/n-placed.jpg) I was on my own base looking at “Home · 7 m”. The intended hint was “Collect · Home ring banks Wen or tap bank” in `online/match.ts:562–566`. The first matching word in `ui/combat.ts:81–99` turns it into Home. The same reduction loses “Room only” and maps Bank, Bench and Place to Place. A full base or wrong floor can send a carrier back toward home again. See `online/rules.ts:179–207`, `online/ui.ts:372–401` and `online/match.ts:1272–1282,1315–1328`.

Pass a typed action, destination, blocker and persistence flag to the HUD. Show “Collect” with a pulse on the real bank, “Use stairs”, “Base full · Sell”, “Bench” or “Bank · Room only” as applicable. Suppress travel to an already reached target. Show the room-only consequence before a hold. Test full floors, full storage and the bot limit as separate cases.

### 5. Keep the prize and the points visible through the heist · L

At [4:16](judge1/n-raidPlace.jpg) I had 125 points. At [4:14](judge1/n-raidBank.jpg) I had 507. The banner covered the producer and the two feed lines showed +25 Wen/s and +100 collection. The other 282 points only became clear in [Details](judge1/n-breakdown.jpg), from +257 heist and +25 banked. The runner also hides much of the target at [Common](judge1/n-grab.jpg) and [Rare](judge1/n-guide.jpg). `render/payoff.ts:100–168` checks HUD bounds, but `ui/lane.ts:95–117` omits the celebration and drops older lines.

Apply the hold camera’s lateral separation to close pickups. Reserve the projected toy and pad rectangle before positioning the banner. Move the banner above it or use the side feed when space is tight. Group concurrent score credits into one verified delta, here “Heist +382 pts”, with the pad rate separately. Keep reduced motion stationary and never sum unrelated events into a heist.

### 6. Distinguish danger on the street from safety at base · M

In the live room, [Impact 3s](judge1/n-impact2.jpg) became [Impact 0s](judge1/n-zero.jpg) while I stood safely inside my base. Tapping the clock aimed me toward the street. In a controlled Practice run, [Impact 1s](judge1/wall.jpg) jumped to [Impact 4s](judge1/washed.jpg) on respawn, alongside “Washed” and “Steal · 53 m”. The avatar reappeared [at home](judge1/after.jpg) under the same red countdown. See `game/tick.ts:44–63`, `ui/hud.ts:221–235`, `online/ui.ts:365–373` and `game/crashClock.ts:4–10`.

At base, show “Base safe” with the street’s remaining hazard time in a neutral colour. After a hit, show the actual loss and remaining stun first. Resume route prompts when control returns. Keep the existing local tail calculation on the stairs and re-evaluate exposure if the player leaves safety.

### 7. Replace replay score strings with a readable finish · M

[Room 117](judge1/replayM.jpg) lists four 125s, four one-delivery finishes and prizes of 5, 3, 1 and zero. Nothing visible explains why seat 0 won. [Room 119](judge1/r119.jpg) asks me to count through two arrays to match my points to deliveries. On both pages the release link is purple on purple. [MagicBlock](judge1/magic.jpg) shows a single generic “Prize” for a multi-award room. See `replay/index.ts:37–47,84–101,166–190`, `replay/receipts.ts:95–109`, `replay/replay.css:50–54` and `online/sheet.ts:89–111`.

Render one row per runner with points, deliveries, award and verification state. Explain the actual tie order when it decides places. Pair the visible runner number with the zero-based seat in technical details. Link each paid seat to its own receipt and identify unresolved awards. Move the release link onto the cream surface in a 44 px row. Keep the checks, failures and raw evidence expandable.

### 8. Give the result card enough space for the player’s own story · S

[Standings](judge1/n-details.jpg) finally includes me and my neighbours, but the top edge cuts through the previous row. [Points](judge1/n-breakdown.jpg) hides the total below the fold. The list measured 367 px inside 312 px while about 240 px below the card was unused. [Scrolling](judge1/n-bottom.jpg) reveals 773. The [rules](judge1/n-rules.jpg) still omit Grab, Delivery and collected Wen, all credited in this run. See `ui/proof.css:131–149,185–205` and `ui/shared.ts:160–166`.

Use the available viewport height minus header, tabs, footer and safe insets. Keep one scrolling region, snap the initial standings position to a whole row and pin the total above Again. Keep the personal score visible when opening Details. Link each credited source to its rule and show a base value plus bonuses for variable awards.

### 9. Turn the collection into a route through the street · M

[Online detail](judge1/n-detail_1.jpg) gives an undiscovered toy a silhouette and Back. The [Rare crossing](judge1/n-rare2.jpg) puts the current gate above the camera while the distant Epic sign is still visible. In Practice the [orange](judge1/street112.jpg) and [red](judge1/street172.jpg) approaches depend on colour. At the [vault](judge1/street231.jpg), “Move to toy” persists over a closed door. [Opening it](judge1/vault.jpg) produced “Rug Vault · 8” without a unit. See `online/home.ts:393–410`, `game/tick.ts:142–159` and `ui/lane.ts:76–92`.

Show a short rarity name and matching emblem at each crossing. Give public collection entries the zone and a pin to a real listing or the zone entrance. Keep secret locations concealed. At either plate replace generic guidance with “Stand on gold”, progress and the actual open time remaining. Clear the route when its target disappears.

### 10. Explain the first visit and finish the booking form · S

[My Base before play](judge1/MyBase.jpg) is a logo and Start Solo. [After play](judge1/n-profile.jpg) the persistent collection is buried under Details. [Host](judge1/host.jpg) places a price-only button near a separate dollar offer. [My bookings](judge1/bookings.jpg) invites signing with no wallet available and shows a small native text field between oversized buttons. See `opening.ts:246–256`, `online/home.ts:78–117` and `online/booking.ts:66–85,238–249`.

Use the empty base to teach “Bring a toy home to earn Game Wen”. Surface discovered count and the next attainable upgrade on return. Label the devnet action with its next step and separate the commercial pilot link. Give the receipt field a persistent “Payment signature” label, full width, 44 px height and inline validation. Offer signing only when a wallet is available.

## Round 29 retest

I played and inspected this build before comparing [Round 29](../round29/judge-1-ui.md), [30A](../round30a/REPORT.md) and [30B](../round30b/REPORT.md). Paths below start at `game/src/`. I distinguish my captures from 30A’s controlled tests.

| # | Verdict | What changed |
|---|---|---|
| 1 · Left hand | Fixed | [Left hand with Big buttons](judge1/scaledHUD.jpg) keeps all four actions upright, inside the screen and opposite the stick. [Room 119](judge1/n-netLeft.jpg) kept the same layout. The offsets in `ui/round26.css:997–1028` and 30A’s two-finger tests cover both layouts. |
| 2 · Bag attribution | Fixed | Pickup has an actor, the local winner alone gets the sound and celebration, and the [tag line](judge1/n-out.jpg) has priority with distinct lost/recovered copy. See `online/match.ts:1163–1174`, `ui/lane.ts:9–17,95–100` and [30A’s collision test](../round30a/after/p-drop.webp). |
| 3 · Crash | Partly fixed | [Impact](judge1/auto.jpg), [Stay](judge1/n-tail.jpg) and [Clear](judge1/n-clear.jpg) use the local trailing edge. The clock targets stairs in `online/ui.ts:240–247`. The separate respawn problem is described above. |
| 4 · Assisted travel | Fixed | [Approach](judge1/n-pads.jpg) and [after placement](judge1/n-placed.jpg) show the robot off. The runner stayed put even after a heist. Both route buttons set a single leg, cleared on input, interaction or target change. See `online/match.ts:180–210,1025–1043,1272–1287`. |
| 5 · Framing | Partly fixed | The [hold](judge1/n-hold.jpg), numbered pad rings and ordinary [placement](judge1/n-placed.jpg) are a material improvement. The bank banner still obscures the actual prize. |
| 6 · Live raid sheets | Partly fixed | Time, Defend, Collect, shortfalls and remembered outcomes exist. The outcome button was unreadable in both live sheets. Closing the sheet clears it. |
| 7 · Results | Partly fixed | My row is visible and the credits sum to 773. [Wins](judge1/wins.jpg) and [Week points](judge1/week.jpg) are labelled. Solo credit still conflicts with My Base, and [Practice Coin Wars](judge1/u-scores_wars.jpg) still shows bare icon/number pairs. |
| 8 · Bindings | Fixed | [Named columns](judge1/u-settings_inputs_bind.jpg), saved key prompts, matching down/up lookup and sensitivity are present in `ui/combat.ts:152–159,228–246` and `online/match.ts:1597–1625,1684–1691`. 30A tested remapped holds. |
| 9 · Start to spawn | Fixed | [Opening](judge1/open13.jpg) to [joining](judge1/open29.jpg) showed real stages, elapsed seconds, labelled seats and Cancel. [Host](judge1/host.jpg) has a zone, banner caption and 44 px date input. PvP exposes Host directly in `ui/titleControls.ts:30–36`. |
| 10 · Phone draws | Fixed | [Room 113](judge1/legacy.jpg) now leads with verdict and receipt. The outer disclosure rows measured 46–53 px at 390 px wide. [Expanded evidence](judge1/legacyMore.jpg) keeps the raw close and exact roll. The newer release and awards presentation needs another pass. |

## Coverage and limits

I tested hosted build `0bf94f0` in Chromium with SwiftShader, with a 1440 × 900 desktop and a 390 × 844 touch viewport. I used keyboard and pointer input in Practice, touch and movement help in one hosted guest Solo match, and resized that touch session for a [wide room view](judge1/n-desktop.jpg). I checked that live rooms were zero before joining. [Room 119](https://crasho.201-18-198-162.sslip.io/proof/119) settled. Its replay showed 236 matches and zero differences. I also inspected rooms 113 and 117. I did not score frame rate.

I checked the title, wallets, [PvP lobby](judge1/pvp.jpg), host and lookup flows, settings and bindings, guide, [Practice menu](judge1/menu.jpg), base, inventory, upgrades, skins, lock, cycle, item, insurance, trade review, pawn, swap, airdrop, collection, market, standings, share, leave, results and proof screens. The Practice street boundary, vault, staged hit, some item views and the enlarged Practice controls used the local development harness at the same commit. I reviewed code for conditional states I could not trigger, including recovery, a completed swap reveal and wallet-dependent claims. I did not play live PvP, sign a booking, exercise a real wallet or measure on physical devices.
