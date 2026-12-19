# Round 28A: UI and game feel to 9/10

Judge 1 scored the live build (HEAD 712d5f8) **6.8/10**: qa/round27/judge-1-ui.md (read all of it and its screenshots
in qa/round27/judge1/). Fix its top 10, in order. Also from the other judges (UI side only):
- MagicBlock judge #2 (qa/round27/judge-3-magicblock.md): proof panel readable on a phone - each row a visible verb +
  layer + link name, no truncated hover-only labels; fix the 33 logo 404s under /replay/art/logos/.
- MagicBlock judge #5 (display side): only show a ✓ for a fact the client decoded (reuse game/src/replay/receipts.ts);
  saved links without decoding get a link icon, not a check.
- MagicBlock judge #6 (display side): TEE ✓ opens Details with validator, both delegation addresses, measurement, time.
- Money judge #8 (qa/round27/judge-4-money.md): labels "Game Wen", "Week points", "Devnet WEN · no cash value";
  "Guest · this browser only" by claims.
- Claude's own: your base is cramped (creatures overlap on pads, qa/round26/d-busy.jpg) - pads in a base ≥ 3.5 m apart
  centre to centre, creatures never intersect; every base sign fits (no "BASE 0" clipping) at 1440 and 390 px.
- Results screen: show human placement and what earned the prize (score, deliveries), not just "+5 WEN ✓".

Keep round 26's rules: Free Fire corner HUD, play HUD ≤ 12 words, every modal ≤ 25 words (tests must stay green),
fonts, logo, Mertpooh, art, palette. Free Fire is a layout reference only.

## Files you own (a parallel session owns everything else - do not edit other files)
game/src/{ui,render,game,market}/**, game/src/main.ts, game/src/online/{ui,match,home,arena,index,rules,sheet,proof,
attest}.ts, game CSS, game/public/** except replay data, game/tests for these. Do NOT edit backend/**, game/src/replay/**,
game/src/online/{network,rescue,sponsor,history,magicblock,booking}.ts.
Contract with the other session: it creates game/src/online/booking.ts exporting `openBooking(): void` (a "Host a heist"
sponsor booking sheet). Add a "Host a heist" entry under Coin Wars / Leaderboard on the title that calls
`import('./online/booking').then(m => m.openBooking())`; if the file is missing when you build, guard the import so the
build still passes (dynamic import with a catch that hides the button).

## Checks
game: `npx tsc --noEmit`, `npm test`, `npm run build`; word-budget tests; screenshots 1440x900 + 390x844 of every
screen the judge flagged, before/after for each of the 10 fixes, in qa/round28a/ (≤ 5 MB) + REPORT.md with a table
fix → change → evidence. No deploy, no commit, no keys, no devnet transactions beyond a guest room. Stop every process.
