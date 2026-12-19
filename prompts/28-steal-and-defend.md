# Round 17: make the heist loop land (gameplay 6 → 9)

The round-16 gameplay judge (`qa/round16/judge-1-gameplay.md`, read all of it and its screenshots) scored 6/10: the
guided start works, but **stealing never banks against bots, nobody ever raids you, and the Crash eats the clock**.
CRASHO must beat Steal a Brainrot's core loop (grab → place → earn → steal / defend) in a first session, in Practice
AND in the online "Solo vs 7 bots" room. Fix its top fixes 1–6 and 9, in both modes wherever the mode has the mechanic.

You may edit `game/`, `backend/server/src` (bots) and `backend/programs/crasho/src` (rules). Claude reviews, commits
and deploys; you never deploy the program or the server. Owner rules: keep fonts, logo, Mertpooh, title, buttons,
modals, lobby, art, and everything rounds 14–16a added (guide, camera boom, podium, ticker/pill, chips, account-derived
toasts in `game/src/online/derive.ts`). The game must stay honest: no fake wins, no hidden hand-outs — difficulty
comes from bot behaviour and timers, never from faking results.

## Do

1. **Stealing is winnable** (judge #1). Bot defenders react late (≈0.6 s + 0.08 s/m beyond 8 m) instead of a perfect
   lead-pursuit intercept (`backend/server/src/bots.ts` ~199-203 and the Practice bot AI in `game/src/game`); a
   once-per-raid short "Juke!" dash for a loaded thief (Space / a touch button, shown only while carrying loot); bots
   don't camp beside their own pads all the time. Aim: a new player who follows the guide banks a steal in their first
   or second clean raid. The lesson raid and the online first-raid goal target a pad whose owner is away (> 15 m).
2. **Something to defend** (judge #2). Practice: ~60 s after the shield ends, one telegraphed bot raid on your pad
   ("Short Sally is raiding pad 2! Tag her!", arrow, tag pays the real tag reward with a moment). Online Solo vs bots:
   the player shield must not outlast a 5-minute room — in bot rooms cap it at ~90 s (keep the long shield in PvP),
   and the bot squad sends one raid at your pads at ~2:00 that you can see coming. If this needs a program change
   (`logic.rs` `PLAYER_SHIELD_MS`, room mode), make it with tests.
3. **The Crash is an event, not the weather** (judge #3). Crash cadence ~80 s in Practice and Solo vs bots (keep 48 s
   where it is a deliberate intense mode, e.g. Mega or high volatility, and PvP if you think it plays better — say
   which). Make riding it out pay: points/Wen for runners on a candle when the wave passes, shown on the end card
   honestly ("+N per Crash ridden out"). Loaded bots can get washed sometimes; their dropped toys become grabbable.
   Program constants change → `cargo test` in `backend/programs/crasho` must pass.
4. **The guide saves your bags** (judge #4): when carrying, compare run-time-home with the wave ETA; switch early to
   "You won't make it. Climb, then home" with a "home 9.6 s / wave 7.0 s" chip.
5. **Pads promote** (judge #5): a better arrival swaps out the weakest pad ("Promoted! +X Wen/s", undo), and with full
   pads the goal becomes Sell / Moonswap / build the next floor instead of "Run to Green".
6. **Send It unlocks** (judge #6): the Practice oracle marks gaps instead of wiping history, doesn't wipe on a host
   switch, and "Live · 1m" only shows when there really is a minute of history; a "Send It ready" chip when it unlocks.
7. **Lesson raid** (judge #9): advances on a banked steal, not on lifting; the arrow routes through a rival lot's door.

## Proof

- Before/after evidence in `qa/round17/` with a `PLAYTEST.md`: a scripted fresh-profile Practice run that follows the
  guide and shows (a) a banked steal within the first two raids, (b) a bot raid on your pad that you tag, (c) the Crash
  cadence measured (seconds between sirens, % of clock with a Crash live), (d) a promotion, (e) Send It unlocking.
- One hosted online "Solo vs 7 bots" room only if you changed nothing that needs a server or program deploy; otherwise
  run the server locally against devnet is NOT allowed (keys) — instead unit-test the bot and rule changes and say
  plainly what needs Claude's deploy to prove live.
- `cargo test` (program), `npm test` + `npx tsc --noEmit -p .` (backend), `npx tsc --noEmit`, `npm test`,
  `npm run build` (game) pass. Don't commit or deploy. Stop every process and browser you start.
