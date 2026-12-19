# Judge 1 (round 21): gameplay and fun

19 December 2026. I judged the hosted build at https://crasho.vercel.app (commit `5a3c7af`, "round 21: heist loop a judge feels") in headless Chromium on SwiftShader, starting each session from a fresh profile. Screenshots are in [judge1/](judge1/).

**What I played**
- **Practice at 1280×800, about 15 minutes of game time.** It covered:
  - the guided start and the first steal
  - the "nearest best" raid targets and 6 banked steals (3 of them from 100x Larry)
  - Juke, two Crashes ridden or sat out, and a Crash-time raid on an "unguarded" base
  - Send It 5× on a Mythic, which was liquidated
  - the Pawn Shop and an animated Moonswap
  - the Next Cycle card
  - Standings, including a row click that pinned a target
  - both street Airdrops, one of which I won
  - the 11:00 bot raid with its 5 s warning, tagged; and a later bot raid that got away
- **One online "Solo vs 7 bots" room (#95), played to the end.** It went live 37 s after "Play as guest". `/health` showed `live:0` beforehand and `/quota` showed `available:true`.
- **A 390×844 touch check**, fresh profile: title, Practice, stick, then hand taps for grab and place.

**Harness caveats.**
- The page ran at about 10 fps.
- I steered with a small in-page helper. It reads the game's own guide arrow (`#guide i` / `#net-tip i`) and presses W/A/S/D, so routes are "what the guide tells a new player".
- The holds were 3–3.5 s of E.
- Game time below is 10:00 minus the Shield clock.

## Score: 7.0 / 10

**Why it went up from 6.5.** Every half of the Steal a Brainrot loop now shows up for a new player in Practice:
- the first steal banks
- a bot raid arrives with a 5 s warning and can be tagged
- a beam Airdrop is raced by bots
- the Crash offers a ride or a raid window

**Why it isn't 9.** The economy breaks at **3:34**:
- The guide sends a new player to 100x Larry's base 36 m away. Larry is the bot that fetches the farthest (Mythic) street stock, and his base is left open. One steal takes you from 32 to **4,525 Wen/s** (×140). After that, every street item, Airdrop and normal raid is noise.
- Online, the Solo mode **stops letting you steal from bots after 3 banked steals per UTC day**. I hit that in the fourth minute of my first room, and I still finished **#8 of 8**.

## What is fun (keep)

- **The heist banner moment.** "HEIST BANKED!" fires with a coin burst, per-source point toasts ("+450 · heist +25 · steal banked +40 · bounty") and "Promoted! +4,493 Wen/s · Undo" all at once ([10-larry-result](judge1/10-larry-result.jpg)). It's the best single moment in the game.
- **First steal banks first time.** Sid's lesson pad: hold, lift, Juke at 9 m, banked. Income went 16 → 23 Wen/s in about 30 s of game time ([05](judge1/05-sid-pad.jpg) → [06](judge1/06-lifted.jpg) → [07](judge1/07-steal1.jpg)).
- **The raid warning and tag.**
  - "Forever Bag Benny is coming for pad 1! 5s" counts down ([33-raid-warning](judge1/33-raid-warning.jpg)).
  - Then "is raiding pad 1! Tag now!", then "TAGGED! BAG SAVED" with "+80 · tag" ([34-defend](judge1/34-defend.jpg)).
  - It reads instantly and feels good.
  - A later, unscripted raid ("Diamond Dan got away! Get revenge.") showed that the base stays at risk afterwards.
- **The Airdrop beam race.**
  - "Airdrop in 10s · Race to the beam!" with a light column on the street ([29](judge1/29-airdrop-beam.jpg), [30](judge1/30-airdrop-race.jpg)).
  - I won by about 1 s, and Stable Sid and Forever Bag Benny arrived right behind me ([31-airdrop-grabbed](judge1/31-airdrop-grabbed.jpg)).
  - It's the right SaB-style scramble (see fix 3 for the prize).
- **The Crash as a choice.**
  - "Ride the Crash · +35 pts · candle" at T−10, then "Diamond Dan's base unguarded" while it's live.
  - I took the window and banked a steal in the middle of the Crash ([22-crash-steal](judge1/22-crash-steal.jpg)). That's a real decision the Crash didn't offer in round 20.
- **Send It is still the best market moment.**
  - 5× on Sui Sui Sushi showed "LIQUIDATED at or below USD 0.60047087 (−0.2%). Anyone can catch it." ([17](judge1/17-sendit-confirm.jpg)).
  - About 4 game-minutes later it fired "5× SUI −0.225% · LIQUIDATED!", and the guide said "LIQUIDATED! Grab it". My Mythic was loose on the street.
- **Standings rows set the arrow.** Clicking Diamond Dan made the guide read "Diamond Dan · 38 m" ([20](judge1/20-standings-pin.jpg)).
- **Moonswap has a payoff.** A tier-colour ring spins, then the reveal: "LINK Choo Choo · Rare" ([25](judge1/25-moonswap-anim.jpg), [27](judge1/27-moonswap-result.jpg)).
- **Practice pauses under panels.** The clock held at 4:14 while I read the Send It card ([14](judge1/14-sendit.jpg) → [15](judge1/15-sendit-card.jpg)).
- **Online onboarding is fast.**
  - Guest → room #95 live in 37 s. Grab at 0:21, placed at 0:26, first steal banked at 1:12.
  - The end card is clear ("GAME OVER · ROOM 95 · You · #8 of 8", podium, "Verify room 95") ([46-solo-results](judge1/46-solo-results.jpg)).
- **Touch works.**
  - No horizontal overflow (scrollWidth 390). The stick is 116 px, the hand 84 px and Jump 65 px.
  - Stick-to-run, then tap-to-grab ("The peg's holding. The pants aren't."), then tap-to-place all worked ([51](judge1/51-phone-practice.jpg), [53](judge1/53-phone-grab.jpg), [54](judge1/54-phone-place.jpg)).

## First 60 seconds (Practice, fresh profile, 1280×800)

| Game time | Shield | What happened | Evidence |
|---|---|---|---|
| 0:00 | 9:59 | Spawn on the blue stripe: 8 Wen, +9/s. "Run to this brainrot · WASD to run · E to grab · 15 m". The near lamp post is dithered, so the occluder fade works. | [01-t00](judge1/01-t00.jpg) |
| 0:12 | 9:48 | "Grab it!" | — |
| 0:14 | 9:46 | Grabbed. "Please fasten your cheeks.", "+5 · grab", then "Return to the blue stripe · 19 m". | [02-grab](judge1/02-grab.jpg) |
| 0:41 | 9:19 | Home. Spot picker: "Tap to place · Top floor = 3.0 s to steal". The camera faces the runner. | [03-home-place](judge1/03-home-place.jpg) |
| 0:47 | 9:13 | Placed. "+20 · delivery +100 · collection", "You're earning Wen!", +16/s. A **"+0 Wen/s"** toast flashes first and then counts up. The placed creature still isn't on screen. | [04-placed](judge1/04-placed.jpg) |
| 0:52 | 9:08 | "Raid Stable Sid · Hold E on the pad · 17 m". | — |
| 1:21 | 8:39 | At Sid's pad: "Hold · Yoink". The faded runner covers the target toy. | [05-sid-pad](judge1/05-sid-pad.jpg) |
| 1:30–1:38 | 8:30–8:22 | Lifted ("Get home · −25% speed"), then Juke at 9 m. | [06-lifted](judge1/06-lifted.jpg) |
| ≈1:50 | — | Banked: income 16 → 23 Wen/s. | [07-steal1](judge1/07-steal1.jpg) |
| 2:20–2:33 | 7:40–7:27 | Crash LIVE while carrying a second grab. "Climb a green candle! Home 6.8 s / wave 6.7 s", then Safe, then **CRASH SURVIVED** "+50 · rode the Crash". | — |
| 2:38 | 7:22 | Placed. The guide now says **"Raid 100x Larry · +4,500 Wen/s · Home ~7 s · 36 m"**. | [08-target-larry](judge1/08-target-larry.jpg) |
| 3:34 | 6:26 | Larry's Sui Sui Sushi (Mythic) banked with no chase: **HEIST BANKED!**, "+45000 Wen", 32 → **4,525 Wen/s**, #7 → **#1/8**. | [09](judge1/09-larry-pad.jpg), [10](judge1/10-larry-result.jpg) |

**Verdict.** The first minute is now very good. It goes grab → place → earning → "Raid Sid" by 0:52, and the first steal banks before 2:00, which is faster and more active than SaB's conveyor start. The problem comes right after: minute 3 hands you the end-game.

## Online "Solo vs 7 bots" (room 95), timeline

| Room time | Event |
|---|---|
| 0:00 | Queue → "Room #95 on Solana · Waiting for rollup delegation" → live in 37 s ([41](judge1/41-solo-start.jpg)) |
| 0:21 / 0:26 | Grab, then "Placed · Floor 1 · Spot 2" |
| 0:44 | First steal: "Tagged! Bag returned." |
| 1:12 | "HEIST BANKED!", but the toast says **"Yoink banked! +0 Wen bonus"** |
| 1:57–2:06 | "Raid! Airdrop Andy · Pad 2 · Tag to defend!", then "YOU GOT RUGGED! Airdrop Andy got away." (I was out on a raid) |
| 2:28 / 3:55 | Two more banked steals |
| **4:07** | **"Three bot steals banked today. Raid a human or come back at UTC midnight."** The tip still said "Hold to steal" and the button "Hold · Yoink" ([45-solo-late](judge1/45-solo-late.jpg)) |
| 4:26 | "YOU GOT RUGGED! Copy Cat Carl got away." |
| 5:00 | **#8 of 8, 839 pts.** Carl was #1 with 1,939 pts and Larry #2 with 1,765. "Stole the show · 3 steals". The next-time tip said "Ride a green candle" ([46](judge1/46-solo-results.jpg)) |

**Not seen online.** I didn't notice a street Airdrop countdown in room 95. The 90 s mark falls at 3:30 left, and no Airdrop toast appeared. My tip log dropped lines that ended in a distance, though, so I can't rule out a tip-only countdown.

## Round 20 fixes

| # | Round 20 fix | Now | Notes |
|---|---|---|---|
| 1 | Online rooms die per IP | **Fixed (as observed)** | `/quota` returned `available:true`. Both modes were enabled on the title, and room 95 started in 37 s. I didn't test the exhausted state; the builder's evidence covers that. **New online blocker** is in fix 2 below. |
| 2 | Telegraphed bot raid never came | **Fixed** | "Forever Bag Benny is coming for pad 1! 5s" → "Tag now!" → "TAGGED! BAG SAVED · +80" ([33](judge1/33-raid-warning.jpg), [34](judge1/34-defend.jpg)). An unscripted Dan raid later got away. It's too easy and aimed at my cheapest pad (fix 7). |
| 3 | One Airdrop beats every heist | **Partly** | It's now a contested beam race, and that part works ([29](judge1/29-airdrop-beam.jpg)–[31](judge1/31-airdrop-grabbed.jpg)). But the tier cap made the prize a Useless Chocolate Teapot, the same Common that was standing on the street next to the beam. That's about 9 Wen/s against my 4,388 Wen/s. The 100× outlier moved to Larry's pads instead (fix 1). The 5:00 Airdrop landed on the same tick as Crash LIVE, and I never learned who got it. |
| 4 | Richest base, last place | **Partly** | Per-source point toasts exist, and steals add +25. Practice finished #3/8 against Larry #1, a bot I robbed three times with 0 Yoinks of his own ([37-standings-late](judge1/37-standings-late.jpg)). Online I finished #8/8 with 3 steals. "+1 · collected Wen" now floods the lane (fix 5). |
| 5 | Raid targets too far / can't pick | **Fixed** | "Raid <owner> · +X Wen/s · Home ~7 s · 36 m" works, and Standings rows pin targets. It exposed the balance hole (fix 1). |
| 6 | Lesson defenders tag the learner | **Fixed** | The first lesson steal banked on the first attempt. |
| 7 | Crash is a dead minute at home | **Mostly fixed** | Ride prompt at T−10, plus "<bot>'s base unguarded" while it's live. I used it ([22](judge1/22-crash-steal.jpg)). Once the ride candle was 41–42 m away at T−10, which is unreachable. |
| 8 | Camera hides runner and loot | **Partly** | The occluder fade works (posts dither). But the runner still faces the camera at home ([03](judge1/03-home-place.jpg), [04](judge1/04-placed.jpg), [35](judge1/35-midgame.jpg)), and the faded runner covers the target toy at Sid's pad ([05](judge1/05-sid-pad.jpg)). Online, loot covers the runner's head and a world sign overlaps the top HUD ([42](judge1/42-solo-40s.jpg), [44](judge1/44-solo-160s.jpg)). |
| 9 | Menus don't pause; Collect never taught | **Fixed** | Panels pause Practice, and the blue stripe auto-banks. The side effect is fix 5. |
| 10 | Market history gaps; static Moonswap | **Fixed** | The strip read "Live · 1m" all session and I never saw "Warming". Moonswap now spins and reveals. |

## Top 10 changes, ranked by impact

### 1. Minute 3 hands the player a Mythic: a bot whale piñata breaks the economy (M)

**Evidence:**
- At 2:38 the guide's top target was "Raid 100x Larry · +4,500 Wen/s · 36 m" ([08](judge1/08-target-larry.jpg)). The steal banked with no chase: 32 → 4,525 Wen/s ([10](judge1/10-larry-result.jpg)).
- Larry refilled and I robbed him again at 5:08 (+3,743) and around 13:00 (+4,241).
- By 5:30 I had 1.47M Wen and every other target was "+30" to "+850 Wen/s".

**Cause:**
- `bots.ts:418` sets `if (i === 1) w = o.d`, so Larry always fetches the farthest street stock: tier 4 at d = 258, from `state.ts:402`.
- `raidTarget` (`game/guide.ts:62-86`) ranks purely by `gain` within 42 m.
- Larry is usually out fetching, so his base is unguarded.

**Change** (pick two):
- **(a)** In `eligible()`, make the hold time scale with tier, roughly `3 s × (1 + tier)`. Also send the owner home the moment a hold starts on tier ≥ 3. This is a new `v.raid`-style recall in `bots.ts`, like the player's own defence.
- **(b)** Cap what a thief can carry by progression, the same way the Airdrop is capped:
  - allow tier ≤ `p.r + 1` plus one more per Carry/Speed level;
  - leave anything higher as "Needs Speed 2 to outrun".
  - That gives SaB's "upgrade to reach rarer stuff" ladder.
- **(c)** Have `raidTarget` prefer gains ≤ 10× your current income, so the guide teaches a ladder instead of a jackpot.

Don't remove Larry's far runs; they make his base the juicy late target.

### 2. Online Solo stops letting you steal after 3 bot steals per UTC day (S/M)

**Evidence:**
- At 4:07 in my **first** room: "Three bot steals banked today. Raid a human or come back at UTC midnight."
- The tip still read "Hold to steal" and the button "Hold · Yoink" ([45-solo-late](judge1/45-solo-late.jpg)).
- A judge's second Solo room today would have no steal verb at all, and it's the Solana half of the entry.

**Cause:** `BOT_LIMIT = 3` (`backend/programs/crasho/src/ownership.rs:9`), enforced at yoink in `lib.rs:1063-1065` and `lib.rs:1107` through `check_bot_quota`.

**Change:**
- Don't refuse the yoink. Apply the cap only to what **persists**: after 3 per day, bot steals still bank in-room for points and income, but they're flagged room-only. They can't become Owned/claimable copies or carry to the Home. That's the farming risk the cap exists for.
- If the cap must stay as it is:
  - show "Bot steals today 2/3" in the HUD;
  - grey out Hold·Yoink on bot pads with the reason;
  - have the client tip (`online/ui.ts` goal) stop suggesting bot raids at 3/3.

### 3. The Airdrop race has nothing worth racing for (S)

**Evidence:**
- I won the beam race ([31](judge1/31-airdrop-grabbed.jpg)). The prize was a Useless Chocolate Teapot, the same Common standing beside the beam ([30](judge1/30-airdrop-race.jpg)), next to my 4,388 Wen/s.
- The first Airdrop landed at 5:00, on the same tick as Crash LIVE. I was mid-steal and never learned who took it.

**Cause:** `airdrop()` (`state.ts:499-508`) uses `tier = min(r + 1, roll)`.

**Change:**
- Roll relative to the player: one tier above the player's weakest pad, with a floor of Rare. Or pay a Wen bundle worth 60 s of the winner's income.
- Keep the Cycle cap only for tiers ≥ Mythic.
- Schedule landings at least 20 s from `wave.launch`.
- Announce the winner: "Stable Sid grabbed the Airdrop!", with a "Steal it back · 14 m" arrow while the bot carries it home.

### 4. Points still don't follow the heist player (S)

**Evidence:**
- Practice: 6 Yoinks, 1 tag and the richest base, but #3. Larry was #1 with 0 Yoinks ([37](judge1/37-standings-late.jpg)).
- Online: 3 steals, **#8 of 8**, 839 pts against 1,939 ([46](judge1/46-solo-results.jpg)).
- The end card's advice was "Ride a green candle", not "steal more".

**Change:**
- Scale heist points by what you took: `+1 per 10 base Wen/s stolen, cap +300`.
- Add +100 for robbing the current #1.
- Show a "You passed Larry → #2" toast when the rank changes.
- Mirror the change in `game.rs` scoring for online, so a 3-steal Solo run can't finish last behind bots that only placed.

### 5. "+1 · collected Wen" floods the points lane (S)

**Evidence:** Five stacked "+1 · collected Wen" toasts ([35-midgame](judge1/35-midgame.jpg)), and dozens per minute in the log while standing at home. They push the meaningful "+80 · tag" and "+25 · steal banked" lines off the lane.

**Cause:**
- Auto-collect calls `collect()` every tick on the stripe (`tick.ts:358`).
- Each call scores `remainder / 5000` (`economy.ts:50`).

**Change:** Accumulate collected-Wen points and emit one line per 5 s, or when you leave the stripe ("+42 · collected Wen").

### 6. Pad tags advertise the wrong loot value, in "$" (S)

**Evidence:**
- Larry's pad read **"$37.5k/s"** ([12](judge1/12-airdrop-count.jpg)), while the guide said "+3,750 Wen/s" and the banked result was +3,743.
- Pads everywhere use "$…/s", while the game's money is Wen.

**Cause:** `render/view.ts:609-620` prints the owner's boosted `rate(s, b, a)`, which includes the owner's own Send It 10×.

**Change:**
- Show what the viewer would get: `rate(s, s.ps[0], { ...a, slot: 0 })` followed by ` Wen/s`.
- Show the owner's boost as a chip ("10× Send It").
- Apply the same fix to `online/arena.ts:552`.

### 7. Defend is a single, easy, low-stakes scripted raid (M)

**Evidence:**
- The 11:00 raid went for pad 1: BTC Laser Meatballs, 600/s, my cheapest pad. It sat next to 3,750/s and 4,250/s creatures.
- I tagged Benny within about 3 s of "Tag now!" because I was already standing at the pad ([34](judge1/34-defend.jpg)).
- After that, `s.defended` stops the scripted raids for good.

**Cause:** `planDefence` (`bots.ts:126-156`) sorts by `x.slot` and never re-arms.

**Change:**
- Target the highest-value eligible pad.
- Re-arm every 120–150 s, with two simultaneous raiders from about minute 15.
- Start the raider from a bot at least 20 m away, so you must sprint.
- Show "Raids defended 1/1" in Standings.

That turns defend into the second loop SaB players expect.

### 8. Camera: runner faces the lens at home, the target is hidden at pads, and online signs cover the HUD (M)

**Evidence:**
- The runner's face points at the camera at home ([03](judge1/03-home-place.jpg), [04](judge1/04-placed.jpg), [35](judge1/35-midgame.jpg)).
- At Sid's pad, the dithered runner covers the toy you're stealing ([05](judge1/05-sid-pad.jpg)).
- Online, carried loot hides the runner's head, and a 3D "Build floor 2 · 46,280 Wen" sign overlaps the top HUD ([42](judge1/42-solo-40s.jpg), [44](judge1/44-solo-160s.jpg)).

**Change:**
- Ease `yaw` behind the runner's heading whenever they move. `main.ts:603-613` does this only in Auto, lesson 6 or after Q.
- During a hold, swing the camera to frame the pad, not the runner's back.
- Online, hide world sign labels within 8 m, or below the HUD band.

### 9. Dead-end cards and zero-value copy (S)

**Evidence:**
- The "Send It ready" chip opens a creature card where every button (2×, 5×, 10×, Insurance, Cold Wallet) is disabled with no reason given, because I was 30 m from home ([16](judge1/16-sendit-confirm.jpg)).
- Placing shows a "+0 Wen/s" toast first.
- Online banking shows "Yoink banked! +0 Wen bonus".

**Change:**
- When away, the chip should read "Send It · at home · 30 m" and route home.
- Disabled buttons should say why ("At home only").
- Suppress zero amounts in both toasts.

### 10. The Crash ride prompt can point at an unreachable candle (S)

**Evidence:** At T−10 the prompt read "Ride the Crash · +35 pts · candle · 41–42 m". At about 7 m/s that's unreachable, so I ended up in Dan's base instead.

**Change:**
- `refuge()` should only return a candle reachable within `(launch − t)` at current speed. Otherwise skip straight to the "<bot>'s base unguarded" prompt.
- For a player at home, the prompt could read "Stay home · +X Crash income", so the choice is explicit.

## Versus Steal a Brainrot

**For the first three minutes, CRASHO is now more fun than SaB:**
- you steal in minute 1;
- the Crash forces ride-or-raid choices;
- bots race you to a beam;
- a raider is announced and can be tagged.

SaB has none of the market layer: Send It with an exact liquidation line, and liquidated creatures loose on the street.

**What SaB gets right that CRASHO now breaks is the ladder.** In SaB, rarer brainrots cost more, are guarded by locks and players, and take upgrades to escape with. Here the guide walks a two-minute player into an unguarded Mythic. After that nothing on the street matters, and the Airdrop race is for a Common. Online, the steal verb switches off after three bot steals a day, and a heist player still finishes last.

Fixes 1–4 are what take this to 8.5+. Fix 2 alone decides whether a judge who plays Solo twice ever sees the core verb in the second room.
