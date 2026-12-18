NOTE FROM THE TEAM (do these first, then the polish pass below):
1. The roster is now 64 brainrots in 8 tiers (ROSTER.md, which wins over CHARACTERS.md on tiers and $/s) on 33 live
   feeds (FEEDS.md). Generate the 48 new portraits with your image tool in exactly the same style as the first 16
   (art/concept/creature-NN-name.png, transparent 1024x1024), make a contact sheet, regenerate any that are off-style.
2. Add all 64 to the game: tiers, spawn rules (Whale only in Mega Crash or by Moonswap, Insider at secret spots with
   "???" silhouettes, Genesis only in "Dev is doing something" hour or a +/-5% real SOL day), Collection book with 8
   tier tabs, all 33 feeds with "market closed" tags for stocks and metals. Build the 3D models from a reusable
   parametric part kit (bodies, eyes, mouths, limbs, props) so each brainrot matches its portrait without hand-making
   64 meshes; give the Mythic, Whale, Insider and Genesis ones bespoke flourishes.
3. Read EARNING.md. In this build everything is still play money, but add the "hold it to own it" timer on every
   placed brainrot (it restarts when stolen; when it finishes the brainrot shows an "Owned" badge and becomes
   steal-proof), a season points board, and a bounty on the richest base. Label: "Owned = practice. Real ownership
   comes later." No wallet, no real money, no token.

Play CRASHO again end to end for 10 minutes of game time in a headless browser, at 1440x900 and at 390x844, and
review it like a harsh Astra Games judge: is it beautiful, is it funny, is it instantly understandable, is it
addictive? Save screenshots to qa/round2/.

Then fix the five biggest problems you find, in order of impact (performance, readability of the wave and high
ground, feel of running and grabbing, the economy curve to the first rebirth, mobile controls are the usual
suspects). Re-test, confirm `npm run build` passes with no errors and no console errors, and write qa/REPORT.md
with before/after screenshots, the fps you measured, and what is still weak.
