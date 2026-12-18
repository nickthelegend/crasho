ROUND 7 (Nick): three Solana-family brainrots + the round 6 leftovers. You are Astra 6.3.

The roster stays at 64 (the program's discovered mask is a u64), so the three new brainrots REPLACE three SOL slots.
Coin and tier stay the same, so backend/programs/crasho/src/catalog.rs changes in comments only (no redeploy):

| Slot | Replaces | Tier | New name | Look | Catchphrase |
|---|---|---|---|---|---|
| 15 | SOL Tippo Hippo | Rare | Mertpoh | Mert, CEO of Helius, as a chubby glossy vinyl toy: thick dark beard, black hoodie with a glowing orange sun on the chest, typing replies on six phones at once (one per hand, two in his teeth), a tiny server rack backpack humming | "Replied to you. And you. And you." |
| 42 | SOL Flash Fry Chicken | Legendary | Anatoly Toyakovenko | Anatoly, Solana co-founder, as a collectible action-figure toy: shaved head, beard, Solana-gradient tracksuit, sprinting so fast along a glowing fibre-optic cable that his shoes leave a light trail, a little stopwatch reading 400ms | "Increase bandwidth. Reduce latency." |
| 57 | Solana Sunburn Sundae | Whale | MagicBlock Poof Cube | A glossy black-and-violet cube wizard in a tiny pointed hat with a wand; ghostly translucent copies of itself pop out (the ephemeral rollups), race around, then POOF back into it with a sparkle | "Now you see it. Now it's committed." |

Both people are public crypto founders. Keep it an affectionate toy caricature (big head, chunky toy proportions, the
same glossy toy style as the other 63), never photoreal, never mocking, nothing sexual. If the image tool refuses a
likeness, make the character recognisable through props, beard, hair, outfit and colours instead of the face, and say so.
MagicBlock: use the coin medallion like every other brainrot (SOL); no MagicBlock wordmark text in the art.

Do for the three:
- Portraits exactly like round 6 (art/logo/prompts.md style block, EMPTY medallion disc, slug = new name, medallion
  table in art/logo/README.md, composite-logos.py, game/public/art webp). Update ROSTER.md, CHARACTERS.md,
  backend/sdk/src/catalog.ts, game/src/game/cast.ts, judge/FINAL-ROSTER.md, catalog.rs comments
  (via backend/scripts/gen-catalog.py; numbers must stay byte-identical - check with git diff).
- New 3D models in toys.ts/parts.ts matching the portraits, each performing its gag as an idle (Mert typing on six
  phones with reply bubbles popping, Toly sprinting in place leaving a light trail, the cube spawning and poofing its
  ghost copies), plus pump/dump reactions. Same LOD budget.

Round 6 leftovers (fix these too):
- #13 Litecoin Diet Soda portrait: the sad silver can must be the hero, big and in front; the gold can small and far
  behind, half out of frame. Then match its 3D model.
- #39 Solana Lasagna Lambo 3D model lost its lasagna: rebuild it with visible pasta layers, sauce and cheese dripping
  from the wheels, like the portrait. It's the judges' favourite; make it the best model in the game.
- #64 SOL Number Go Up God uses a hamster, which #59 already is: swap the hidden pump worker for a tiny sweating
  bull calf (portrait + 3D).

QA: regenerate judge/v8-sheet-1..4.jpg and judge/v8-3d-1..4.jpg, look at every changed pair. `npm run build` + `npm test`
in game/, `npx tsc --noEmit -p .` + `npm test` in backend/. No edits under backend/programs except catalog.rs comments,
no deploy, never touch .keys, do not commit, stop every process you start.

Final answer: what changed, links to the changed portraits and the 3D sheets, honest gaps (including any refusal).
