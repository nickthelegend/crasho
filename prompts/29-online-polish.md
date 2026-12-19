# Round 18: online room at Practice polish (UI 7.5 → 9)

The round-16 UI judge (`qa/round16/judge-3-ui.md`, read all of it and its screenshots in `qa/round16/judge3/`) scored
7.5/10. A MagicBlock judge plays the **online room**, and it is the weakest part. Fix its top 10, plus the gameplay
judge's #7 (payoff moments) and #8 (market visible in the world) from `qa/round16/judge-1-gameplay.md`.

You may edit `game/` only. Owner rules: keep fonts, logo, Mertpooh, title, buttons, modals, lobby, art and everything
rounds 14–17 added; polish within the existing look, never restyle it. Show only real data.

## Do

1. **Online Collection and Your base use the Practice components** (UI #1): art tiles with names and tier chips,
   greyscale silhouettes for undiscovered (fed by the real discovered bits), the Practice-style base / upgrades layout,
   clear disabled states ("Need N more"), m:ss timers, logos `object-fit: contain`.
2. **One market truth** (UI #2): the online Live market panel and the ticker come from one function and the same
   three states as Practice (warming with time left / price + coloured % chip / closed only for equities and metals
   off hours). No "↗ ↗"; 44 px rows.
3. **Phone Crash alarm** (UI #3): under 475 px it replaces the goal row instead of stacking; one line.
4. **One centre toast lane** (UI #4): toasts queue below the alarm; 3D floating labels fade where they overlap.
5. **Phone price pill shows the move** (UI #5) coloured up/down, "warming" while unknown.
6. **Podium finale** (UI #6): runner faces on the tiles, #1 raised, a Mertpooh reaction by outcome using existing
   art, one data-driven "next time" tip from the player's real stats, 44 px rows.
7. **Practice economy CTAs** (UI #7), **title at 375×667** shows both heroes (UI #8, layout only) and the footnote
   reads "Solana devnet · no real money", **leaderboard rows** 44 px with a pinned You row (UI #9), **a11y** focus
   into dialogs, Tab trap, focus ring contrast, pinch zoom allowed, no "…" price (UI #10).
8. **Payoff moments** (gameplay #7): on place, a 1 s pan to the pad with the toy dropping in and a rolling
   "+N Wen/s" (first 3 placements, both modes); Moonswap / Airdrop reveal with a short spin then slam; fade foliage
   and beams that cross the camera boom.
9. **Market in the world** (gameplay #8): a green/red aura and "1.5×" / "0.7×" badge on pad and street labels when
   that coin's mood is active; a toast when one of your coins pumps; "Hot <coin>" on the income goal; liquidation
   prices with enough decimals to differ from entry.

## Proof

- Before/after screenshots at 1440×900, 390×844 and 375×667 in `qa/round18/` with `SCREENS.md`: Practice HUD, every
  Practice panel touched, title at 375, and one hosted online "Solo vs 7 bots" room
  (`VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io`, production build served locally; wait for
  `"live":0,"queue":0` on /health first) through Collection, Your base, Live market, the Crash alarm on phone, and the
  podium. Overflow check on every screen; list any tap target under 44 px that remains.
- `npx tsc --noEmit`, `npm test`, `npm run build` in `game/` pass. Don't commit or deploy. Stop every process you start.
