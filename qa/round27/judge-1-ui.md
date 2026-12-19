# Round 27 · Judge 1 · UI and game feel

**6.8/10** — I could follow the street at speed, but I had to read the code to learn what the clock, the back arrow and several one-tap actions would actually do.

## What to keep

- The [phone title](judge1/mtitle.jpg) gives the mascot, street and Start button room to breathe. The [guest lobby](judge1/mlobby.jpg) keeps the same palette, chunky type and unmistakable primary action.
- The [desktop HUD](judge1/dnow.jpg) and [phone HUD](judge1/mplay.jpg) leave the runner and road clear. Keep the big contextual hand, the stick, the restrained feed and the pink [hold close-up](judge1/mauto4.jpg). The switch from a greyed hand to lime is a good cue for entering range. [Juking back to base](judge1/netjuke.jpg) and seeing the picker light up made the escape feel earned.
- [Common](judge1/fixture-p-street.jpg), [Rare](judge1/fixture-p-gate.jpg) and the [open lane](judge1/fixture-d-lane.jpg) now read as places. The arch, floor colour and empty approach work together. Keep the nearest rate instead of carpeting the street with labels.
- The [base upgrade cards](judge1/fixture-p-home.jpg), [collection silhouettes](judge1/fixture-p-book.jpg) and [points table](judge1/fixture-p-rules.jpg) are the standard to carry through the rest of the menus. I found no clipped copy in the default sheets at either requested size. Expanded results have an overlap described below. Long lists scroll within their sheets.

## Ten fixes, ranked by player impact

File references below are relative to `game/src/` unless otherwise marked. Effort estimates are S for a local component change, M for a flow spanning several states and L for camera or gameplay work needing repeated playtests.

### 1. Stop turning successful actions into errors · M

In Solo #112, one Collect tap moved my bank [from 0](judge1/netnow.jpg) [to 476 with “Retry”](judge1/netcollect0.jpg). I also saw [“Airdrop in” without a time](judge1/netgot.jpg). When I lost my producer, [income fell to zero and the feed said “Loot”](judge1/netlive.jpg). The successful message “Pile collected · Check your bank” hits the `check your` error rule. “YOU GOT RUGGED!” hits the loot rule. The two-word cutter drops the seconds token. See `game/src/online/match.ts:745–747,1011–1023,1084,1191–1195,1297` and `game/src/ui/lane.ts:25–64`.

Pass event type and values to the feed. Render “Collected +{amount}” only on confirmed credit, “Drop {seconds}s” from the listing deadline and “Stolen −{rate}/s” on loss. Keep the two-line fade. Reserve Retry for a recoverable failure. Test the **rendered meaning** of those three events alongside the word count.

### 2. Teach the hand at the moment it changes · M

[Spawn](judge1/mplay.jpg) says Grab twice, with a disabled hand. [Approaching a rival](judge1/mauto3.jpg) says Steal and Grab, then the active hand says [Yoink](judge1/mauto4.jpg). In [the live hold](judge1/nethold.jpg) I had **Grab**, **Keep holding** and **Yoink** at once. The game has the instruction “Hold to steal” but compresses it to Steal. My [stalled objective](judge1/dout.jpg) got a gold border. [Tapping it](judge1/dassist2.jpg) silently changes from opening [Help](judge1/mwalk.jpg) to assisted movement. Help ends with [Climb candles](judge1/help3.jpg) under a character portrait with no candle in sight. See `game/src/game/guide.ts:121–137,151–163`, `ui/combat.ts:84–105`, `main.ts:237–251` and `ui/panels.ts:268–285`.

Give each step one verb and one pictured target. Show “Move to toy” with stick or WASD for the first leg, “Grab” in range, “Hold to steal” with the filling ring on the action itself, then “Home” and “Place”. Show the bound key on desktop. When help becomes available, explicitly offer “Guide me”. Use the four help cards to show the real stick, pad, blue stripe and refuge ramp.

### 3. Give Crash one clock and one escape instruction · M

The Practice wave timer read **6** at [spawn](judge1/mplay.jpg), [delivery](judge1/mauto2.jpg) and [a new 69 m objective](judge1/mauto6.jpg). Practice continually sets launch to tick + 301, then rounds up. When the alarm finally came, I saw [Climb · 9 m opposite a lime Home button](judge1/dcrash.jpg). In the [phone fixture](judge1/fixture-p-crash.jpg) it was Climb versus Ride. The button can actually follow the refuge waypoint. See `game/src/game/tick.ts:72–88`, `ui/hud.ts:199–211,229`, `main.ts:509–517` and `online/ui.ts:219–230,254–275`.

Hide the lesson countdown until there is a scheduled wave. Label the live phases “Next”, “Impact” and “Clear” using the actual schedule, local wave arrival and safe state. Derive the thumb action and arrow from the same destination. Highlight the chosen ramp, switch both to Safe on arrival and reserve Ride for a genuine ride opportunity. Keep a separate small match mm:ss beside rank online. The match clock currently hides behind [Menu](judge1/netmenu.jpg) and can substitute for the wave timer. The [Airdrop sheet](judge1/netgift.jpg) even counted down to a drop beyond this five-minute match. Suppress it when the next listing falls after the end time (`game/src/online/home.ts:109–121`).

### 4. Make costly taps previewable and locks explainable · M

[My live base](judge1/netbase.jpg) promoted Pawn Shop in lime. Inside, [my only tile was locked](judge1/netpawn.jpg), with no directions. The [item sheet](judge1/netitem.jpg) uses the same lock for several different restrictions. When eligible, tapping a sale tile or multiplier dispatches the action directly. Practice has a [confirmation](judge1/fixture-p-send.jpg), though two diagonal arrows leave me guessing which price liquidates the toy. See `game/src/online/home.ts:162–207,225–275,283–288`, `online/ui.ts:207–212`, `online/match.ts:1197–1202,1247–1259` and `ui/panels.ts:508–525`.

Reuse a shared review sheet in both modes. Show the exact copy, lost income and proceeds on sale, or entry, liquidation threshold and what is at risk for Send It. Revalidate on confirm. For blocked actions use the actual failed condition, with a route to the shop, shortfall or cooldown as appropriate. Keep the unavailable transaction disabled.

### 5. Give proof a labelled home where it cannot cover scores · M

[Room 112](judge1/netproof.jpg) starts well with TEE and named account links, then turns into identical layers, ticks and arrows. [Replay 110](judge1/mproof.jpg) is even harder to scan. [Oracle 33](judge1/moracle.jpg) is a line of arrows. All 33 images had zero natural width on both hosted replays. Their relative URLs resolve under `/replay/art/logos/`. Group names only survive in three-word hover titles. See `game/src/online/sheet.ts:18–31,47–75`, `online/proof.ts:38–57` and `ui/round26.css:911–913`.

On the [provisional podium](judge1/netresult.jpg), the proof shield floats alone below the card. Open Details and it covers fourth place’s score, both [while pending](judge1/netdetails.jpg) and [after settlement](judge1/netfinalstate.jpg). Its fixed 44 × 44 box starts at (326, 544) on the phone. I finished eighth with 609 points. The [final card](judge1/netfinalclosed.jpg) correctly added 5 WEN once [the room receipt](https://crasho.201-18-198-162.sslip.io/proof/112) marked my prize paid. Keep the clear podium and the distinction between rank and payment. See `game/src/online/ui.ts:342–347,399–403,445–471` and `game/src/ui/round26.css:903–913`.

Move Proof into the results card beside Verify, outside the scrolling standings. Keep settlement status visible beside the prize even when Details is closed. Give Proof a named menu entry during play. Use visible labels for the actual receipt groups, counts and expandable rows with network, action and abbreviated identifier. Link each row with a descriptive accessible name and at least 44 px of height. Load root-relative logos and always render the symbol. Distinguish “open receipt” from a check the client actually performed.

### 6. Put the exception first in replay · M

[Room 109](https://crasho.vercel.app/replay/109) showed [“215 matches · 1 differences”](judge1/dreplay3.jpg). The only [mismatch](judge1/ddiff.jpg) was deep in Draws, Refresh 3 · Insider, expected #59 at −35, −1459 and recorded #59 at −35, −626. [Room 110](https://crasho.vercel.app/replay/110) returned 216 matches. This identifies what the client displayed, without assigning a cause. Both initially said only “Loading…” because `game/src/replay/index.ts:15–17,26–49,83–88` discards progress and collapses the rows.

Restore real reading/checking progress. Show any differences or missing records immediately, with labelled Expected and Recorded values and a jump to the draw. Use singular/plural correctly. Keep a compact refresh-by-refresh list with sirens and callbacks from the archive, with matching rows collapsed. Use “Draw verification” for the link if there is no playable match timeline.

### 7. Remove the accidental exit from the touch menu · S

Compare the [Practice grid](judge1/fixture-p-menu.jpg) with the [live grid](judge1/netmenu.jpg). All eight navigation buttons in the live menu rely on icons alone. The lower-right back arrow immediately navigates away from the match. Close and Resume already mean go back to play. See `game/src/online/ui.ts:110–127,180`.

Reuse the labelled Practice buttons. Put “Leave match” with a door icon outside the navigation grid, ask “Leave this match?” and default to Resume. Keep the live time visible. Test that Back, Escape and X all dismiss the current panel without leaving.

### 8. Show which market is moving and why it matters · M

[Desktop during image load](judge1/dmarket.jpg) has prices under white circles. Even [after loading](judge1/netmarket.jpg), players must recognise 33 logos. The symbol is only a title, the image alt is empty and the quote button measured 99 × 29 CSS px on my phone run. The objective was 109 × 36. See `game/src/ui/marketHud.ts:42–62`, `ui/format.ts:25–29`, `ui/combat.ts:152–163` and `ui/round26.css:167–174,205–213`.

Print the symbol beside every quote, put carried and producing coins first, label the change interval and distinguish closed, warming and missing data. On owned rows show the actual affected pad income and change. Expand both HUD hit boxes to 44 px vertically without overlapping adjacent taps. Keep the compact visual pill.

### 9. Protect the portrait sightline through gates and banking · L

At [online spawn](judge1/netstart.jpg), price sits across COMMON. In [Practice](judge1/mforward.jpg) the runner filled much of the phone near geometry. My [banking celebration](judge1/mauto6.jpg) framed an upright and an empty slice of pad. The deliberate toy close-up while holding is useful. The delivery reveal needs the same care. See `game/src/render/view.ts:275–282,300–329,349–362` and `render/payoff.ts:92–102`.

Project the sign and reward target against actual HUD bounds. At tight angles move the camera up or sideways, fade the obstructing frame and cancel the push-in if the destination pad is hidden. Hold the reveal only while the placed toy is visible. Test short sequences through both sides of a doorway and on a loaded base, including reduced motion.

### 10. Make the title selector behave like its arrows · S

The [two chevrons](judge1/mtitle.jpg) are one button that always increments. A fresh [My Base](judge1/mbase.jpg) shows a mascot and START that always selects bots, regardless of the chosen mode. The [wallet lobby](judge1/mlobby.jpg) omits the mode, so there is no second check. See `game/src/opening.ts:42–53,129–132,248–252` and `online/index.ts:99–115`.

Give each arrow its own labelled target and wrap in the indicated direction. Let the centre open the three choices, marking Practice as local and the others as devnet. Use “Start Solo” on the empty base and echo the selected mode on the guest card.

## What changed since earlier judging

- [Round 20 UI](../round20/judge-3-ui.md) and [Round 21](../round21/REPORT.md) flagged quota recovery, the stalled raid and lost camera. The quota flow now offers Practice. The old Settings focus leak did not recur in 18 Tab presses on the hosted title. My [guest entry](judge1/mfind.jpg) worked, the assisted leg reached the toy and I banked a heist. The cue for assistance and doorway camera still need work. I did not reproduce an exhausted live quota.
- [Round 22](../round22/REPORT.md) cleaned up the alarm and reduced-motion defaults. The [single capsule](judge1/netbank.jpg) is clearer, though the transient centre banner repeats Crash. The phone quote and objective have slipped below the earlier 44 px target. [Rounds 23](../round23/REPORT.md) and [24](../round24/REPORT.md) added evidence worth exploring. The shared sheet now hides its meaning on touch.
- [Round 25](../round25/REPORT.md) improved scoring, framing and action explanations. The [banked heist](judge1/netfinalraid.jpg), [standings](judge1/netscore.jpg) and [rules](judge1/netrules.jpg) give meaningful feedback. The reasons for locked actions have largely disappeared. [Round 26](../round26/REPORT.md) solved the wall of text and dense street. Its word-count test misses contradictory prompts, lost numbers and “Retry” on success.

## Scope and evidence

19 December 2026. I played [the hosted game](https://crasho.vercel.app) before reviewing the older reports. Chromium with SwiftShader, 1440 × 900 desktop and 390 × 844 touch emulation, ignoring frame rate. I used keyboard, stick, taps and Auto in Practice, then movement assist and manual actions in one guest Solo room, #112, after the health check returned zero live and zero queued. I checked the [pad picker](judge1/netplace.jpg), item, shop, prices, scores, proof, multiple Crashes and results. No PvP match or connected wallet.

I also inspected 72 rendered states at both sizes using a scratch copy of the project's capture harness. It covered title, lobby and failure cases, each Practice and online sheet in the matrix, street, Crash, proof, provisional results and replay. Screenshots prefixed `fixture-` are offline examples. The rest are hosted captures. This was a visual pass. I bypassed a timing-sensitive banner assertion for capture and saw two title callbacks fire after the fixture switched screens. I did not count those harness errors against live play. Source paths refer to `game/src/` at `712d5f8`. Worktree HEAD `7a945b9` adds the briefs and has the same game code.
