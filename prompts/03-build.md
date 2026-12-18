NOTE FROM THE TEAM (do this first, it overrides anything earlier): the game name stays CRASHO (one word), but the
creatures, the host and the bots now have funny multi-word names. Re-read CHARACTERS.md. Rename the art files to the new
names (creature-01-solablast.png -> creature-01-wenny-lambo.png, ... creature-16-crashking.png ->
creature-16-candle-king-of-crash.png, nana.png -> nana-margin-call.png; keep the images, update art/concept/prompts.md and
ART_DIRECTION.md), and update GAME_DESIGN.md to the new names. Then build.

Now build the complete game in ./game (create it; keep all code there), following GAME_DESIGN.md and art/ART_DIRECTION.md exactly.

Do not ask me questions. Make creative decisions independently. Build, run, test and fix the game before finishing.
Treat this as a flagship demonstration of what you can build autonomously.

Requirements:
- Vite + TypeScript + Three.js. `npm install && npm run dev` runs it; `npm run build` makes a static site.
- Real 3D geometry everywhere. Build every creature in 3D from primitives, lathe, extrude and tube geometry in the
  glossy toy style of its concept portrait (use the portraits as the 2D icons in the Collezione, the Pawn Shop and HUD).
  No flat billboards for creatures in the world, no generic cubes, no placeholder assets.
- The live market exactly as BRIEF.md says: MagicBlock oracle accounts via `getMultipleAccounts`, decoded
  correctly (positive stored exponent = 10^-exponent), once per second, with the fallback endpoint, the ticker, moods
  and wave scaling. Write a unit test for the decoder using a real account captured from the endpoint. If prices
  cannot be fetched, show the "Mercato chiuso" banner; never invent prices.
- All systems from the design: 8 bases, 7 bots, five zones, the Rug Vault door, carrying, waves with high ground, income, yoink, tag-to-recover, Locky Lock,
  moods, upgrades, rebirth, the Pawn Shop sell and trade-up, gifts, score, leaderboards (localStorage), skins, Collezione,
  autopilot, save/load (localStorage), settings (volume, quality, reduced motion).
- Controls: WASD/arrows + space + E on desktop; on-screen joystick, jump and grab buttons on phones (390 px wide).
- Cinematic polish: the title-screen flythrough, wave warning siren and camera shake, slow motion when you are caught,
  coin fountains on income, a confetti rebirth sequence with Nana shouting "NEXT CYCLE!".
- Synthesised WebAudio music and SFX per the design; a mute button.
- Labels: "Practice mode: no real money" on the title screen and in settings. Every ECONOMY.md system and the share cards from BUSINESS.md "Hooks" must work.
- No console errors. 60 fps target on a 2021 MacBook Air; a "low" quality preset for phones.

When it runs, play it yourself in a headless browser (Playwright): start a game, run into the Green zone, grab a creature,
survive a wave on high ground, place it, earn, use Send It and get liquidated, buy an upgrade, yoink from a bot base, get yoinked and chase the thief, lock your base, sell at the Pawn Shop, Swap Swap, and screenshot each step into qa/. Fix whatever is
broken or ugly. Finish with a README.md (how to run, controls, systems, the live-oracle note, credits:
"Built with GPT-6.3 Astra").
