# Judge 1 (round 16): gameplay and fun

19 December 2026. I judged the live build at https://crasho.vercel.app (HEAD `47cc4cb`) in headless Chromium on SwiftShader, from a fresh profile each time. I didn't judge fps. Screenshots are in [judge1/](judge1/).

**What I played**
- About 22 minutes of Practice at 1280×800, trying to win. That covered the guided start and the scripted Crash, grabs, banking, Speed, Magnet and Carry upgrades, three yoink attempts, the Base & shop, a creature card and Send It, the Pawn Shop (a sale and a Moonswap), Next Cycle, standings, the Scout panel, a hunt for a Cycle ingredient and about 6 minutes after the shield ended.
- One online "Solo vs 7 bots" room, room 84, played to the end of its 5 minutes.
- A 390×844 touch check: Practice start, the virtual stick, tapping the hand to grab, then placing.

I steered with a script that followed the game's own arrow and key prompts, so movement complaints are about the guidance, not my reflexes. Because the machine was shared, the game clock sometimes ran at 0.3–1× real time. **All times below are game time** (10:00 minus the shield clock), not wall time.

## Score: 6 / 10

The guided start and the scripted first Crash now work, and the online room is quick and clear. Round 13's 5 was earned, and so is this +1. But the part of the loop that makes Steal a Brainrot (SaB) addictive, **steal and defend, never happened once for me**:
- 0 of 4 raids banked. Every one was tagged by a bot within 1–2 s.
- No bot raided me in about 6 minutes of open base in Practice.
- Online, a new player's 10-minute shield outlasts the whole 5-minute room.

The Crash fires about every 50 s and keeps everyone on the stairs. I finished last in both modes.

## What's good (keep)

- **The guided first minute.** It shows about 5 widgets: Wen, goal, clock, menu and Skip guide. That's down from about 15 in round 13 ([01-t00-spawn](judge1/01-t00-spawn.jpg), [71-phone-practice](judge1/71-phone-practice.jpg)). The arrow, the "Tap to place · Top floor = 3.0 s to steal" picker ([03-home](judge1/03-home.jpg)) and the free starter Airdrop get you earning in under 25 s.
- **The scripted first Crash is now a real moment.** It fires only after a street grab, as a slow wave with "Climb a green candle! 4 m" and a "↑ CLIMB" sign on the stairs ([13-crash-warning](judge1/13-crash-warning.jpg)). Then the wall of angry bear candles rolls past your candle ([14-on-candle](judge1/14-on-candle.jpg), [15-wave-hits](judge1/15-wave-hits.jpg)) and you get "Safe! +50 pts · 8/8 survived". This is the best 10 seconds in the game.
- **Brand, cast and writing.** The title ([00-title](judge1/00-title.jpg)) and the quips still land: "Graded 10. Worth 0.0000001.", "Someone posted a comma. BUY.", "Sold for 200 Wen. Paper hands." and "Three went in. One came out with a better job."
- **The Next Cycle recipe gives raids a reason.** It asks for Doge Ding-a-Ling and ETH Lab Rat ([34-next-cycle](judge1/34-next-cycle.jpg)). The Scout panel showed Airdrop Andy had both on pads ([38-scout-andy](judge1/38-scout-andy.jpg)), which is exactly the right "I want *that*" pull.
- **The online room is fast.** It went from Guest to playing in about 22 s, and the lobby lists the real steps: VRF seed, rollup delegation and so on. Actions sign in about 1 s ("Signing…" then "Grabbed! Run home."). The room ended on "Settled on Solana by a MagicBlock Magic Action" ([62-online-gameover](judge1/62-online-gameover.jpg)).
- **The touch controls work.** The stick, the hand and the jump button sit in the right places, nothing overflows at 390 px and no button is under 44 px ([74-phone-placed](judge1/74-phone-placed.jpg)). I grabbed and placed in about 25 s.
- There were no page errors in any of the three sessions.

## First 60 seconds (Practice, fresh profile, desktop)

| Game time | What happened | Evidence |
|---|---|---|
| 0:00 | I spawned at the blue garage. An Airdrop gave me Ondo T-Bill Duck (+41/s) as a starter. The guide said "Run to this brainrot · 13 m · WASD to run · E to grab". The HUD is calm. | [01-t00-spawn](judge1/01-t00-spawn.jpg) |
| 0:12 | I grabbed a Common. The quip toast read "One more. I almost remember.", then the guide said "Return to the blue stripe · 15 m". | [02-t12-grabbed](judge1/02-t12-grabbed.jpg) |
| 0:19 | Crossing my gate banked the pile (90 → 785 Wen), and the spot picker appeared. | [03-home](judge1/03-home.jpg) |
| 0:24 | The toast said "BONKcussion · Printing Wen". The camera stayed on my runner, so **I never saw the toy on its pad**. The guide said "You're earning Wen!", then at 0:26 "Raid the next base · Hold E on the pad". | [04-placed](judge1/04-placed.jpg) |
| 0:42 | I reached the rival pad and got "Hold · Yoink". The approach was fiddly because the arrow pointed 2–3 m off-pad and the prompt only appears very close. | [05-yoink-prompt](judge1/05-yoink-prompt.jpg) |
| 1:01 | The yoink went through, and **in the same second** I got "Tagged! Bags returned." from Stable Sid. The lesson still advanced to "Grab one farther down · Watch for lava", with **no arrow or distance** for about 40 s while I was inside the rival base. | [06-yoink-hold](judge1/06-yoink-hold.jpg), [08-grab-far](judge1/08-grab-far.jpg) |
| 1:30 | A second hold failed: "Hold cancelled · caught red-handed". | play log |
| 2:28–2:41 | I grabbed a toy far down the street. The siren went, then "Slow bear wave · 7.3s", I climbed and got "Safe! +50 pts". | [12-far-grab](judge1/12-far-grab.jpg), [13](judge1/13-crash-warning.jpg), [14](judge1/14-on-candle.jpg) |

Some of the 0:26→0:42 and 1:02→2:28 time was my driver struggling with the missing arrow. Even so, a new player learns grab, place and earn in about 25 s, which is good. Then they learn that **stealing fails**, and the Crash doesn't arrive until about 2:30.

## Did live prices matter?

I noticed them, but they didn't change what I did in Practice.

- **In-world boards.** For the first ~3 game minutes the Practice strip read "Market · ONDO Waiting…" on every coin ([19-hud-after-guide](judge1/19-hud-after-guide.jpg)). The boards in the world showed "LTC USD — 0/60" and "PENGU 11/60" ([14-on-candle](judge1/14-on-candle.jpg), [24-wave2](judge1/24-wave2.jpg)).
- **The strip, once live.** It showed moves of ±0.01–0.2% ([37-washed](judge1/37-washed.jpg)). The only effect I saw was Ultra Rare Pepe Pepper printing 12 instead of 8 Wen/s, and that showed only as text in the Pawn Shop list.
- **Send It in Practice never unlocked.** Every creature card said "Warming up · 59–60s to go" for about 20 minutes, while the HUD strip said "Live · 1m" the whole time ([25-toy-card](judge1/25-toy-card.jpg)). See fix 6.
- **Online, Send It was the one market decision I made.** It was available at once. "2× ↓ $669.67" on my ZEC toy took income from 24 to 32 Wen/s ([59-online-base-panel](judge1/59-online-base-panel.jpg)). The NEAR row showed "2× ↓ $2.39 / 5× ↓ $2.40 / 10× ↓ $2.40". That is the same as the current price, so the number can't help the decision.

## Online "Solo vs 7 bots" (room 84): fair and beatable?

**Fair: mostly. Beatable: not for a first-timer.**

- **The guided raid fails twice.** The online guide sent me straight to "Raid 100x Larry · Hold to steal" ([53-online-raid](judge1/53-online-raid.jpg)). I held for about 1.5 s, got "Yoink! Get home before they tag you.", and Larry was standing beside the pad. I was tagged both times within 1–2 s ([54](judge1/54-online-raid-home.jpg), [55-online-tagged](judge1/55-online-tagged.jpg)).
- **The guide then got stuck.** It said "100x Larry · Protected" for about 30 s, with nothing else to do.
- **I couldn't be raided.** My HUD showed "Shield 5:01" when the room ended. `PLAYER_SHIELD_MS = 600_000` (`backend/programs/crasho/src/logic.rs:495`) means a new player can't be raided in their first two rooms, so the defend half never appears.
- **The Crash dominated the room.** It was LIVE for most of the last 90 s.
- **The result.** I finished #8 with 395 pts and 5,005 Wen net worth, against 777–1,434 pts for the bots. The gap is smaller than round 13's 135 vs 912–3,005, but I couldn't see a way to close it.
- **The end screen says where you placed, but not why.** "You · #8 of 8 · Net worth 5,005 Wen · 0 steals · Dodged every Crash" with a podium and a table ([62](judge1/62-online-gameover.jpg)). It has no points breakdown.
  - "Dodged every Crash" scored me nothing. Survival points (35 + 15 per saved rider) only go to runners who are sheltered **inside the wave band** (`game.rs:741-750`, `:772`), and I stayed home.
  - Bots ride the candles every wave, so they bank roughly 35 × 5 crashes, plus 80 per tag (`game.rs:281`). Larry's two tags on me alone were worth 160.
  - So my "safe" play was the losing strategy, and nothing told me that.

## Round 13 fixes

| # | Round 13 fix | Now | Notes |
|---|---|---|---|
| 1 | Camera goes inside walls | **Partly** | Still inside tree foliage at Andy's base ([40-camera-in-tree](judge1/40-camera-in-tree.jpg)), a beam fills the top of the frame at my gate ([27-place-full](judge1/27-place-full.jpg)), and the camera zooms into the cap at home ([19](judge1/19-hud-after-guide.jpg)). |
| 2 | Bots run away unexplained | **Partly** | Practice at about 22 min: I was #8/8 with 1,387 pts against 2,566–4,201, and 5 placed against 8–20. Online: 395 against 777–1,434. The gap is narrower but still unexplained. |
| 3 | Remote lock cancels yoinks | **Partly** | I saw no remote cancel, but Larry was "Locked 1:13" the moment I pinned him ([24-wave2](judge1/24-wave2.jpg)), and bots now always run the thief down (0/4). |
| 4 | First Crash wasted | **Fixed** | Scripted, readable and rewarded. It comes at about 2:30, not in the first minute. |
| 5 | HUD overload | **Fixed** (guided phase) | The full HUD returns after the guide, and that's fine. |
| 6 | Guide points at the nearest Common | **Partly** | "Best nearby income" online, and "Grab · +7/s" in Practice. With all pads full it still says "Run to Green". |
| 7 | Rewards have no juice | **Partly** | There's an "AIRDROP!" moment, but placing is a toast with the camera on the runner, and the Moonswap reveal is a flat card ([33-moonswap-reveal](judge1/33-moonswap-reveal.jpg)). |
| 8 | Standing still through Crash cycles | **Not fixed** | A Crash cycles roughly every 50 s, with "Crash LIVE" on screen for about 36 s of it (`CRASH_EVERY = 48`, `logic.rs:407`). It was 8/8 survived every wave I saw. |
| 9 | Send It 10× is free money | **Can't judge** | It never unlocked in Practice (fix 6). Online, 2× worked, but the room ended before it resolved. |
| 10 | Wen piles up, buy buttons fail silently | **Partly** | The "Magnet · 400 Wen ✓" hint is good. I still sat on 39–64k with nothing to buy below the 46,280 floor. |
| 11 | Better creatures go to the Bench | **Not fixed** | Two PENGU Slush Fund Rares (1,120 sell) and Litecoin Diet Soda sat at 0 Wen/s while BONKcussion (5/s) held a pad ([27-place-full](judge1/27-place-full.jpg), Pawn Shop list). |
| 12 | Shield cliff | **Fixed in Practice** | "Shield ends in 0:05 · Guard your base!" appears. No bot raided me in the next ~6 min, so the defend side went missing instead. |
| — | "0 online" on the title | **Fixed** | It now says "Server ready". |
| — | End card is a spreadsheet | **Partly** | It has a podium and a personal line, but no reason for the result and no tip. |

## Top 10 fixes, ranked by impact on fun

### 1. Make stealing winnable against bots (M)

**Evidence:** I attempted 4 raids and banked 0:
- Practice lesson: "Tagged! Bags returned." ([06](judge1/06-yoink-hold.jpg)).
- Practice: "caught red-handed" (play log).
- Airdrop Andy's ETH Lab Rat, the exact Cycle ingredient I needed: yoinked ([42-yoinked-run](judge1/42-yoinked-run.jpg)), then tagged. Andy's tags went from 0 to 1 and I ended up back in Green empty-handed ([43-after-raid](judge1/43-after-raid.jpg)).
- Online against Larry, twice ([55](judge1/55-online-tagged.jpg)).

The cause is in two places:
- A loaded thief runs at 0.75× speed (`physics.ts:32`).
- Every owner bot runs a lead-pursuit intercept toward the thief's path home (`bots.ts:199-203`). Bots also stand beside their own pads.

**Change:**
- **Defender reaction time:** a bot further than 8 m away starts chasing only after `0.6 s + 0.08 s/m`.
- **Head start:** give the thief a once-per-raid 1.2 s dash on Space. "Juke!" is very on-genre.
- **Learning curve:** the first two raids of a session target a pad whose owner is away (lesson 4 and the online "Raid 100x Larry" goal should pick an owner more than 15 m from home).
- **Tags win sometimes:** cap bot tags so a human banks at least 1 in 3 clean raids early.

### 2. Give a new player something to defend, and someone to tag (S)

**Evidence:**
- Practice: in about 6 minutes after the shield dropped, no bot raided me.
- Online: the player shield is 600 active seconds across matches (`logic.rs:495`), so it outlasts a 5-minute room. I saw "Shield 7:50" with 2:50 left in the room ([55](judge1/55-online-tagged.jpg)).

The defend half of grab → place → earn → steal/defend never appears in a first session.

**Change:**
- In Practice, script one telegraphed bot raid about 60 s after the shield ends: "Short Sally is raiding pad 2! Tag her!", with an arrow. Award the 80-point tag with a big moment.
- In Solo vs bots rooms, cut the shield to 90 s and do the same scripted raid at about 2:00. Keep the long shield for PvP only.

### 3. Thin out the Crash and make it pay (M)

**Evidence:**
- Waves come about every 50 s, and the clock says "Crash LIVE" about 70% of the time (Practice log, from shield 7:31 through 0:00, and online).
- Every wave I saw ended "8/8 survived", so the bots never lose to it.
- Online, survival points go only to runners sheltered in the band (`game.rs:741-750`, `game.rs:772`). Staying home earns 0 while the end card says "Dodged every Crash".

**Change:**
- Raise `CRASH_EVERY` (`logic.rs:407`, 48 s) to about 80 s in solo and Practice, and keep 48 s for Mega or high-volatility periods.
- Put a coin trail on candle decks so climbing is profit, not just waiting.
- Let bots carrying loot get washed sometimes. Their dropped toys become "LIQUIDATED! Grab it" street loot (the code path exists at `hud.ts:77`).
- On the end card, say "+35 per Crash ridden out on a candle".

### 4. The guide should save your bags, not walk you into the wave (S)

**Evidence:** I was carrying 2 toys, including the Doge Ding-a-Ling Cycle ingredient. The guide said "Return to the blue stripe · 74 m" with "Crash 0:18" on the clock. I followed it and got "Washed! Your bags went swimming." ([37-washed](judge1/37-washed.jpg)). `destination()` only switches to "Climb" when the wave is under 7 s away (`guide.ts:25`). Your own run time home is not part of the check.

**Change:** When carrying, compare `dist(home) / speed(p) + 1.5` against the wave's ETA. If home is out of reach, switch early to "You won't make it. Climb, then home". Add a red "home 9.6 s / wave 7.0 s" chip.

### 5. Full pads must promote, and the guide must notice (S)

**Evidence:**
- Rares sat on the Bench at 0 Wen/s while 5 Wen/s Commons held pads (round 13's #11, still open). `free()` only fills empty pads (`state.ts:435`), and arrivals log "· On the Bench" (`tick.ts:203`).
- With 4/4 pads full, the guide kept saying "Run to Green" for Commons ([27-place-full](judge1/27-place-full.jpg)).

**Change:**
- Auto-swap a better arrival with the weakest pad and show "Promoted! +X Wen/s" with an undo button.
- When pads are full and nothing on the Bench beats a pad, the goal becomes "Pads full · Sell or Moonswap 3 Commons" (Pawn Shop) or "Build floor 2 · N to go".

### 6. Make Send It reachable in Practice, and stop the "Live · 1m" label lying (S)

**Evidence:** Every card said "Warming up · 60s to go" (`panels.ts:674`) for about 20 minutes while the strip said "Live · 1m". The label is set when *any* quote exists (`marketHud.ts:97`, `:121`). The oracle wipes the whole history on:
- any poll gap over 1.65 s (`oracle.ts:129`),
- any request over 900 ms (`:141`, `:151`),
- every 30 s on the fallback host (`:125-127`).

On my loaded machine, polls were 0.7–2.1 s apart. A phone on 4G will see some of the same gaps. Send It, the only real-market lever in Practice, never became available.

**Change:**
- Mark a gap instead of wiping, and require 61 samples with no gap over 3 s.
- Don't wipe history on a host switch. The Pyth accounts are the same.
- Show "Live · 1m" only when `q.length >= 61`. Otherwise show "Market warming · 0:42".
- Put a "Send It ready" chip on the HUD when the first coin unlocks.

### 7. Show the payoff: camera to the pad on place, a real reveal on Moonswap and Airdrop (M)

**Evidence:**
- Placing my first toy showed only the runner and a toast, in both [04-placed](judge1/04-placed.jpg) and [74-phone-placed](judge1/74-phone-placed.jpg).
- The Moonswap result is a static card ([33](judge1/33-moonswap-reveal.jpg)).
- The camera clips foliage and beams ([40](judge1/40-camera-in-tree.jpg), [27](judge1/27-place-full.jpg)).

**Change:**
- On place, pan to the pad for 1.0 s: the toy drops in, coins pop, and a "+8 Wen/s" counter rolls on the pad label. Skip it after the first 3 placements.
- Moonswap: three toys fly into the pot, a 1.5 s tier-colour spin, then a slam reveal.
- Fade any foliage or beam that intersects the camera boom.

### 8. Make the market visible in the world, where it changes decisions (M)

**Evidence:**
- The ticker strip shows ±0.01–0.2% moves that I didn't act on ([37](judge1/37-washed.jpg)).
- Mood boosts (Pepper 8 → 12 Wen/s) appeared only in panel text.
- The in-world boards read "USD — 0/60" ([14](judge1/14-on-candle.jpg)).

**Change:**
- Show a green or red aura plus a "1.5×" or "0.7×" badge on pad and street labels when that coin's mood is active.
- Toast "PEPE pumping +0.3% · your Pepper 12/s".
- Make the "Best nearby income" goal favour pumping coins, labelled "Hot ZEC".
- Show liquidation prices with enough decimals to differ from the entry: "$2.4012 → $2.3988", not "$2.40".

### 9. Smooth the lesson raid and the missing arrow (S)

**Evidence:**
- The lesson raid "succeeded" and was undone at once ("Tagged! Bags returned."), yet lesson 4 advanced because `hero.steals` incremented (`tick.ts:65`).
- Inside the rival base the guide showed "Grab one farther down" with no arrow for about 40 s ([08-grab-far](judge1/08-grab-far.jpg)).

**Change:**
- Lesson 4 picks a pad whose owner is away and holds the defender until the thief crosses their own gate.
- Advance the lesson on a banked steal, not on lifting the toy.
- When the player is inside a rival lot, route the arrow through the lot's door first (`waypoint`, `guide.ts`).

### 10. End card and number polish: tell me why I lost (S)

**Evidence:**
- [62-online-gameover](judge1/62-online-gameover.jpg) has no source of points.
- The online base panel says "Own in 3543 s" (`online/home.ts:175`).
- The Moonswap fee reads "73⅓ Wen" (Pawn Shop review button).
- The Practice menus don't pause the game. I lost wave countdowns while browsing Upgrades and Standings (play log: the shield ticked 8:03 → 7:54 while the Heist menu was open).

**Change:**
- End card: a breakdown row ("Crashes ridden 0 · Pickups 2 · Tags 0 · Steals 0") plus one tip from the biggest gap ("Bots earned 175 pts riding out Crashes on candles").
- Format times as "Own in 59:03" and round the fee.
- Pause Practice while a full-screen panel is open, or slow it to 0.25×.

## Comparison with Steal a Brainrot

SaB's loop is short: buy, carry, place, watch the cash, steal, lock and defend, and the thrill is that steals *succeed* sometimes and get you robbed back. CRASHO now nails the first three beats and adds a real hazard (the Crash) and a real market (Send It, moods) that SaB doesn't have. But in my 27 minutes of play, the steal and defend beats never landed, either way. Until a first-timer can bank a raid and tag a thief, it doesn't beat SaB's core loop.

- **Fixes 1–3:** a 7.
- **Plus 4–7:** an 8, because the Crash and market would then make it *more* than SaB.
