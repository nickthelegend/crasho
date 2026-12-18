ROUND 5: THE GAME ON BACKEND V2, AND A REAL OPENING (LOGO, TITLE SCREEN, ANIMATIONS)

You are now working in the worktree `projects/scappa-v2` (git branch `backend-v2`). Work ONLY here; never touch
`../scappa`. The backend was rebuilt from scratch (v2) and is live on Solana devnet with the same program id. Your
online client in `game/src/online/` was written for v1 and no longer matches the chain. Read these first, fully:
- `backend/README.md` (architecture, accounts, anti-cheat, bear waves, matchmaking protocol, read API)
- `backend/V2-PLAN.md` and `BACKEND-V2.md` (what v2 changed and why)
- `backend/sdk/src/index.ts`: the ONLY way to talk to the chain. `MAP`, `rules`, `WAVE`, `P`, `CrashoClient`
  (`watch`, `room`, `avatars`, `homes`, `home`, `profile`, `week`, every action), `Seat`, `Session`,
  `CrashoClient.sponsoredSession`.
- `backend/server/src/index.ts` and `backend/server/src/bots.ts` (how the server and the bots play the same rules)
- `backend/programs/crasho/src/logic.rs` and `error.rs` (the rules and the error names to translate)

Do NOT edit `backend/programs/` or `backend/server/`. Never deploy, never run `backend/scripts/deploy-devnet.sh`, and
never read, print or copy anything in any `.keys/` folder (only pass the path below). You may ADD small helpers to
`backend/sdk/src` if the client truly needs them (no breaking changes; `cd backend && npx tsc --noEmit -p . && npm test`
must stay green).

## Part A. Rewire online mode to v2 (every mechanic, from the chain)

1. **Persistent Home.** Each wallet owns a Home that outlives matches: 3 floors x 4 spots (12 pads), bank and pile,
   Bench (8), Cold Wallet, upgrades `[speed, carry, floors, lock]`, Cycles, Collection, Airdrop clock, season points.
   The `match` message gives `room`, `seat`, `avatar`, `home`. Build a `Seat` (`{ room, seat, home, session }`) and
   pass it to every action. Show the Home between matches too (`GET /home/:wallet`): a Base screen with the 3 floors,
   upgrades, Bench, Cold Wallet, collection and "Next Cycle".
2. **Height is on chain now.** An avatar has `level`: 0 street, 1-3 your home's floors, 4 standing on a green candle.
   `client.step(seat, x, z, level)`; floors only inside a base, green candles only on one. Stairs/ramps change level.
   Keep each step inside the running credit (`rules` has the stride/credit maths; stay at ~80%). Reconcile with the
   chain: snap to the on-chain avatar when it is more than 8 dm off, on a level mismatch, or when `respawns` changes.
3. **Carrying loot slows you.** `rules.runSpeed(speedLvl, carryingLoot)`: 75% while you carry a stolen brainrot.
   Show it: the runner hunches under a heavy glowing sack, slower run cycle, a HUD chip "Carrying loot: -25% speed".
   Predict with the same function so your steps are never refused.
4. **Diamond Lock grows with the base.** `rules.lockSecs(floorsLvl, lockLvl)`: 60 s + 30 s per extra floor + 30 s per
   Lock level. Show the duration on the Lock button and in the shop ("Lock: 90 s"), and a countdown ring on locked
   bases. Building a floor visibly makes your lock longer ("Lock now 120 s").
5. **Three bear waves.** `room.crashKind` (and the `CrashSiren` event's `kind`): `WAVE.names` = Slow / Medium / Fast,
   speeds via `rules.waveSpeed(kind)`, the time from launch to a spot via `rules.arrivalMs(z, kind)`, and the wave's
   window from `room.crashAt` / `room.crashEnd` (v1's `rules.waveFront` is gone: derive the front from these). Make them read instantly:
   - siren banner "SLOW BEAR WAVE" / "MEDIUM BEAR WAVE" / "FAST BEAR WAVE" (MEGA = always Fast, bigger banner);
   - Slow: wide, heavy, smouldering candles rolling; Fast: tall thin candles with sparks and speed lines, louder audio;
   - a countdown above your head: "Lava here in 3.2 s" from `rules.arrivalMs` at your z, and the arrow to the nearest green
     candle (keep round 4's lava and green-candle art, just drive speed and look from the kind).
6. **Every action through the SDK**, with buttons the chain would refuse disabled (predict with `rules`): grab,
   grabRunaway, place (choose the spot; top floor = slowest to steal), yoinkStart / yoinkFinish / yoinkCancel (hold
   ring from `rules.yoinkHoldMs`), tag, lock, collect, sell, upgrade, insure, toCold / unstore, moonswap (Pawn Shop, VRF
   callback), claimAirdrop (VRF), Send It 2x/5x/10x (needs a live price window; show the liquidation line), nextCycle.
   Rejected transactions show the program's reason in plain words (map every name in `error.rs`).
7. **Watch the chain.** `client.watch(room, homeKeys, onUpdate, onEvent)` plus a 1 s poll fallback. Events drive the
   juice (Rugged!, Tagged!, Swept!, siren with kind, Green Candle Rain, Liquidated, Sent It, Airdrop, Moonswap result,
   Game Over). Bots are real seats: persona names from `bots.ts`.
8. **End of match.** The room settles by a MagicBlock Magic Action; the server's `over` message says so
   (`settledBy`). Results: every seat's net worth, winner, "Settled on Solana by a MagicBlock Magic Action" only when
   `over` says it, profile (`GET /profile/:wallet`), season table and Coin Wars (`GET /week`), leaderboard. Explorer
   links (`?cluster=devnet`) for accounts and transactions; rollup transactions labelled as MagicBlock rollup ones.
9. Keep the proof panel (program id, room, seat, VRF reseeds, crank ticks, wave kind, last 5 signatures).
10. Remove any v1 compatibility shims (old room/avatar layouts). Practice mode stays playable offline; give it the
    same three wave kinds, the carry slowdown and the growing lock so both modes teach the same game.

## Part B. The opening: logo, title screen, animations

CRASHO is a degen brainrot heist game: you steal coin-logo brainrots from rival bases while a red bear-candle lava
wave crashes up the street and green candles are the only safe ground. The opening must sell that in 3 seconds.

1. **Logo.** Make the CRASHO logo with your image tool, in the same glossy toy-3D render quality as the brainrot
   portraits in `art/logo-composited/`: chunky bubble letters spelling exactly C-R-A-S-H-O, the letters cracked and
   melting at the bottom into red bear-candle lava, a green bull candle standing in for the "H" or rising behind the
   word, a small brainrot peeking over the top holding a stolen coin. Transparent background, 2048 px wide. Also an
   app icon (1024x1024, just the "C" or the peeking brainrot on a lava/green split), and a favicon. If the image tool
   misspells the word even slightly, regenerate; if it still can't, build the wordmark yourself (SVG/three.js text
   with the glossy material) and use the art only for the decorations. Save to `art/brand/` with a `README.md` listing
   the prompts.
2. **Title screen** (desktop and 375 px phone, no overflow):
   - background: the town at dusk from the plaza looking down Degen Street, green candles glowing, a far red glow at
     the drain end; a few brainrots idling on their pads (bob, blink, glance around);
   - the logo drops in and lands with a squash-and-stretch bounce, a lava drip runs off the letters, sparkles on the
     coin; then an idle loop (gentle float, lava glow pulse);
   - every ~12 s a short "attract" beat: a small bear wave rolls up the street, brainrots scramble up a green candle,
     the wave drains away;
   - buttons as chunky glossy pills: **Play online (PvP)**, **Solo vs 7 bots**, **Practice**, then **My Base**,
     **Leaderboard**, **Settings**; the wallet chip top-right (Guest / Connect wallet);
   - a live strip at the bottom from the real server: players online / rooms live (`GET /rooms`), this week's Coin
     Wars leader (`GET /week`). If the server is down, the strip says "Game server offline", never fake numbers.
3. **Transitions and loading.** Title to matchmaking: the camera dives down the street. Matchmaking shows the real
   steps (queued, opening room on Solana, VRF seed, delegating to the MagicBlock rollup, live) as a candle-chart that
   climbs one green candle per step. Match start: "3, 2, 1, HEIST!" countdown. A brand loading screen while assets load
   (the logo's lava fills up as progress).
4. **Audio.** A short title sting and a menu loop if the game's audio system supports it; mute button; never autoplay
   before the first tap.
5. `prefers-reduced-motion`: no shake, no dive, static logo with a fade.

## Test it for real

Start the server from the worktree:
`cd backend && CRASHO_HOST_KEY="/Volumes/Extreme SSD/Projects/grokbot/projects/scappa/backend/.keys/devnet-host.json" PORT=8787 npm run server`
(matches last about 5 minutes; the server refuses to start rooms if the program build is wrong and says so).
In headless Chromium at 1440x900 and 390x844:
- the title screen: the logo landing, the idle loop and one attract wave (a short screen recording or a frame series);
- Solo vs 7 bots as a guest: full match on chain; grab and place on a chosen floor (verify the spot with an
  independent account read), carry stolen loot (show the slowdown), lock your base (show its duration), see at least
  one siren with its wave kind, reach a results screen that says settled by the Magic Action;
- PvP: two guests in two browser contexts land in the same room and see each other move.
Screenshots and frames to `qa/round5/`; `qa/round5/REPORT.md` with real room ids and signatures, what works, what is
weak, fps. Stop every process you start (server, browsers). `npm run build` and `npm test` in `game/` must pass with
no console errors, and `cd backend && npx tsc --noEmit -p . && npm test` must stay green. Do not commit; I review and
commit.

Final answer: what changed, links to the logo, screenshots and REPORT.md, honest gaps.
