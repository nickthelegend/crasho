ROUND 7c (Nick): #42 (Legendary) becomes the real "Toly Bot" meme, the same way #15 became Mertpooh. You are Astra 6.3.
PORTRAIT ONLY, exactly like round 7b (prompts/11-mertpooh.md).

The meme: Anatoly Yakovenko (Solana co-founder) as a robot: his own bald head with a short salt-and-pepper beard and
tired, heavy-lidded eyes, on a retro 1950s tin-toy robot body. Riveted silver box torso, a red bulb antenna on top of
his bald head, ribbed accordion arms, C-shaped claw hands, stiff cylinder legs mid-stride. The joke: Toly never sleeps,
he is a machine.

Already done by Claude (don't redo): name "Toly Bot", slug `toly-bot`, look + line ("Sleep mode not found.") updated
in ROSTER.md, CHARACTERS.md, catalog.ts, cast.ts, FINAL-ROSTER.md, art/logo/README.md, catalog.rs comment.

Do:
1. Rename art/logo/creature-42-anatoly-toyakovenko.png -> creature-42-toly-bot.png (plus the composited png and the
   game/public/art webp), then generate a NEW 1024x1024 transparent portrait with the built-in image tool, in the
   round 6 style block from art/logo/prompts.md (glossy designer-vinyl toy, same lighting, EMPTY enamel medallion disc):
   - bald shiny head, short salt-and-pepper beard, tired deadpan stare, a red bulb antenna; affectionate caricature,
     never photoreal, never mocking
   - silver tin robot body with rivets, a small chest screen glowing "400ms"-style green bars (no readable text), a
     wind-up key in his back, ribbed arms, claw hands, one claw holding a tiny steaming coffee mug
   - power-walking along a glowing purple-to-teal fibre-optic cable (Legendary: make it the best-looking of the cast)
   - the EMPTY medallion disc sits on the torso where the meme has its red button
   - no text, no logos
   If the tool refuses the likeness, keep the bald head + beard + robot body and say so.
2. Replace the `## creature-42-anatoly-toyakovenko.png` section of art/logo/prompts.md with the new prompt.
3. Measure the disc; update its row in art/logo/README.md and `medal` for Toly Bot in game/src/game/cast.ts.
4. composite-logos.py for #42, rebuild game/public/art/creature-42-toly-bot.webp as in round 6.
5. `npm run build` + `npm test` in game/.

Do NOT edit game/src/render/* (Claude builds the 3D model), nothing under backend/, no deploy, never touch .keys,
do not commit, stop every process you start.
Final answer: file paths, medal numbers, any refusal.
