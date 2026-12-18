ROUND 4: 3-FLOOR HOMES, THE BEAR-CANDLE LAVA WAVE, GREEN-CANDLE ROOFS

The program on devnet was upgraded (read the diff: `git log -3 -p -- backend/programs backend/sdk`). It fixes the
settlement timeout you hit in round 3 (the room now goes home alone at the bell, the avatars follow in two groups of
four via `release_avatars`), and adds homes with floors. Do NOT edit backend/programs or backend/server. The SDK in
backend/sdk/src/index.ts is the source of truth for every rule below (`rules.padCap`, `rules.floorOf`,
`rules.yoinkHoldMs`, `rules.upgradeMax`, `rules.upgradeCost`, `rules.spendStride`). Remove your 115-byte avatar
compatibility shim only if every new room decodes without it (new avatars are 119 bytes).

## 1. Homes with 3 floors (online AND practice), like the genre's bases

Each of the 8 bases becomes a small open-sided home with **3 floors, 4 spots per floor (12 spots max)**:
- Ground floor: 4 spots, free from the start.
- Floor 2 and the top floor (floor 3) are bought with Wen through upgrade kind 2 ("Build floor 2" 800 Wen, "Build
  floor 3" 1,280 Wen; read the exact price from `rules.upgradeCost(2, level)`). Before they are built, show them
  as scaffolding/wireframe with a big sign "Build floor 2 · 800 Wen" so the next goal is obvious; building one plays
  a quick construction pop (floor slabs drop in, dust, a cheer) and the new spots light up.
- Stairs or a ramp up the side to each floor; you can walk up and stand next to any spot. The top floor gets a little
  flag with the owner's colour. Spots are glowing pads with the brainrot standing on them, its coin logo and its $/s.
- Placing: at your home you choose the spot (`client.place(room, seat, session, spot)`, spot 0-3 ground, 4-7
  floor 2, 8-11 top floor; 255 = first free). Default to the highest free spot you are standing nearest to, and let
  the player tap any free spot. Show "Top floor = 3.0 s to steal" so players know to keep their best one up top.
- Stealing from upstairs is slower: the hold ring uses `rules.yoinkHoldMs(pad)` (1.5 s ground, 2.25 s floor 2,
  3.0 s top floor). The thief has to climb, so the owner has time to come back and tag.
- Keep the other upgrades (speed, carry, lock time) in the Base & shop panel next to "Build floor".
- The on-chain map has no height: floors are visual + capacity; all of a home still sits inside its base circle
  on MAP.bases, so `at_base` keeps working. Keep the floors inside that radius.

## 2. The Crash = a red BEAR-CANDLE lava wave that comes from the front

Today the Crash only turns the street red. Make it the game's signature moment, degen and readable:
- The wave is a wall of molten **red bear candles**: tall red candlestick bodies with wicks, glowing orange lava
  between them, bubbling, rolling **up Degen Street from the sea/drain at the far end (past the Rug Vault) toward the
  plaza**. From a player at home facing the street it comes straight at you from the front. Its front edge is at
  `rules.waveFront(crashAt, crashTop, now)` decimetres (z); everything downhill of the front is lava, uphill is dry.
- 5 s siren before it moves (Nana's "MARGIN CALL!"), a red candle-chart ticker on the horizon dropping, screen edge
  glow, camera shake that respects prefers-reduced-motion. Then 4 s of surge, 4 s hold, then it drains back.
- Mega Crash (`room.mega`): taller candles, darker red, "MEGA CRASH" banner, reaches further up the street.
- Show the surge height in the HUD ("Lava reaches the Food Trucks!") and an arrow to the nearest safe roof.

## 3. Safe roofs = big GREEN candles

The 10 high-ground spots (MAP.highGround) become giant **green bull candles** you climb (steps/ledges up the side, a
flat glowing top with wicks as railings). When the lava comes, they are the islands. Keep their position and radius
exactly as on chain; the chain decides who is safe (`high` flag + `on_high_ground`). Label them in the siren HUD
("Climb a green candle!"), replacing "Climb a teal roof!".

## 4. Fixes from round 3
- SOL price showed "$55.32680764": format every price (2 decimals at ≥ $1, 4 significant digits below), and verify
  the exponent: decode PriceUpdateV2 exactly (tag 1 = Full has NO extra byte, tag 0 = Partial has 1), apply the
  account's own `exponent`, and sanity-check SOL against the oracle's own value in a second read. If a value looks
  impossible, show "Market closed" for that coin rather than a wrong number.
- Results screen: with the upgraded program the server's `over` message should now arrive with "settled". Show
  "Settled on Solana by a MagicBlock Magic Action" only when it does.

## Test it for real, the same way as round 3
Start the server (`cd backend && CRASHO_HOST_KEY=.keys/devnet-host.json PORT=8787 npm run server`; never print, open
or copy anything in backend/.keys/), then in headless Chromium at 1440x900 and 390x844:
- Solo vs 7 bots: earn enough Wen to build floor 2 (matches are 60 s on devnet; if you cannot afford it in one match,
  say so and show the scaffolding + price instead; never fake Wen), place a brainrot on a chosen spot ON CHAIN and
  verify the spot index with an independent account read, survive or get swept by the lava wave, reach a SETTLED
  results screen.
- Screenshots to qa/round4/: home with floors (built and scaffolding), the lava wave coming up the street (from home
  and from mid-street), players on green candles, placing on the top floor, results.
- Write qa/round4/REPORT.md: what works, real signatures/rooms, what is still weak, fps measured.
Stop every process you started. `npm run build` and `npm test` must pass with no console errors.

Final answer: what changed, links to the screenshots and REPORT.md, honest gaps.
