# Judge 1: gameplay and fun

19 December 2026 · judged on https://crasho.vercel.app with headless Chromium on SwiftShader. I didn't judge fps. Screenshots are in [judge1/](judge1/).

**What I played:** about 25 minutes of Practice from a fresh profile, desktop 1280×800 with a phone check at 390×844. I tried to win: grabbing, depth runs, a yoink attempt, upgrades, Send It, Pawn Shop and Next Cycle. I also played one online "Solo vs 7 bots" room, room 73, a 5-minute match that settled on devnet. I steered with a scripted driver that followed the game's own arrows and key prompts, so the movement complaints below are about what the guidance did, not about my reflexes.

## Score: 5 / 10

The art, the cast and the idea of a real-market Crash are strong. The first minute is buried under a busy HUD, and the camera goes inside walls just as you bank. The bots outplay you 4–20× and cancel your yoinks from across the map with a remote lock. Rewards land as toasts. It doesn't yet beat Steal a Brainrot on the core grab, earn and steal loop.

## What's genuinely good (keep)

- **Title and brand.** The title has a strong logo, character turntables and three clear buttons ([t02-title](judge1/t02-title.png)). It already beats most Roblox thumbnails.
- **Creature art, names and quips.** The 64 toys read well, and the grab lines are funny: "The peg's holding. The pants aren't." ([f03-grab](judge1/f03-grab.png)), "Graded 10. Worth 0.0000001." and "Someone posted a comma. BUY." (play logs). The detail card is strong ([h20-item](judge1/h20-item.png)).
- **The Crash looks great when you actually see it.** The wall of angry red bear candles ([h04-refuge-d13](judge1/h04-refuge-d13.png), [h21-refuge10](judge1/h21-refuge10.png)), the red MARGIN CALL vignette ([h08-sally-gate](judge1/h08-sally-gate.png)) and the lava sheet ([g04-wave-close](judge1/g04-wave-close.png)) are all readable and on-brand.
- **Online HUD is the clearest screen in the game.** The "↑ Green candle" signs over each refuge, the "Lava here in 24.9 s" floor marker and the single action pill ([o06-online-grab](judge1/o06-online-grab.png)) beat Practice's HUD outright.
- **Next Cycle needs specific creatures** ([h25-cycle](judge1/h25-cycle.png)). Sally stole my ETH Lab Rat, which was my missing Cycle ingredient, so I had a real reason to raid her back. That's the right kind of grudge.
- **Send It** ([h22-sendit](judge1/h22-sendit.png)) is the most original mechanic here. "It can leave. It has legs." is exactly the right tone. It needs balancing (fix 9), not cutting.
- **Rival bases** look full and alive, with two floors, stairs, $/s tags and laser gates ([h10](judge1/h10.png), [h12-yoink-hold](judge1/h12-yoink-hold.png)).
- No page errors in any session. The only console warnings were SwiftShader ReadPixels stalls.

## First 60 seconds, honestly

| t | What happened | Evidence |
|---|---|---|
| 0 s | Loading screen, then "Market closed · Live prices unavailable" and creatures shown as flat card placeholders. About 15 HUD widgets are on screen. | [f00-start](judge1/f00-start.png), [f01-5s](judge1/f01-5s.png) |
| ~12 s | Followed the arrow and grabbed a Common. Good: fast, with a funny quip. | [f02-reach](judge1/f02-reach.png), [f03-grab](judge1/f03-grab.png) |
| ~20 s | Back home, the camera is inside the back of the base sign (mirrored "Build floor…"). I placed blind. | [f04-home](judge1/f04-home.png) |
| ~25 s | The first MARGIN CALL arrives while I'm at home: "Above the lava", then the toast "Stayed home · 8/8 survived". The signature moment of the game is a non-event, and the camera is still inside a wall. | [f05-placed](judge1/f05-placed.png), [f06-after](judge1/f06-after.png) |
| ~60 s | Rank #5/8 and dropping to #8. Nothing tells me why the bots are ahead. | [g01](judge1/g01.png) |

Steal a Brainrot's first minute is "buy one, watch it walk home, see the money tick, see someone else's base". CRASHO's first minute is "follow an arrow, lose the camera, miss the Crash".

## Top 12 fixes, ranked by impact on fun

### 1. The camera goes inside walls, signs and poles at bases (effort M)

**Evidence:** [f04-home](judge1/f04-home.png), [f05-placed](judge1/f05-placed.png) and [f06-after](judge1/f06-after.png) show the inside of the base sign while placing. [h09-near-pad](judge1/h09-near-pad.png) is a blank wall with floating labels in the middle of a raid. A pole hides the runner in [f07-back](judge1/f07-back.png) and [h10](judge1/h10.png), and [h18-larry-door](judge1/h18-larry-door.png) is blocked too. The camera only uses hand-tuned clamp boxes, with no collision test ([view.ts:276-301](../../game/src/render/view.ts#L276)).

**Change:** Add a sphere-cast from `focus` to the desired camera position against base walls, signs, poles and decks. Pull the boom in to the hit point minus 0.3 m, with a 0.12 s ease-in and a slower ease-out, and fade or hide small occluders such as poles and signs inside the boom. Banking and raiding, the two key moments, happen exactly where it breaks.

### 2. Bots run away with the game and nothing explains it (effort M)

**Evidence:** After about 13 minutes the rivals had placed 29–65 creatures each. I had placed 3 and was #8/8 at 776 pts, against 2,669–5,392 for the bots ([h01-standings](judge1/h01-standings.png)). Short Sally earned 495 Wen/s with 307k banked while I earned 21 Wen/s (Scout panel text, [h07-sally-base](judge1/h07-sally-base.png)). In online room 73 the bots scored 912–3,005 pts and I scored 135 ([o13-end](judge1/o13-end.png)). A new player feels hopeless by minute 2.

**Change:** Pace the bots against the player in Practice and solo:
- For the first 10 minutes, cap each bot's deliveries per minute at the player's rate × 1.3 + 1.
- Give the bot nearest your score "mistakes", for example getting washed while carrying.
- Show a "you vs the bot just above you" mini-race in the rank chip, so the gap feels catchable.

The bot behaviour lives in [bots.ts](../../game/src/game/bots.ts).

### 3. Bots cancel yoinks remotely with an instant lock (effort S)

**Evidence:** I walked into Short Sally's lot and started holding E on a BTC whale worth 32,000 Wen ([h11](judge1/h11.png)). Within a moment her gate showed "Locked 3:00", the laser gate pushed me out and the hold was gone ([h12-yoink-hold](judge1/h12-yoink-hold.png)). In code:
- An owner bot locks from anywhere 12–48 ticks after a hold starts ([bots.ts:177-178](../../game/src/game/bots.ts#L177)).
- Sally also locks whenever she plans a raid ([bots.ts:235](../../game/src/game/bots.ts#L235)).
- `secure()` drops every hold and teleports the raider out ([economy.ts:56-71](../../game/src/game/economy.ts#L56)).
- The lock costs 500 Wen against bot banks of 36k–307k.

Stealing is the genre's whole thrill, and here it's mostly blocked.

**Change:** A Diamond Lock may only be triggered from the owner's lot or terminal. It blocks new holds but never cancels a hold that has already started. Alternatively, the bot must physically run home first, with a "Sally is sprinting back to lock!" alert so it becomes a race. Also scale the lock price to about 2% of the owner's bank.

### 4. The first Crash is wasted (effort M)

**Evidence:** The first wave fired at about 0:48 while I was standing at home. The alert said "Above the lava" and the toast said "Stayed home · 8/8 survived" ([f05-placed](judge1/f05-placed.png)). After that I was washed off-screen twice. Being washed with empty hands just teleports you home ([tick.ts:42-53](../../game/src/game/tick.ts#L42)), so the only feedback was a toast.

**Change:** Script the first Crash in Practice:
- It fires only once the player is on the street carrying a creature, at least 25 m out.
- It's a slow wave with a slow-motion beat, the camera swung to show the candle wall, and one forced "climb here" refuge with a big floor arrow.
- After it passes, show a "Saved your Ethena Depegasus!" reward.

Also give empty-handed washes a short knock-back and dazed animation, rather than a free teleport home.

### 5. HUD overload in Practice, especially on phone (effort M)

**Evidence:** The desktop Practice HUD shows about 15 widgets at spawn: Wen, R0, Collect, goal, Crash and listings bar, rank, sound, menu, Airdrop, View home, Lock, Auto, keys, four shortcuts, ticker and the practice note ([p01-practice-load](judge1/p01-practice-load.png)). On a 390 px phone it fills the top 35% of the screen ([m01-phone-practice](judge1/m01-phone-practice.png)). The online HUD shows about 8 ([o04-online-hud](judge1/o04-online-hud.png)) and reads far better.

**Change:** Give Practice the online HUD layout. Hide Lock, Auto, Airdrop, the ticker and the shortcuts until each is first relevant: Lock when the shield ends, Airdrop at 30 s left, and so on. On phone, put rank and Airdrop in the menu.

### 6. Guidance always points at the nearest Common, in a straight line through walls (effort M)

**Evidence:** `focusGoal` returns `closest(...)` stock ([hud.ts:83-96](../../game/src/ui/hud.ts#L83)), so the arrow never teaches "deeper is rarer". My run deep into the Orange block only happened under Auto. The arrow is a straight line ([hud.ts:60-70](../../game/src/ui/hud.ts#L60)). Following it to 100x Larry's base led me into a dead end behind a lot hedge three times ([h14-larry](judge1/h14-larry.png), [h15-larry2](judge1/h15-larry2.png), [h18-larry-door](judge1/h18-larry-door.png)) and into an empty base ([h16](judge1/h16.png)).

**Change:** Once the player owns 2 or more creatures, the goal should be the best value-per-second you can reach and return from before the next Crash, labelled with its tier ("Rare · 74 m · back in time ✓"). Route base targets through the door point: `home(i)` minus 3 m toward the plaza, then the door.

### 7. Rewards have no juice (effort M)

**Evidence:**
- A Legendary airdrop (TAO Ouroburrito, which took income from 21 to 796 Wen/s) arrived as a toast: "Airdrop! TAO Ouroburrito" (play log).
- Buying an upgrade showed "Carry upgraded!" ([h05-buy-carry](judge1/h05-buy-carry.png)).
- A finished Send It gave no notice at all.
- In audio, gift, swap, win, return, upgrade and clear all play the same 4-note fanfare ([audio.ts:196](../../game/src/audio.ts#L196) and [audio.ts:203-207](../../game/src/audio.ts#L203)).
- Collecting has no coin sound and falls back to the default ping ([audio.ts:198-201](../../game/src/audio.ts#L198)).

**Change:**
- **Tier-scaled reveal:** Common is a chirp. Epic and above get a camera punch-in on the pad, a light beam, a burst in the tier's colour, the creature's own shout and a rolling $/s counter on the cashbox.
- **Upgrades:** play the stat change in the world, for example a speed lines burst or the floor rising.
- **Collect:** coins fly from the pile to the cashbox with a rising pitch tick.
- **Send It:** a "Cashed out +930k" slam when it finishes.

### 8. Too much of each Crash cycle is standing still (effort S–M)

**Evidence:** The wave fires every 2,880 ticks (48 s) after the previous one clears, with a 5 s warning ([tick.ts:57-100](../../game/src/game/tick.ts#L57)). A slow wave travels at 9.1 m/s ([sdk index.ts:262](../../backend/sdk/src/index.ts#L262)), so it takes about 29 s from the vault to the plaza. The HUD shows Crash LIVE for about 35 of every 48 s, and in the logs I stood on decks with "Safe · Stay here · Arrives in 14.7 s" for 10–30 s at a time ([g03](judge1/g03.png) to [g05-wave-under](judge1/g05-wave-under.png)).

**Change:**
- Show "Safe" only when the wave is less than 6 s away. Before that, keep the grab goal live with a countdown chip.
- Put coins and bonus pickups on refuge decks, and add a "ride the crest" score for staying on a deck as the wave passes.
- Or speed the slow wave up to about 12 m/s.

### 9. Send It 10× is almost free money in a calm market (effort S)

**Evidence:** I put TAO on 10× for 120 s with a 0.1% liquidation line ([h22-sendit](judge1/h22-sendit.png)). TAO never moved 0.1%. My bank went from 141.5k to 734.7k in about 2 minutes, then passed the 975k Next Cycle goal ([h23-after-send](judge1/h23-after-send.png), [h25-cycle](judge1/h25-cycle.png), watch log). One button beat 13 minutes of running.

**Change:**
- Set the liquidation band from the coin's realized 2-minute volatility over the last hour, so the odds are similar on every coin.
- Make the bonus Wen pay out only at the end, and only if the creature survives, so it can't be partly banked during the window.
- Add a cooldown that grows with use: 2, 5, then 10 minutes.

### 10. Wen piles up with nothing to buy, and the buy buttons fail silently (effort S)

**Evidence:**
- I had 17.4k Wen while Speed cost 400 and Magnet 250, and nothing nudged me to spend it.
- All the buy buttons are greyed out when you're away from home, with no reason given apart from a "Return home · 57 m" bar above them ([h03-upgrades](judge1/h03-upgrades.png); `!homeNow` in [panels.ts:257](../../game/src/ui/panels.ts#L257) and [panels.ts:488](../../game/src/ui/panels.ts#L488)).
- Being 3 m from home also blocked Send It ([h20-item](judge1/h20-item.png)).
- Street grabs are free, so Wen has no early job. Steal a Brainrot's conveyor purchase is what makes cash matter there.

**Change:**
- Allow buying upgrades from anywhere, or put "Go home to buy" on the button itself.
- Widen "at home" to the lot plus the plaza stripe.
- Add a pulsing "Upgrade ready" chip the first time an upgrade is affordable.
- Make rare and deeper listings cost Wen to claim, for example 5× their $/s, so money feeds the grab loop.

### 11. Better creatures go to the Bench while weak ones hold pads (effort S)

**Evidence:** An Airdrop Epic (Jupuary Jellyroll, sell value 5,600) and a Rare (Doge Ding-a-Ling) sat on the Bench at "0 Wen/s", while pads held 6–8 Wen/s Commons ([h02-homepanel](judge1/h02-homepanel.png) text, [h24-pawn](judge1/h24-pawn.png)). `free()` only uses empty pads ([state.ts:422-427](../../game/src/game/state.ts#L422)).

**Change:** When a creature arrives and every pad is full, auto-swap it with the lowest-earning pad creature. Send that one to the Bench and show a "Promoted! +X Wen/s" toast with an undo option.

### 12. The shield cliff: one theft took 85% of my income (effort S)

**Evidence:** Seconds after "Shield 0:02", while I was stuck mid-street during a wave, Short Sally raided pad 3 with a 1.1 s hold and took ETH Lab Rat. My income dropped from 141 to 21 Wen/s. I couldn't tag her back because of the wave, and the next message was "Short Sally got away! Get revenge." (loop log). The design promises a 30 s warning ("30s left in the tutorial bull market"), but I saw no prompt before expiry.

**Change:**
- At 30 s left, show a full-width banner, "Shield ends in 30 s — Lock (L) or head home", and flash the Lock button.
- During the first 20 minutes, bots may not take a creature worth more than 50% of the victim's income.
- Extend the revenge window to start when the victim next reaches dry ground.

## Broken or looks broken

1. **Camera inside geometry.** See fix 1 ([f04-home](judge1/f04-home.png), [f05-placed](judge1/f05-placed.png), [h09-near-pad](judge1/h09-near-pad.png)).
2. **Online grab range doesn't match the picture.** In room 73 I stood on or next to a creature with "E Grab" showing, while the tip said "Cardano Roadmap Snail · 6 m" and "Ultra Rare Pepe Pepper · 8 m", and pressing E did nothing ([o07](judge1/o07.png), [o11](judge1/o11.png), [o12](judge1/o12.png)). The tip pointer was also missing for about 60 s ("Grab a brainrot" with no distance, browser log 06:01–07:05). 4 s of W moved about 7 m ([o05-online-run](judge1/o05-online-run.png)). This may be server reconciliation lag, but it feels broken. Grey out "E Grab" unless the server agrees the player is in range.
3. **Card placeholders before the 3D creatures load.** Creatures appear as flat cards on the street at Practice start ([f01-5s](judge1/f01-5s.png)) and on an online pad ([o10](judge1/o10.png)).
4. **"Market closed · Live prices unavailable" banner.** It shows at Practice start ([f01-5s](judge1/f01-5s.png)) and mid-session. It also paused my Send It ("TAO 10× · Paused", [m01-phone-practice](judge1/m01-phone-practice.png)), and nothing explained why my income dropped.
5. **"0 online · 0 rooms live" on the title** ([t01-opening](judge1/t01-opening.png)). That's a dead-lobby signal on the first screen. Hide the counts below a threshold, or show "7 bots ready".
6. **Reloading Practice resumes mid-street during a live wave.** After a reload I was at Green with "Arrives in 11.0 s" and was washed. Resume at home, or pause until the first input.
7. **The online end card is a spreadsheet** ([o13-end](judge1/o13-end.png)). It has no personal recap (best grab, yoinks, closest call), nothing about what carries over, and only "Play again" as a hook.

## Genre comparison in one line

Steal a Brainrot wins on one clear verb set (buy, carry, steal, lock) and huge, legible feedback. Escape-the-tsunami games win on a hazard you *see* chasing you. CRASHO has both, plus a real market, and more depth than either. But today the camera, the bots and the quiet rewards hide that depth. Fix 1–4 and this is a 7. Add the juice and pacing from 5–8 and it can reach 8.
