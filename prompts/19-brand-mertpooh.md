ROUND 9: WIRE THE FINAL LOGO (Nick is asleep; work autonomously). You are Astra 6.3, worktree projects/scappa-v2.

Nick rejected every mascot (snail, grandma Nana, Crash Bear, the A-D sheet) and approved ONE logo:
art/logo-final/logo.png (Mertpooh, our #15 brainrot, peeking over a glossy green C-R-A-S + red H-O wordmark),
art/logo-final/wordmark.png (word only) and art/logo-final/icon.png (Mertpooh peeking over the red O).
The Crash Bear must disappear from the game's branding.

1. Brand files in game/public/brand/: regenerate logo.webp (from logo.png), wordmark.webp, icon.png, apple.png (180,
   on a dark #120B1E rounded square so it isn't transparent), favicon-16/32/48/64.png (from icon.png; at 16/32 use the
   red O + Mertpooh's head crop if the full icon turns to mush, check by eye). Delete surfer.webp and every reference.
2. Remove the Crash Bear: game/src/render/crashBear.ts and its uses in render/town.ts and render/candles.ts (the
   lava wave is already a bear-candle wave; it needs no rider; keep the wave itself exactly as is), the HUD face
   (ui/hud.ts:~247) and the siren icon (online/ui.ts:~293) become Mertpooh's icon crop; alt texts say "Mertpooh".
   index.html loader: logo.webp only (no surfer curl), same dark background.
3. Opening animation (game/src/opening.ts): rebuild around the new logo. The wordmark slams in: green C-R-A-S rise
   one by one like candles stepping up, then H-O drop in red with a small lava splash; Mertpooh pops up from behind
   the S-H join, grips the letters, deadpan slow blink, his phone buzzes once. Idle: subtle breathing + occasional
   blink + phone buzz. Keep the existing attract wave / camera dive / matchmaking steps and the reduced-motion path
   (static logo). Must look premium, no jank, 60 fps target, correct at 375 px (no overflow) and 1440 px.
4. Tests: update the title test so it waits for the new brand art; `cd game && npm run build && npm test`.
   Screenshots (dev server on port 4185, stop it after) of the opening at 1440x900 and 390x844, at 3 moments
   (slam-in, Mertpooh peek, idle), saved to qa/round9/. Look at them; fix anything off.

Do NOT edit backend/, art/, nothing under .keys, no deploy, do not commit. Stop every process you start.
Final answer: files changed, screenshot links, honest gaps.
