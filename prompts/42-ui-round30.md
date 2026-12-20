# Round 30A: UI and game feel 7.3 → 9/10

Judge 1 scored the live build (HEAD 79909cb) **7.3/10**: qa/round29/judge-1-ui.md (read all of it and its screenshots
in qa/round29/judge1/). Fix its top 10, in order. Also, client side only:
- MagicBlock judge (qa/round29/judge-3-magicblock.md) #3 verify both rewards in the browser (derive the award PDA,
  check owner/room/consumed bits from chain, ✓ only after decoding), #5 a local, token-free "Export attestation" of the
  raw quote + nonce + fields (attest.ts), #6 use the indexed proof (/proof/<room>) in the results proof view too, #7
  keep the decisive actions (Place, Grab, Steal) in the action list instead of evicting them; show who won the drop.
- Money judge (qa/round29/judge-4-money.md) #9 a "Rematch" on results for a booked/PvP crew (same invite).
- Claude: a lamp-post ball covers part of the "BASE 03" sign (qa/round28a/after/d-busy.webp); no street prop may cover
  a sign or a pad at 1440 and 390.

Keep round 26 rules: Free Fire corner HUD, play HUD ≤ 12 words, every modal ≤ 25 words (tests stay green), fonts,
logo, Mertpooh, art, palette. Never fake a result.

## Files you own (a parallel session owns everything else)
game/src/{ui,render,game,market}/**, game/src/main.ts, game/src/online/{ui,match,home,arena,index,rules,sheet,proof,
attest}.ts, game CSS, game/public/** except replay data, game/tests for these. Do NOT edit backend/**,
game/src/replay/**, game/src/online/{network,rescue,sponsor,history,magicblock,booking,bookingInvite}.ts. If you need
a new server field, read it defensively (absent → current behaviour) and list it in your REPORT for the other session.

## Checks
game: `npx tsc --noEmit`, `npm test`, `npm run build`; word-budget tests; before/after screenshots 1440x900 + 390x844
for each fix in qa/round30a/ (≤ 5 MB) + REPORT.md table fix → change → evidence. No deploy, no commit, no keys, no
devnet transactions beyond a guest room (wait for "live":0 in /health first). Stop every process you start.
