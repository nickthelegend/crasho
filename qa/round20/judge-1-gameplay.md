# Judge 1 (round 20): gameplay and fun

19 December 2026. I judged the hosted build at https://crasho.vercel.app (HEAD `893db49`) in headless Chromium on SwiftShader, using a fresh profile for each session. Screenshots are in [judge1/](judge1/).

**What I played**
- **Practice at 1280×800:** about 45 minutes of wall time, roughly 16–17 minutes of game time. It covered:
  - the guided start and the scripted Crash
  - 4 steal attempts, including Juke while carrying
  - Speed, Magnet, Carry, floor 2 and floor 3
  - Send It twice: one liquidated, one live
  - the Pawn Shop and a Moonswap
  - Next Cycle, standings, the Bench and promotion
  - about 4 minutes of open base waiting for the telegraphed bot raid
- **A 390×844 touch check**, fresh profile: title, Practice, virtual stick, then tap the hand to grab.
- **One online "Solo vs 7 bots" room.** It never started: room 90 failed after about 90 s with "Devnet sponsorship limit reached" (see fix 1). I didn't try a second room, because that error would just repeat until midnight UTC.

**Harness caveats.**
- The page ran at about 2.5 fps. The Practice clock gives each frame at most 0.2 s of game time, so the game ran at 50–86% of real speed.
- I steered by reading the game's own guide arrow, which is `#guide i` rotate. When the guide had nothing to say, I moved by screenshot.
- There were 5–20 s of wall time between my inputs while I read screenshots. So the first tag below (at Stable Sid's pad) is partly my reaction time. The second tag isn't: I ran and Juked at once.
- All times are **game time**, which is 10:00 minus the Shield clock.

## Score: 6.5 / 10

**Up from round 16:**
- Stealing now *can* succeed. I banked 1 of 4 steals and got a satisfying "HEIST BANKED!".
- Juke exists.
- The Crash comes about every 80 s, not 50 s.
- Send It works in Practice, and live prices changed two of my decisions.
- Promotion and the Bench work.

**Still holding it back:**
- The defend half of the loop never showed up: no bot raid in about 4 minutes after the 11:00 trigger.
- One free 5-minute Airdrop (a 600 Wen/s Legendary) made every heist pointless and maxed my floors by about 16 minutes.
- I was the richest base in town and still ranked #8/8 on points.
- The online room, which is the part that shows Solana, **could not be played at all today**.

## What's good (keep)

- **The guided first minute.** The HUD is calm, and you go from spawn → grab → place → earning in 46 s. The spot picker ("Tap to place · Top floor = 3.0 s to steal", [04-return](judge1/04-return.jpg)) and the raid prompt at 0:54 teach the whole SaB loop before the first minute is out.
- **Lesson retries.** A failed lesson raid moves you on to a new target ("Raid Stable Sid" → "Raid Airdrop Andy" → "Scout an open base"). It no longer marks a tag as a success. The third try banked with a big **HEIST BANKED!** banner and a "+8.81 Wen/s" float ([15-steal3](judge1/15-steal3.jpg)).
- **Juke is on-genre.** "Run home · Loot −25% · Space · Juke!" is clear, and 2× speed for 1.2 s (`physics.ts:175-180`) is the right verb.
- **The scripted Crash.** It goes "Slow bear wave 7.4s" → "Climb a green candle! 7 m" → "Safe · Hold here" → "CRASH SURVIVED! +50 pts" ([17-grab2](judge1/17-grab2.jpg), [18-climb](judge1/18-climb.jpg), [19-wave](judge1/19-wave.jpg)). The lava wall of angry candles ([43-larry-result](judge1/43-larry-result.jpg)) is still the best visual in the game.
- **Send It is now a real market bet with a funny failure.**
  - The card shows the exact entry price and liquidation line. "LIQUIDATED at or below USD 0.10144982 (−0.2%). Anyone can catch it." ([25-sendit](judge1/25-sendit.jpg))
  - My 5× USELESS teapot was liquidated. It walked into the street as "LIQUIDATED! Grab it", and I ran out and grabbed my own creature back ([30-pawn](judge1/30-pawn.jpg)). That's the best emergent moment I had.
  - BTC 2× took me from 622 to 1,222 Wen/s and stayed live ([49-floor2](judge1/49-floor2.jpg)).
- **Promotion works.** Better arrivals took pads, Hat Wif No Dog and BONKcussion went to "Bench · overflow only", and the guide switched to "Pads full · Sell or Moonswap" (round 16 fix 5).
- **Moonswap feeds the Cycle.** Three Commons became a Doge Ding-a-Ling Rare ([57-moonswap-result](judge1/57-moonswap-result.jpg)), which was exactly the Yellow ingredient Next Cycle asked for ([58-next-cycle](judge1/58-next-cycle.jpg)).
- **Writing.** "Peer reviewed. Eventually.", "Diamond Lock · keys swallowed", "It can leave. It has legs.", "No losses. Suspiciously competent." and "Three went in. One came out with a better job."
- **Touch.**
  - At 390 px there's no horizontal overflow (scrollWidth 390).
  - All buttons are at least 44 px. The hand is 84 px and Jump is 65 px.
  - The stick moved the runner and a hand tap grabbed ([71-phone-practice](judge1/71-phone-practice.jpg), [73-phone-grab](judge1/73-phone-grab.jpg), [74-phone-carry](judge1/74-phone-carry.jpg)).
- **The online failure is honest.** It shows a readable "Can't join" card with Retry, Choose another wallet and Back to title ([82-solo-in](judge1/82-solo-in.jpg)). No fake success.

## First 60 seconds (Practice, fresh profile, 1280×800)

| Game time | Shield | What happened | Evidence |
|---|---|---|---|
| 0:00 | 9:59 | Spawn at the blue stripe with a +6/s starter. HUD: Wen, goal, clock, menu, Skip guide. "Run to this brainrot · 13 m · WASD to run · E to grab". | [01-t03](judge1/01-t03.jpg) |
| 0:24 | 9:36 | "Grab it! · 2 m". About 15 s of this gap was my first slow screenshot. | — |
| 0:30 | 9:30 | Grabbed. Quip: "Peer reviewed. Eventually." Then "Return to the blue stripe · 9 m". | [03-grab](judge1/03-grab.jpg) |
| 0:37 | 9:23 | Home. Spot picker: "Tap to place · F1 1-4 · Top floor = 3.0 s to steal". | [04-return](judge1/04-return.jpg) |
| 0:46 | 9:14 | Placed. "Cardano Roadmap Snail · Printing Wen", "You're earning Wen!", +13/s. The camera stayed on the runner, so I didn't see the toy land. | [05-place](judge1/05-place.jpg) |
| 0:54 | 9:06 | "Raid Stable Sid · Hold E on the pad · 2 m". | [06-raid-guide](judge1/06-raid-guide.jpg) |
| 1:35 | 8:25 | At Sid's pad: "E Hold · Yoink". A lamp post covers the toy. | [08-at-pad](judge1/08-at-pad.jpg) |
| 1:37 | 8:23 | Yoinked in about 1 s: "Get home · −25% speed · Space · Juke!". | [09-holding](judge1/09-holding.jpg) |
| 1:50 | 8:10 | "Tagged! Bags returned." This was partly my input lag. The guide moved to "Raid Airdrop Andy". | [11-juke](judge1/11-juke.jpg) |
| 2:09–2:12 | 7:51–7:48 | Andy: yoinked, ran at once, Juked at 4 m, and was tagged about 3 s after lifting. | [13-steal2](judge1/13-steal2.jpg) |
| 2:47 | 7:13 | "Scout an open base". The pad owner was away. **HEIST BANKED!** | [15-steal3](judge1/15-steal3.jpg) |
| 3:06–3:18 | 6:54–6:42 | Grabbed far down the street, then Crash LIVE, climbed, "CRASH SURVIVED! Safe! +50 pts · 6/8 survived". | [17](judge1/17-grab2.jpg), [18](judge1/18-climb.jpg), [19](judge1/19-wave.jpg) |

**Verdict.** By 0:54 a new player has grabbed, placed, earned and been asked to steal. That's a strong first minute, and better than SaB's (buy from a conveyor, wait). The first steal **win** doesn't come until 2:47, after two tags. If the owner is home, a 2.5 s hold plus a run of more than 10 m loses to a defender that reacts in 0.6 s (`tick.ts:245`).

## Did the live market prices change my decisions?

**Yes, twice. That's new.**

- **USELESS.** It was "+0.17% / +0.29%" on the strip, so I sent the teapot at 5× (−0.2% line). It dipped and was liquidated within about 60 s ([26-sendit-live](judge1/26-sendit-live.jpg) → [30-pawn](judge1/30-pawn.jpg)).
- **BTC.** For the 600/s Legendary I deliberately picked 2× (−0.5% line) on BTC, because BTC was moving ±0.02%. It held, and income went 622 → 1,222 Wen/s.

So the leverage ladder plus visible volatility is a real decision.

**Two weaknesses:**
1. Outside Send It, prices didn't matter. Mood effects were invisible to me.
2. The strip dropped to "Warming · 60s" at least three times mid-session (around 7:40, 14:00 and 15:30 game), and the "Send It ready" chip went with it ([43-larry-result](judge1/43-larry-result.jpg) strip, [61-andy](judge1/61-andy.jpg)). The label is honest now; round 16 said "Live · 1m" while warming. But `appendSample` (`oracle.ts:121-123`) restarts the 60 s history after any >3 s sampling gap. My SwiftShader stalls caused some of these, but a phone that backgrounds the tab or drops a frame will hit the same gaps.

## Online "Solo vs 7 bots": not playable today

- "Solo vs 7 bots" → "Play as guest" → "Finding runners · Queue position #1 · Calling the bots". After about 90 s it showed **"Can't join · Room #90 · Attempt 1 of 4 · Room failed: room 90 base-profiles failed on attempt 1: Devnet sponsorship limit reached. Retry after midnight UTC."** ([81-solo-joining](judge1/81-solo-joining.jpg), [82-solo-in](judge1/82-solo-in.jpg)).
- The title said "Server ready", and `/health` showed `queue:0, live:0`, both before and after.
- **The cause** is `Budget` in `backend/server/src/trust.ts:113-139`:
  - The per-IP cap is 0.05 SOL a day (`ipLimit = 50_000_000` lamports).
  - The server-wide cap is 0.5 SOL a day.
  - Everyone testing from this machine shares one IP, and that IP had used its day.
  - Hackathon judges often play from shared venue or office IPs, and a few rooms will exhaust a NAT'd IP. When that happens, the whole Solana half of the entry is dead until 00:00 UTC.
- **What I couldn't verify this round:** whether bots are fair online, whether a bot raids after the 90 s shield, whether a steal banks online, and the end screen.

## Round 16 fixes

| # | Round 16 fix | Now | Notes |
|---|---|---|---|
| 1 | Make stealing winnable | **Partly** | 1 of 4 banked, and that one was the owner-away "Scout" target. Both lesson defenders still tagged me: Sid partly because of my lag, and Andy about 3 s after the lift even with Juke. Larry tagged me with a lava wall between me and home. Juke works (`physics.ts:175`). The owner reaction is `0.6 s + 0.08 s/m beyond 8 m` (`tick.ts:245`), and in a lesson the owner is always within 8 m. |
| 2 | Something to defend and someone to tag | **Not seen** | `defenceAt` is 11:00 (`bots.ts:36`). I watched with my base open from about 11:40 to 14:30 game time, polling the HUD for "raiding", and no raid appeared. Online is untestable (fix 1). |
| 3 | Thin out the Crash and make it pay | **Partly** | The cadence is about 75–80 s: LIVE at 3:06, about 4:30, 5:58 and 7:14. That's fixed. Points still go only to riders. A Crash seen from home is a non-event: no lava in view, and the guide says nothing ([28-crash2](judge1/28-crash2.jpg), [32-crash3-home](judge1/32-crash3-home.jpg)). |
| 4 | The guide saves your bags | **Not observed** | I never saw the "home s / wave s" chip in Practice. Carrying across the street during the Crash LIVE, I got no "Climb" redirect, just "Run home" into the lava wall ([43](judge1/43-larry-result.jpg)). |
| 5 | Full pads promote | **Fixed** | Bench 2, "Pads full · Sell or Moonswap". |
| 6 | Send It reachable in Practice | **Mostly fixed** | The "Send It ready" chip appeared around 3:20. 5× and 2× both worked. History still resets after >3 s gaps (see above). |
| 7 | Show the payoff | **Partly** | HEIST BANKED has a banner and a float. Placing still keeps the camera on the runner ([05-place](judge1/05-place.jpg)). The Moonswap result is still a static card ([57](judge1/57-moonswap-result.jpg)). |
| 8 | Market visible in the world | **Partly** | Liquidation prices are precise to 8 decimals, which is fixed. I didn't notice any mood auras or badges in play. |
| 9 | Lesson raid and missing arrow | **Mostly fixed** | Lessons retry on a tag and advance on a bank. The arrow led me into rival lots. |
| 10 | End card and pausing | **Partly** | I couldn't see the end card (online blocked). Practice menus still don't pause: `step()` keeps ticking with empty input while a panel is open (`main.ts:472`). The Crash went 0:21 → 0:15 inside the Send It panel. |

## Top 10 fixes, ranked by impact

### 1. Online rooms die for a whole IP after a few rooms (S)

**Evidence:** [82-solo-in](judge1/82-solo-in.jpg). The limits are in `trust.ts:116-117,136-138`. The title still says "Server ready", the room took about 90 s to fail, and the error text is internal ("base-profiles failed on attempt 1").

**Change:**
- Expose the remaining budget for the caller's IP and for the whole server on `/health` or `/quota`. Grey out "Solo vs 7 bots" and "Play online" on the title with "Devnet rooms rest until 00:00 UTC · Practice is open" **before** queueing.
- Raise the per-IP cap to the server cap during judging, or key it per guest wallet plus IP with the existing 10-minute owner throttle.
- Change the copy to "Today's free devnet rooms are used up from this network. Practice is open; rooms reopen at 00:00 UTC (in 4 h 40 m)."

### 2. The telegraphed Practice bot raid never came (S)

**Evidence:** I polled the HUD for "raiding" for about 3 minutes of game time after `defenceAt` (`bots.ts:36`), with my base open and 5 eligible pads. I got nothing ([52-raid-incoming](judge1/52-raid-incoming.jpg)). `planDefence` (`bots.ts:126-160`) only picks bots that meet all of these:
- `b.d < 1`
- `!b.bag.length`
- not stunned
- `!incoming`

During a Crash, every bot is on a candle. Even when the raid does fire, `expires: s.t + 1200` drops it after 20 s.

**Change:**
- At `defenceAt`, pick the nearest bot regardless of `d` and route it to your lowest pad.
- Keep `s.defence` until the raid resolves: tagged, stolen or locked. Don't expire it.
- Fire it outside a Crash window (`s.wave.active === false`).
- Show a 5 s "Short Sally is coming for pad 2!" lead-in with an arrow.

This is the half of SaB's loop that CRASHO still never delivers to a new player.

### 3. One Airdrop beats every heist (M)

**Evidence:** At about 10:00, the free gift landed **BTC Laser Meatballs, Legendary, 600 Wen/s**, on pad 1 ([48-btc-meatballs](judge1/48-btc-meatballs.jpg)). At 15:00 came Nvidia Hot Plug Cheetah at 170 Wen/s. My stolen and grabbed creatures earn 6–9 Wen/s. That's a 100× gap. `gift()` gives everyone a 5% Legendary and 15% tier-2 roll every 5 minutes (`state.ts:494-503`, `tick.ts:287`).

Within about 6 minutes I'd bought floor 2 (46k) and floor 3 (303k). Upgrades read MAX ([59-floor3](judge1/59-floor3.jpg)), and stealing anything on the street became irrelevant.

**Change:** Make the Airdrop a **contested drop**. It falls on the street with a 10 s countdown and a beam, and everyone (bots included) races to grab it and carry it home, where it can be yoinked. That's grab → steal → defend around the best item. Failing that, cap the gift tier by Cycle, and send Legendaries only to the Crash winner.

### 4. Richest base, last place (S)

**Evidence:** I ended with 816 Wen/s and a 65k base value, but standings showed "#8 You · 1,699 pts" against bots at 2,447–4,584. Two bots had already cycled to R1 ([29-standings](judge1/29-standings.jpg) shows the same picture at 5 minutes). Points come from riding Crashes (+35), bags (+15) and tags (+80). None of that is visible when it happens, and Wen/s earns nothing.

**Change:**
- Toast every point source as it happens: "+35 · rode the Crash", "+80 · tag".
- Add a points line under the trophy ("Bots ride Crashes: +35 each").
- Include steals and income in points (for example +25 per banked steal, and +1 per 100 Wen/s at each Crash). Then the heist player isn't punished.

### 5. Raid targets are too far away, and there's no way to pick one (M)

**Evidence:**
- After the guide finishes, it only says "Pads full · Sell or Moonswap" or "Run to Green".
- Picking a base meant steering by screenshot.
- Andy's base was **276 m** from mine ([62-andy-in](judge1/62-andy-in.jpg)), which is an unwinnable run home.
- Only the neighbours (Sid, Larry across the street) are viable, and Larry's "♛ +25%" sign drew me into a cross-street run through the lava ([43](judge1/43-larry-result.jpg)).

**Change:**
- When pads aren't full, or a stealable item beats your weakest pad, the goal becomes "Raid <owner> · +X Wen/s · 18 m" for the best open base within about 40 m, with ETA-to-home shown.
- Tap a row in Standings to set the arrow.
- Put the richest-base crown target near the middle of the street.

### 6. Lesson defenders still tag the learner (S)

**Evidence:** Both lesson raids ended "Tagged! Bags returned." ([11-juke](judge1/11-juke.jpg), [13-steal2](judge1/13-steal2.jpg)). Andy tagged me about 3 s after the lift even though I left at once and Juked. `pursueAt` (`tick.ts:245`) gives a near owner only 0.6 s.

**Change:**
- For `s.lesson` raids, start the defender's pursuit only after the thief is 6 m from the pad, or put the defender's first target away from home.
- Keep the later, retry raids hard.
- The first lesson steal should bank. That's the "aha" SaB gives in minute one.

### 7. The Crash is a dead minute at home (S)

**Evidence:** At home during "Crash LIVE" I saw no lava and got no prompt ([28-crash2](judge1/28-crash2.jpg), [32-crash3-home](judge1/32-crash3-home.jpg)). The only Crash payoff is points for riding, and nothing tells you that.

**Change:**
- At T−10 s, the goal becomes "Ride the Crash · +35 pts · candle 9 m" with the payout shown.
- While a Crash is live, bots' bases are emptier, so show "Sid's base unguarded · 12 m" as the steal window.
- Then home becomes a choice, not a nap.

### 8. Camera hides the runner and the loot (M)

**Evidence:**
- Inside Sid's and Larry's lot the camera sits inside the wall, and the runner is invisible for several seconds ([35-sid-base](judge1/35-sid-base.jpg), [36-sid-pad](judge1/36-sid-pad.jpg)).
- The carried teapot fills the screen after a yoink ([42-yoink-larry](judge1/42-yoink-larry.jpg)).
- Scaffold beams cross the frame at home ([15-steal3](judge1/15-steal3.jpg)).
- A lamp post hides the pad ([08-at-pad](judge1/08-at-pad.jpg)).
- The camera presses against a wall at Andy's base ([61-andy](judge1/61-andy.jpg)).

**Change:**
- Spring-arm collision: shorten the boom and fade the occluders, using the same treatment for walls, posts and beams.
- Push the camera up and back by the height of the carried stack.

### 9. Practice menus don't pause, and Collect is never taught (S)

**Evidence:**
- `main.ts:472` feeds empty input but keeps ticking. The Crash went 0:21 → 0:15 and the Send It timer ran down while I read the card.
- Collect sat at 1,080–2,418 Wen several times until I found F ([15](judge1/15-steal3.jpg): "795 Wen · Collect 1,080"). The guide never mentions it.

**Change:**
- Pause Practice, or run it at 0.25×, while `ui.page` is set.
- Auto-bank Collect when you stand on your own stripe, or add a one-time lesson: "Press F / tap Collect".

### 10. Keep market history through short stalls, and animate the Moonswap (S)

**Evidence:** "Warming 60s" appeared three times mid-session ([61-andy](judge1/61-andy.jpg)), and Send It disappeared each time (`oracle.ts:121-123`, 3 s gap). The Moonswap result is a static card ([57](judge1/57-moonswap-result.jpg)).

**Change:**
- Tolerate gaps up to about 10 s when the previous and next quotes are from the same Pyth publish window, or poll in a Worker so render stalls don't create gaps.
- Moonswap: the three toys fly into the pot, a tier-colour spin, then a slam reveal. Show the placement pan on at least the first placement.

## Versus Steal a Brainrot

CRASHO's first minute now teaches SaB's whole loop faster than SaB does. On top of that it has a hazard (the Crash) and a real-market lever (Send It with an exact liquidation line, and liquidated creatures you can grab back) that SaB doesn't have.

It doesn't beat SaB's core loop yet, for three reasons:
1. **Defend never happens.**
2. **Steals bank mainly when the owner is away.**
3. **A free Airdrop out-earns every heist by 100×.**

The most dramatic thing in SaB is a steal, and here it's the gift box. Fixes 2, 3 and 6 make it a 7.5 offline. Fix 1 decides whether a judge ever sees the online half at all.
