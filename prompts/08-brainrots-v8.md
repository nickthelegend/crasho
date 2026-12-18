ROUND 6: FUNNY-AF BRAINROTS + ALL 64 3D MODELS REBUILT (Nick). You are Astra 6.3.

Two judges (a fresh Claude and you, in a separate read-only session) scored every brainrot. The merged verdict and the
final roster are in judge/FINAL-ROSTER.md (source of truth, replaces ROSTER.md content for names, looks and
catchphrases; coins, tiers and $/s are unchanged unless the file says so). Status column: KEEP, LINE (catchphrase only), RENAME, REDRAW, NEW. #26 is kept on purpose (its repeat with #54 is gone).

PART A - portraits: every NEW and REDRAW row (45), plus the RENAME rows that list a new Look (#48 Count Ethcula: add fangs; #50: gavels down + confetti folder). KEEP/LINE/other RENAME rows keep their portrait.
- Generate each new portrait with your built-in image generation exactly like the existing set: read
  art/logo/prompts.md for the shared style block and the EMPTY enamel medallion disc rule (the game composites the coin
  logo onto it), 1024x1024 transparent, one clear visual gag readable at 48 px. Append the prompts to
  art/logo/prompts.md, replace art/logo/creature-NN-*.png (keep the NN-slug filename scheme; if the slug changes, rename
  and update every reference), measure the medallion centre/radius and update the table in art/logo/README.md,
  run composite-logos.py to rebuild art/logo-composited and game/public/art webp files the same way as before.
- Keep each portrait's filename slug in step with its new name (creature-NN-<slug>); update every reference.
- Update ROSTER.md (bump to v8 and keep its tier ladder and feed notes), CHARACTERS.md (cast table), backend/sdk/src/catalog.ts and game/src/game/cast.ts with the final
  names/looks/catchphrases. backend/programs/crasho/src/catalog.rs: comments only, never change numbers.
- Make labelled contact sheets judge/v8-sheet-1..4.jpg (portrait, name, coin, tier) and look at them; regenerate any
  portrait with text, a cut-off subject, a cast shadow, a wrong medallion or a joke that doesn't read small.

PART B - rebuild ALL 64 in-game 3D models (game/src/render/toys.ts, parts.ts, kit.ts, acting.ts, medals.ts):
- Every model must match its FINAL portrait: same silhouette, colours, props and the same visual gag, as a chunky
  glossy toy in three.js (MeshPhysical/clearcoat where it reads well, baked geometry, the coin medallion where the
  portrait has it). A player who saw the portrait must recognise the 3D toy instantly at gameplay distance.
- Each model gets an idle animation that PERFORMS its gag (toast lights its corner and cheers, llama wobbles on stilts,
  loading bar ticks 86->87->87, burrito pops a smaller burrito...), plus its pump (price up) and dump (price down)
  reactions from the roster. Keep the existing acting hooks and the carry pose.
- Budget: keep per-model triangles and draw calls within the current LOD system (lod.ts); 64 models on screen must not
  drop frame rate versus now. Measure before/after in the same headless setup and report it.
- QA: render every model in the collection view, screenshot a turntable still of all 64 and make
  judge/v8-3d-1..4.jpg sheets with the 3D render NEXT TO its portrait. Look at each pair and fix mismatches.

Rules: no edits under backend/programs except catalog.rs comments, never deploy, never touch .keys, do not commit,
stop every process you start. `npm run build` and `npm test` in game/ and `npx tsc --noEmit -p .` plus `npm test` in
backend/ must pass. No console errors.

Final answer: what changed, links to the v8 portrait sheets and the 3D side-by-side sheets, the frame-rate numbers,
honest gaps.
