# CRASHO backend (MagicBlock)

The game runs on Solana through MagicBlock: a match lives on an **Ephemeral Rollup** (about 10 ms blocks, gasless),
is seeded by **MagicBlock VRF**, ticked by a **MagicBlock crank**, priced by **MagicBlock's oracle**, and settled on
Solana by a **Magic Action**. Players act through **session keys**: one wallet signature per match.

```
 game client (three.js, later)          server/ (Node)                         chain
 ─────────────────────────────          ───────────────────────────            ─────────────────────────────────────
 ws /mm  {queue pvp|bots}  ───────────▶ matchmaker ─▶ RoomRunner                Solana   open_room  (Room + 8 Avatars)
                                                     │                                   request_seed ─▶ VRF ─▶ seed_callback
                                                     │                                   delegate_room + delegate_avatar x8
 match {room, seat, erUrl} ◀───────────               │                          Rollup   start_room ─▶ crank: tick every 500 ms
 session key (1 signature)                           │                                   step / grab / place / yoink / tag /
 step/grab/... on the rollup ─────────────────────────┼──────────────────────▶            lock / sell / send_it / upgrade
 watch room + avatars (ws)  ◀─────────────────────────┼───────────────────────            request_reseed ─▶ rollup VRF (each Crash)
                                                     ├─ BotSquad: 7 personas,          refresh_prices / liquidate (oracle)
                                                     │  real seats, same rules          tick at the bell: commit + undelegate
                                                     ├─ price refresher, liquidator     + Magic Action
                                                     └─ wrapUp: settle check, close  Solana   settle_room ─▶ Profiles; close_room
```

## Layout
| Path | What |
|---|---|
| `programs/crasho/` | Anchor 0.32.1 program, `ephemeral-rollups-sdk 0.18.0` (ER, crank, VRF, Magic Actions), `session-keys 3.1.1` |
| `programs/crasho/src/logic.rs` | pure rules (map, running speed, mood, Send It, upgrades, the Crash wave, listings), unit-tested |
| `programs/crasho/src/catalog.rs` | generated from `ROSTER.md` + `FEEDS.md` by `scripts/gen-catalog.py` (64 brainrots, 33 oracle feeds) |
| `sdk/src/` | TypeScript SDK: PDAs, decoders, every action, rollup raw send + poll, live room subscription, session keys |
| `server/src/` | matchmaker (WebSocket), room lifecycle, bots, price refresher, liquidation watcher, read API |
| `scripts/setup.ts` | one-time config + crank keeper (delegated) on a cluster |
| `scripts/e2e-devnet.ts` | full match on devnet with headless players through the real server |

## Accounts
- `Room` (zero-copy, ~4.2 KB): status, 8 seats, bases and pads, the street, Crash state, SOL 1m/5m, 33 coin prices.
- `Avatar` x8 per room: position, carry, yoink in progress. **Moves only write the avatar**, so eight players move in
  parallel on the rollup without write-locking the room.
- `Profile` per wallet on Solana (games, wins, best worth, yoinks...), written by the settle Magic Action.
- `Config`, `Keeper` (delegated PDA that signs and pays the crank).

## Anti-cheat on chain
- Speed: each step is checked against rollup slots elapsed x `slot_ms` (devnet TEE: 10 ms) and the runner's level;
  carrying a yoinked brainrot is 25% slower.
- Reach: grab, place, yoink and tag check distances on chain; high ground is a fixed list of circles.
- Ticks run only as the keeper's scheduled crank (instructions sysvar), so nobody can tick a room at a moment they pick.
- Spawns hash the VRF seed with a counter and the live SOL price; the seed is re-rolled by the rollup's VRF at every
  Crash.
- Fair stealing: newbie shield, fresh-brainrot shield, robbed-base lock, 1.5 s yoink hold, Diamond Lock with cooldown.

## Run
```bash
npm install
npm run test:unit                  # program rules (cargo)
npm run build:program              # anchor build
CRASHO_HOST_KEY=.keys/devnet-host.json npm run setup:devnet
CRASHO_HOST_KEY=.keys/devnet-host.json npm run server
CRASHO_HOST_KEY=.keys/devnet-host.json npm run e2e:devnet
```
Server env: `CRASHO_BASE_URL` (default MagicBlock devnet RPC), `CRASHO_ER_URL` (default `https://devnet-tee.magicblock.app`),
`CRASHO_HOST_KEY`, `PORT` (8787), `CRASHO_PVP_WAIT_MS`, `CRASHO_LONE_WAIT_MS`, `CRASHO_MAX_ROOMS`.
Missing setup fails loudly with `Setup required: ...`.

## Matchmaking protocol (ws `/mm`)
```
→ {type:'queue', mode:'pvp'|'bots', wallet, name?}
← {type:'queued', position}
← {type:'matched', players, bots, status}            room is being opened + seeded
← {type:'match', roomId, room, seat, erUrl, baseUrl, avatar}
← {type:'over', roomId, winner, settledBy}
← {type:'error', message}
```
PvP: once two humans are queued the room starts after `CRASHO_PVP_WAIT_MS` (or at 8); a lone player gets bots after
`CRASHO_LONE_WAIT_MS`. Solo (`bots`): one human and seven bots, at once.

## Read API
`GET /health`, `/rooms`, `/rooms/:id` (live state, bots' stats, last events), `/profile/:wallet`, `/leaderboard`.
