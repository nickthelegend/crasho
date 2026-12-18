ROUND 7b (Nick): #15 is the real "Mertpooh" meme, not a phone robot. You are Astra 6.3. PORTRAIT ONLY.

The meme: Mert (Helius CEO) drawn as Winnie-the-Pooh: his own bald head with a thick dark beard and a flat, unimpressed
heavy-lidded stare, on a chubby yellow bear body (round yellow belly, stubby yellow arms and legs, no bear ears on his
head) wearing a too-small red crop T-shirt that stops above the belly. That contrast (deadpan bearded man, cuddly honey
bear body) is the whole joke.

Already done by Claude (don't redo): name is now "Mertpooh", slug `mertpooh`, look + line ("Silly old bear market.")
updated in ROSTER.md, CHARACTERS.md, catalog.ts, cast.ts, FINAL-ROSTER.md, art/logo/README.md, catalog.rs comment.

Do:
1. `git mv` art/logo/creature-15-mertpoh.png -> creature-15-mertpooh.png (and the composited + game/public/art webp
   equivalents), then generate a NEW 1024x1024 transparent portrait with the built-in image tool in exactly the round 6
   style block from art/logo/prompts.md (glossy designer-vinyl toy, same lighting, EMPTY enamel medallion disc):
   - bald shiny head, thick dark beard, deadpan heavy-lidded eyes, slight frown; a caricature of Mert, affectionate,
     never photoreal, never mocking
   - chubby yellow honey-bear body, round belly, stubby limbs, red crop tee too small for him
   - one paw honey-sticky, thumbing a reply on a phone; under the other arm a clay honey pot overflowing with glowing
     purple-to-teal honey (Solana colours), a drip running down
   - the EMPTY medallion disc sits on the red tee's chest
   - no text, no Disney styling, no Pooh logo; it reads as "Mert as the Pooh meme" through the body + tee + honey
   If the tool refuses the likeness, keep the bald head + beard + body + tee and say so.
2. Replace the `## creature-15-mertpoh.png` section of art/logo/prompts.md with the new prompt (heading renamed).
3. Measure the disc; update its row in art/logo/README.md and `medal` for Mertpooh in game/src/game/cast.ts.
4. Run scripts/composite-logos.py for #15 and rebuild game/public/art/creature-15-mertpooh.webp the same way as round 6.
5. `npm run build` + `npm test` in game/.

Do NOT edit game/src/render/* (Claude is rebuilding the 3D model), nothing under backend/, no deploy, never touch
.keys, do not commit, stop every process you start.
Final answer: file paths, the medal numbers, any refusal.
