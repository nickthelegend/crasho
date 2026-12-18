ROUND 3: CRASHO GOES ONLINE (real multiplayer PvP + bots on MagicBlock, Solana devnet)

The backend is built and live on Solana devnet. Read these first, fully:
- backend/README.md (architecture, accounts, matchmaking protocol, read API)
- backend/sdk/src/index.ts (the TypeScript SDK you must use: CrashoClient, MAP, rules, decoders, actions, sponsoredSession)
- backend/server/src/index.ts (matchmaker WebSocket /mm, POST /session, REST)
- backend/programs/crasho/src/logic.rs (the on-chain rules: map in decimetres, run speed, carry/pad caps, the Crash wave)

Do NOT edit anything under backend/programs/ or backend/server/. You may ADD small, additive helpers to backend/sdk/src
if the client truly needs them (no breaking changes, keep its tests/typecheck green: `cd backend && npx tsc -p .`).

## Build: an Online mode next to the existing practice mode

Title screen gets three buttons: **Play online (PvP)**, **Solo vs 7 bots (online)**, **Practice (offline)**. Practice
is the current game, unchanged. Online mode:

1. **Wallet.** "Play as guest" (a burner Keypair kept in localStorage, labelled "Guest wallet - devnet, no real
   money") and "Connect wallet" (Phantom/Solflare through the Wallet Standard, devnet). Players need NO SOL: the game
   server sponsors the session token (`CrashoClient.sponsoredSession(server, baseUrl, owner, signTransaction)`), the
   wallet signs once, then every move is a gasless rollup transaction signed by the session key.
2. **Matchmaking.** WebSocket `${VITE_CRASHO_SERVER}/mm` (default `http://localhost:8787`), messages exactly as in
   backend/README.md. A real matchmaking screen: queue position, "opening room on Solana", "seeding with MagicBlock
   VRF", "delegating to the rollup", players found (short wallet + name), bots filling seats, cancel button. Errors
   from the server show as readable messages; if the server is down show "Game server offline" with a retry, never a
   fake match.
3. **The arena = the chain's map.** In online mode the town must match `MAP` from the SDK exactly (decimetres; pick one
   scale, e.g. 1 dm = 0.1 world units): plaza with the 8 bases on its ring, the 16 street pads downhill (tier colours by
   `MAP.slotTier`), the Rug Vault pad and its pressure plate, the 10 high-ground circles as visible roofs/awnings/
   fountain/clock tower/lighthouse/bridge arch you can climb, bounds. Reuse the existing town art and props; move them
   so the gameplay spots line up with the chain.
4. **State comes from the chain.** `client.watch(room, ...)` for live updates plus a 1 s poll fallback
   (`client.room`, `client.avatars`). Render all 8 avatars from their accounts (interpolate others smoothly, snap on
   `respawns` change), street listings from `room.street`, every base's pads from `room.bases[seat].pads`, cash/earned,
   locks, the Crash from `crashAt`/`crashTop`/`mega` using `rules.waveFront` (siren 5 s before, wave rises 4 s, holds
   4 s), Green Candle Rain from `rainUntil`, the vault door from `vaultOpenUntil`, prices/mood from `coinPrice`/`coinRef`.
   Bots are real seats: show their persona names (seats >= humans; names in backend/server/src/bots.ts).
5. **Your runner.** Client-side prediction: move locally, send `client.step` at ~8 Hz with each step inside
   `rules.maxStep(dt, speedLvl, carryingLoot)` (stay at ~80% of the limit), and reconcile with the chain: if your
   on-chain avatar is >8 m from you or `respawns` changed (swept by the Crash), snap to it. Never let the client claim
   a position the chain would refuse.
6. **Actions = program instructions** through the SDK, wired to the existing buttons/keys: grab (near a pad), place (at
   your base), yoink (stand in a rival base: `yoinkStart`, hold 1.5 s with a progress ring, `yoinkFinish`), tag (catch a
   thief carrying your brainrot), Diamond Lock, Pawn Shop sell, Send It 2x/5x/10x (needs a fresh price; show the
   liquidation line), upgrades (speed, carry, pads, lock). Predict the outcome with `rules` and disable buttons the chain
   would refuse (too far, shielded, locked, hands full, broke). On a rejected transaction show the program's reason
   in plain words (map the error names in backend/programs/crasho/src/error.rs).
7. **Events.** `watch(..., onEvent)` drives the juice: YOU GOT RUGGED!, Tagged!, Swept!, Crash siren (MEGA CRASH),
   Green Candle Rain, LIQUIDATED, Sent It, Listed, GAME OVER.
8. **End of match.** When the room leaves `live`: results screen with every seat's net worth (`rules.netWorth`),
   winner, "Settled on Solana by a MagicBlock Magic Action" once the server's `over` message says so, your Profile from
   `GET /profile/:wallet` (games, wins, best worth, yoinks), and `GET /leaderboard`. Every on-chain thing links to the
   explorer (`https://explorer.solana.com/address/<key>?cluster=devnet`); rollup transactions are labelled as
   MagicBlock rollup transactions.
9. **Proof panel** (small, collapsible, top-right in online mode): program id, room account, your seat, VRF seed (first
   8 hex), reseeds count, crank ticks (`room.ticks`), rollup URL, last 5 of your transaction signatures.
10. Use the CURRENT names from ROSTER.md (v7 humour pass) and the portraits in art/logo-composited/ everywhere (the
    online HUD and the practice game). Fix "Mercato chiuso" and any other non-English UI text to English
    ("Market closed").

Vite needs the Solana libs in the browser: add the `buffer` polyfill (globalThis.Buffer) and whatever else
@solana/web3.js / @coral-xyz/anchor need; import the SDK through a Vite alias (e.g. `@crasho/sdk` ->
`../backend/sdk/src/index.ts`). No mocks of the chain or the server anywhere: online mode talks to the real server and
the real devnet; if they are unreachable, say so on screen.

## Test it for real

The backend server runs with `cd backend && CRASHO_HOST_KEY=.keys/devnet-host.json PORT=8787 npm run server` (never
print, open or copy anything in backend/.keys/; only pass the path). Start it, then in a headless browser:
- Solo vs 7 bots as a guest: queue, get matched, play a full match (matches are 60 s on devnet now), grab at least one
  brainrot and place it at your base ON CHAIN (verify with the room account), survive or get swept by the Crash, reach
  the results screen. Screenshots at 1440x900 and 390x844 to qa/round3/.
- PvP: two headless browser contexts as two guests queue `pvp` at the same time and land in the same room; each sees
  the other moving. Screenshot both.
Record the transaction signatures and room ids you saw in qa/round3/ONLINE.md (real ones only), with what worked and
what didn't. Stop every process you started (the server, browsers) when done. `npm run build` and `npm test` must pass
with no console errors.

Final answer: what works online, links to the screenshots and ONLINE.md, and honest gaps.
