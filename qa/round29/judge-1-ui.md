# CRASHO · Round 29 · Judge 1 · UI and game feel

**7.3/10** — The street, chase and podium have a distinctive arcade feel, but a handedness setting removes essential controls, a rival’s reward looks like mine and the game sometimes takes me into the next raid without asking.

## What to keep

- The [desktop title](judge1/dtitle.jpg) and [phone title](judge1/mtitle.jpg) sell the joke before asking for a wallet. The logo, cast and lime Start button win the first glance. The [mode picker](judge1/mchooseMode.jpg) makes the local and devnet choices explicit.
- Rarity reads at running speed. Compare [Common on phone](judge1/netstart.jpg), [Rare](judge1/drun7.jpg) and [Epic on desktop](judge1/drun9.jpg). The broad colours, arches, gaps and nearest yield leave enough space to pick a route. Keep the short camera push on a good [steal approach](judge1/netthief.jpg).
- The [stick lesson](judge1/mstart.jpg), [in-range hand](judge1/netgrab.jpg) and [desktop rescue prompt](judge1/dfirst.jpg) are useful precisely when they appear. The approaching [red wave](judge1/drun1.jpg) is the best moving landmark in the game.
- The [market](judge1/netmarket.jpg) gives prices a gameplay consequence. The [settled result](judge1/netlater.jpg) can still say payout pending, then [show the award](judge1/netpostmatch.jpg) when it arrives. Keep that distinction, the short proof path and the [persistent collection back home](judge1/netmybaseopen.jpg).

## Ten fixes to reach 9/10, ranked by impact

Paths below start at `game/src/` unless specified. S means one component, M means several connected states, L means gameplay or camera work with repeated playtests.

### 1. Restore the entire left-hand action cluster · S

Switch [Settings → Controls → Left hand](judge1/mhostedSettings.jpg) at 390 × 844. Compare [right](judge1/netright.jpg) and [left](judge1/netleft.jpg) one second apart in room 115. The stick moves across, but Grab starts at x = −151 with width 97. Jump and Lock start at −158 and −86. Only 10 px of Auto remain. [Practice loses the same controls](judge1/mhostedLeft.jpg). Big buttons made Grab start at −175 in the local check. The negative horizontal scale pivots around the left edge in `ui/round26.css:301–341,512–515,997–1016`.

Position the group inside the left safe inset and mirror the individual button offsets within its width. Keep the glyphs upright. Test both hands and sizes in both modes by checking the full rendered rectangles, hit-testing their centres and holding Steal or jumping while dragging the stick. A visible DOM element alone passes this broken layout.

### 2. Tell me who won the bag before celebrating · M

At 3:18 I was tagged on the way home. [“Tagged”, “Airdrop claimed” and a central AIRDROP! card](judge1/nethomeNow.jpg) covered my runner. I was seat 0 in the [room record](https://crasho.201-18-198-162.sslip.io/proof/115). [Drop 21 went to seat 2](judge1/d115.jpg). The game celebrates a pickup by any seat, strips the winner’s name and reduces both tag outcomes to the same word. [“Catch Copy”](judge1/netdefend.jpg) illustrates the two-word cutoff. See `online/match.ts:234–240,1047–1059,1117–1134` and `ui/lane.ts:45–81`.

Carry actor, victim, item and outcome through the feed and sound call. Reserve the central reward animation for the recipient. Put “Seat 2 took the drop” in the side feed. Give “Tagged · bag lost” or “Tag · bag recovered” priority over world events. Identify a fleeing thief with the same seat marker shown over their head. Test simultaneous tag and drop with the player on each side.

### 3. Make the Crash countdown tell me when I can leave · M

[Help says “Stay until clear”](judge1/mznextHelp.jpg). On the refuge I already saw [Clear 34](judge1/netcrashing.jpg), then [Clear 4 with the wave still inbound](judge1/netwave6.jpg). The avatar’s height alone can set Clear. Tapping the prominent Crash clock opens [Room proof](judge1/netclockProof.jpg). See `online/ui.ts:301–317,353–371` and `ui/combat.ts:22`.

Use “Next 18s” before warning, “Impact 6s” while exposed and “Stay 4s” on high ground until the local tail passes. Show “Clear” once it is safe to descend. Highlight the accessible stair face of the chosen refuge until arrival. Let the clock explain or point to that refuge. Keep Proof in the labelled menu. Verify one early climb, a last-second climb and a descent in both modes.

### 4. Stop assisted travel at the action I chose · M

[At 2:26](judge1/nettrybank.jpg) I had Auto lit, pad 4 selected and Place available. [At 2:24](judge1/netpay2.jpg) the heist had banked, Auto was still lit and I was heading away toward “Steal · 33 m”. Movement samples the current suggested goal every frame. A place command can change the goal before the distance stop fires. “Return home” pins a destination while “Go to shop” also starts movement. See `online/match.ts:402–429,956–973,1487–1500` and `online/ui.ts:199–214,222–229,256–260`.

Bind a guided leg to the selected destination and intent. End it on arrival, interaction, lost target or manual input. Stop on a new objective and offer the next leg explicitly. Give both route buttons the same behaviour. Distinguish Practice’s continuous Auto play from online movement help with a short label on first use. Keep manual confirmation for every room action.

### 5. Frame the toy and its destination through the payoff · L

The [front view](judge1/netthief.jpg) makes a target memorable. Another [live hold](judge1/nethold.jpg) centred the side of a safe and lost the runner. [On placement](judge1/netplaced.jpg) the producer was cropped by the right edge behind Jump, while the centre showed empty floor. The [numbered picker](judge1/nettrybank.jpg) has no matching pad numbers in the world. See `render/view.ts:519–536,652–668`, `online/arena.ts:435–474,536–556,593–609`, `render/payoff.ts:97–112` and `ui/floors.ts:4–32`.

While carrying, mark available pads with matching numbers and pulse the selected ring. Project the full toy and pad bounds against the viewport minus the stick, picker and action buttons. If the reveal would be obscured, orbit slightly or pull back, then fall back to a steady view with a visible pad marker and earned rate. Check the entire hold-to-bank sequence from both doorway edges, with occupied pads and reduced motion.

### 6. Keep live raids visible inside the base and shop · M

The [Pawn Shop](judge1/netpawn.jpg) hides the entire live HUD. During the shop and collection checks my producer was stolen. I saw [Stolen −7/s](judge1/netnormal.jpg) on return, then [an empty Inventory](judge1/netstolen.jpg) with a balance and no explanation. A feed line expires in 2.5 seconds even when hidden. [Protect 56 and Need 56](judge1/netitem.jpg) also leave me hunting for Collect. See `ui/round26.css:524–526`, `ui/lane.ts:76–81`, `online/home.ts:216–272,291–350` and `ui/shared.ts:69–106`.

Keep a compact live time and raid strip in the sheet header. During a recoverable theft offer “Defend pad 1” using the real pad and close directly to the chase. Retain the outcome until seen. Give an empty inventory a reason and one route back to the street. Show the specific blocker next to disabled actions and offer Collect when the available pile covers the shortfall.

### 7. Let me reconcile my finish, points and prize · M

I finished [seventh overall, first of one human, 584 points, +5 Devnet WEN](judge1/netpostmatch.jpg). [Opening Details](judge1/netpostdetails.jpg) cuts through sixth place. My row starts at y = 608 below a list ending at y = 579. [Scrolling reveals](judge1/netpostscroll.jpg) I beat eighth by two points. The [five scoring rules](judge1/netrules.jpg) omit the [100-point collection credit](judge1/netpay2.jpg). On the title boards, [eight identical 1s](judge1/mleaders.jpg) are wins, while [609 and 5](judge1/mweek.jpg) are week points. The units disappear behind the same row design.

Open standings centred on You and adjacent rivals, with Season in a separate tab. Show the actual qualification reason and eligible human place beside the prize. Expand the score into credited categories, preserving any unattributed remainder. Label the boards “Wins” and “Week points” and print symbols and Game Wen on Coin Wars. See `ui/proof.css:131–150`, `ui/shared.ts:159–164`, `ui/points.ts:4–42`, `online/ui.ts:431–512,552–606`, `opening.ts:254–279`, `online/home.ts:33–63` and [award rules](../../BUSINESS.md#awards-and-the-game-economy).

### 8. Honour the control settings in online rooms · M

The [Controls sheet](judge1/netbind.jpg) mixes glyphs, keyboard keys and unlabeled numbers such as T and 10. The online movement and release handlers read literal WASD, E, F and other codes. Horizontal camera drag uses a fixed 0.006 multiplier despite the sensitivity slider. The online HUD also prints literal WASD and E. Compare `ui/panels.ts:310–419`, `main.ts:302–310,394–429`, `online/match.ts:956–961,1431–1468,1522–1530` and `ui/combat.ts:152,228`.

Use one action map for input, release and HUD prompts. Label action, keyboard and controller columns. Apply the saved sensitivity to room drag and hide or mark unsupported axes by mode. Remap Interact and verify that the new key starts and releases a steal, the old key does nothing and both the help card and hand show the new binding.

### 9. Show what is happening between Start and spawn · M

From [guest selection](judge1/mlobby.jpg) to the first HUD took about 27 seconds in this one Solo run. At [roughly 9 seconds](judge1/netload4.jpg) and [20 seconds](judge1/netload10.jpg) the same full-width striped bar read “Finding runners” with one person and seven bots already shown. The client knows queue position and room-opening state, then reduces the latter to “Solana devnet”. [Host a heist](judge1/mhost.jpg) sits behind the trophy and offers two pictures and a tiny date field with no visible time zone. See `online/index.ts:186–215,458–479`, `ui/titleControls.ts:63–75` and `online/booking.ts:48–83`.

Show the actual stage, queue position when known, elapsed time and Cancel. Once matched, replace the search heading with “Opening room” and label the roster. Use an indeterminate spinner until a real completion event. Put Host beside PvP too, explain what the chosen artwork affects, and give local start time a visible zone and 44 px input. Retain the devnet and refund disclosures.

### 10. Give draw verification a readable phone view · S

[Room 113](judge1/mr113.jpg) leads with a good verdict, then four equally bold paragraphs including “v 526 bp” and “close 5974165886 @ 1797711823”. The [receipt and disclosure controls](judge1/mproof.jpg) fall below that block. The outer Details, Built on MagicBlock and Draws targets measured about 22 px tall. The [in-game proof sheet](judge1/netfinalproof.jpg) has a much better rhythm. See `replay/index.ts:44–100`, `replay/replay.css:45–61` and `ui/proof.css:1–45`.

Put the verdict, exceptions and receipt first. Use one row per siren with elapsed time, signed SOL move, wave class and speed. Expand to exact roll, basis points, raw close and timestamp. Format prices only with known feed decimals and keep missing history explicit. Give the outer controls full-width 44 px rows and descriptive labels such as “VRF receipts”. Preserve the raw evidence and jump links.

## Round 27 retest

I compared the [previous ten findings](../round27/judge-1-ui.md) with this run and the [28a](../round28a/REPORT.md) and [28b](../round28b/REPORT.md) changes. Seven are fixed and three partly fixed.

| # | Verdict | Evidence in this build |
|---|---|---|
| 1 · Success and loss feed | Fixed | [Collected +203](judge1/netcash.jpg), [Drop 10s](judge1/netthief.jpg) and [Stolen −7/s](judge1/netnormal.jpg) all rendered correctly. Rival attribution is a separate failure above. |
| 2 · Teach the hand | Fixed | Move to toy, Grab, Hold to steal, Place and Guide me appear at the relevant steps. [Help now pictures the route](judge1/mznextHelp.jpg). |
| 3 · Crash instruction | Partly fixed | The frozen lesson 6 is gone. [Safe and the action agree](judge1/netwave6.jpg), match time is separate and [late listings stop](judge1/netgift.jpg). Clear still appears before passage. |
| 4 · Costly taps and locks | Partly fixed | [Practice sale](judge1/dsale.jpg), [room sale](judge1/fixture-room-sale.jpg), [Send It review](judge1/fixture-room-send.jpg), stale-choice checks and [Go to shop](judge1/netpawn.jpg) are in place. Several [upgrade](judge1/netbase.jpg) and protection locks still lack an actionable reason. |
| 5 · Proof and results | Fixed | [Menu Proof](judge1/netexit.jpg), [named receipts](judge1/netfinalproof.jpg) and the in-card button clear the standings. All 33 oracle logos loaded on replay 109. |
| 6 · Replay exceptions | Fixed | [109](https://crasho.vercel.app/replay/109) now returned 216 matches and zero differences. [Legacy limits](judge1/mr91.jpg) are explicit. The [local mismatch fixture](judge1/fixture-replay.jpg) surfaced the exception and jump target first. See `ui/draws.ts:7–82`. |
| 7 · Accidental exit | Fixed | [Labelled grid](judge1/netexit.jpg), separate [Leave confirmation](judge1/netleave.jpg), time and Resume default. Dismissal paths returned to play in the local checks. |
| 8 · Market | Fixed | Symbol and quote, 60-second interval, pad income, change and [closed state](judge1/netmarket.jpg) are legible. Objective and market touch targets reached 44 px. |
| 9 · Sightlines | Partly fixed | [Common is clear at spawn](judge1/netstart.jpg) and doorway framing improved. The live hold and placement in fix 5 still lose their subjects. |
| 10 · Mode selector | Fixed | Previous wrapped to Practice, centre showed all modes, [fresh base said Start Solo](judge1/mbase.jpg) and the lobby echoed Solo or PvP. |

## Coverage and limits

20 December 2026 · `79909cb`. I played [the hosted build](https://crasho.vercel.app) before reading previous judging. Chromium with SwiftShader at 1440 × 900 desktop and 390 × 844 emulated touch. I ignored frame rate. I used keyboard, stick, taps and Auto in Practice, then played one guest Solo room, [115](https://crasho.vercel.app/replay/115), on phone after health showed zero live rooms and zero queued. I followed settlement, proof and the return to My Base. No connected-wallet signing, booking purchase or human PvP match.

I also checked hosted draw verification for [91](https://crasho.vercel.app/replay/91), [109](https://crasho.vercel.app/replay/109), [110](https://crasho.vercel.app/replay/110), [113](https://crasho.vercel.app/replay/113) and 115. The first three showed 216 matches each and the last two 236 each, all with zero differences. These counts cover the displayed draw checks only.

Scratch copies of the project harnesses covered 76 screen states at each size plus 48 follow-up captures per size, including modal, wallet, quota, recovery, review, proof and replay edge cases. The word-count pass used a longer wait for a transient cue. Exceptional states were exercised locally. Files prefixed `fixture-` show local test data. The Practice sale review used a local runner positioned at the shop. Other linked screenshots are from the hosted game.
