# Round 15: put the market back on screen

Round 14 (commit ca2f7b2) made the first minute far better. But its shared HUD dropped things the owner wants kept, and
one of them is the point of the whole game: CRASHO is a MagicBlock "Play the Market" entry, and the live oracle prices
are what make it a market game. Bring them back without losing anything round 14 added.

You may edit `game/` only. Owner rules still hold: keep fonts, logo, Mertpooh, title, buttons, modals, lobby and art.
"Keep buttons" includes HUD buttons: round 14 removed several; restore them.

## What to restore (Practice and online)

Compare against `qa/round14/before/1440-practice.jpg` (old Practice HUD) and `qa/round13/judge3/d-23-online-hud.png`
(old online HUD) with `qa/round14/after/1440-skip.jpg` and `qa/round14/hosted/1440-hud.jpg` (now).

1. **Live price ticker, desktop (≥ 900 px wide).** The bottom strip of real oracle prices (`#ticker` in Practice; online
   `#net-ticker` is currently hidden by `ui/round14.css`). Coins of the brainrots on your own pads first, with the coin
   icon, price, the 1-minute move coloured up/down, and "market closed" for stocks and metals off hours. Click opens the
   Market panel. Same component in Practice and online.
2. **Phone (< 900 px).** No full strip (it would collide with the joystick). Add one compact price pill inside the top
   HUD (the coin of your best pad, cycling every 4 s through your pads' coins; tap opens Market). The top HUD must stay
   at or under 15% of the screen height at 390 × 844: measure and report it.
3. **Rank chip** (`#n/8 · points`, trophy icon, opens the scores) top right, both modes.
4. **Airdrop countdown chip** (gift icon), both modes, where the mode has an Airdrop.
5. **Desktop shortcuts:** Collection, Pawn Shop (Practice) / Prices (online) and the recenter compass, as before; Auto
   toggle in Practice; a visible sound toggle. On phones they stay in the menu sheet.
6. **The guided first minute may hide 1–5** while it is running, but everything returns the moment the guide finishes
   or is skipped, and on every later run. Never hide them for returning players.

## Keep

Everything else from round 14: the guide, the scripted Crash, the camera boom, the results podium, celebrations, touch
settings, the shared HUD language and the phone HUD budget.

## Proof

- Before/after screenshots at 1440 × 900 and 390 × 844: Practice guided, Practice after skip, Practice returning
  player, and one hosted online solo room (`VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io`, production
  build served locally) with the ticker showing real prices. Save them in `qa/round15/` with a `SCREENS.md` table.
- The measured phone top-HUD height in both modes.
- Game `npx tsc --noEmit`, `npm test` and `npm run build` pass; add a test that the ticker lists your pads' coins first.
- Don't commit or deploy. Stop every process you start.
