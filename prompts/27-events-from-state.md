# Round 16a: online toasts from account state, not program logs

The round-16 chain judge (`qa/round16/judge-2-chain.md` §2 and §3a) proved that MagicBlock's TEE rollup
(`https://devnet-tee.magicblock.app`) delivers **no `logsSubscribe` notifications** for our program (0 in 4 × 15 s while
the crank wrote 40+ times; `'all'` is rejected). Account subscriptions work. So in an online room every toast that
comes only from a program event never shows: Raid!, YOU GOT RUGGED, Yoink banked, Catch, Tagged, Yoink interrupted,
Listed, Airdrop / Moonswap landed, Rain coin, Send It armed, GAME OVER (`game/src/online/match.ts` `event()`, ~line 726).
Siren, rain, sweep and liquidation already have state fallbacks (`update()` / `avatar()`, ~line 458-530).

You may edit `game/` only. Don't touch `backend/` (Claude is changing the server at the same time). Owner rules hold:
keep fonts, logo, Mertpooh, title, buttons, modals, lobby, art, and everything rounds 14-15 added.

## Do

1. Write one pure module, `game/src/online/derive.ts`: `deriveEvents(seat, prev, next) → {name, data}[]` that compares
   the previous and next decoded `RoomState`, `HomeState[]` and `AvatarState[]` (types from `backend/sdk/src/index.ts`)
   and returns the same event names and data shapes `event()` already consumes. Read the program
   (`backend/programs/crasho/src/lib.rs`, `game.rs`, `state.rs`) to find, for each event, the account fields its
   instruction writes (for example pad `lifted` / thief fields, listing slots and `nextListing`, Avatar carrying /
   grabbed / tag slots, Home Airdrop or Moonswap counters, Send It `lev`/`levEntry`, room `status`). Derive only what
   the state really proves; if an event leaves no trace in any account, say so in the report and leave it log-only.
2. Feed it from the existing account subscriptions and the existing polls in `match.ts`, and keep the log path as a
   bonus. Every toast must fire once whichever path sees it first: key `once()` on a stable id from state (slot,
   counter, runaway id, listing tick), not on arrival time.
3. Unit tests in `game/tests/derive.test.ts`: build prev/next states the way the decoder returns them and assert each
   derived event (and no duplicate when the same diff arrives twice, or when a log event arrives as well).
4. Proof on the hosted devnet server: production build served locally with
   `VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io`, one "Solo vs 7 bots" room played to the end with a
   scripted driver that grabs and places, staying near your base so bots raid. Before you start the room, wait until
   `https://crasho.201-18-198-162.sslip.io/health` shows `"live":0` and `"queue":0`. Record every toast shown (text +
   time) in `qa/round16a/toasts.md`, with screenshots of at least Listed and one raid/rug-type toast if one happens.
   Say plainly which toasts did not occur in that room and why.
5. `npx tsc --noEmit`, `npm test` and `npm run build` in `game/` pass.

Don't commit or deploy. Stop every process and browser you start.
