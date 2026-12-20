# Round 32A: UI and game feel 7.9 → 9/10

Judge 1 scored the live build (HEAD 0bf94f0) **7.9/10**: qa/round31/judge-1-ui.md (read all of it and its screenshots
in qa/round31/judge1/). Fix its top 10, in order. Also, client side only:
- MagicBlock judge (qa/round31/judge-3-magicblock.md) #1 the first Results proof must be as good as replay: wait for /
  poll the indexed proof (/proof/<room>) with a visible "indexing" state instead of a 600-transaction fallback that
  loses the Bell and wave links; #2 (= on-chain judge #5) re-verify partially confirmed awards until both the score
  and the WEN payment are final (never cache an incomplete result; poll past three minutes with a clear pending
  state); #5 show the TEE attestation status (pending / verified / failed) before the first move, not 23 s into play;
  #10 link the correct board (Solo Week vs competitive Week) and its read source.
- On-chain judge (qa/round31/judge-2-onchain.md) #6 show the weekly credit the program actually granted (decoded from
  chain), separate from match points.
- If the chain session adds a permissionless WEN reserve claim (MagicBlock #8 / on-chain #4), the Results card shows
  the unlock time, pending amount and a Claim button; read the new fields defensively (absent → current behaviour).

Keep round 26 rules: Free Fire corner HUD, play HUD ≤ 12 words, every modal ≤ 25 words (tests stay green), fonts,
logo, Mertpooh, art, palette. Never fake a result.

## Files you own (a parallel session owns everything else)
game/src/{ui,render,game,market}/**, game/src/main.ts, game/src/online/{ui,match,home,arena,index,rules,sheet,proof,
attest}.ts, game CSS, game/public/** except replay data, game/tests for these. Do NOT edit backend/**,
game/src/replay/**, game/src/online/{network,rescue,sponsor,history,magicblock,booking,bookingInvite}.ts. If you need
a new server field, read it defensively (absent → current behaviour) and list it in your REPORT for the other session.

## Checks
game: `npx tsc --noEmit`, `npm test`, `npm run build`; word-budget tests; before/after screenshots 1440x900 + 390x844
for each fix in qa/round32a/ (≤ 5 MB, JPEG) + REPORT.md table fix → change → evidence. No deploy, no commit, no keys,
no devnet transactions beyond a guest room (wait for "live":0 in /health first). Stop every process you start.
