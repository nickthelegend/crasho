# CRASHO backend (MagicBlock)

The game runs on Solana through MagicBlock:
- A match lives on an **Ephemeral Rollup** (about 10 ms blocks, gasless) on MagicBlock's TEE validator.
- Its hidden street (listing bags, species decks, the Insider, the Rug Vault) sits in a **private TEE account**. It is
  sealed with an access-control permission that has no members, and it is seeded by **MagicBlock VRF** on the rollup.
- The room is ticked by a **MagicBlock crank**.
- Prices are recorded every second by a second crank from **MagicBlock's oracle**.
- The match is settled on Solana by a **Magic Action**, which writes the profiles and the season Week.
- Moonswaps and Airdrops are rolled by the rollup VRF with a callback.
- Players act through **session keys**: one wallet signature per match.

Every player owns a persistent **Home**: 3 floors, the bank, Bench, Cold Wallet, upgrades, Cycles, the Collection and
season points. The Home is delegated into each match and comes back afterwards.

```
 game client (three.js)              server/ (Node)                      chain
 ──────────────────────              ─────────────────────────           ───────────────────────────────────────────────
 ws /mm {queue pvp|bots} ──────────▶ matchmaker ─▶ RoomRunner             Solana  create_home / create_profile (first play)
                                                  │                               open_room + request_seed ─▶ VRF
                                                  │                               join_home (humans) / open_bot_home
                                                  │                               open_secret; delegate 8 avatars, 8 Homes,
 match {room, seat, home} ◀─────────              │                               the RoomSecret, then the room
 session key (1 signature)                        │                      Rollup  seal_secret (private, no members)
 step/grab/place/... on the rollup ───────────────┼──────────────────▶           request_reseed ─▶ rollup VRF (+ each Crash)
 watch room, avatars, Homes ◀─────────────────────┼──────────────────            start_room ─▶ crank: tick every 500 ms
                                                  ├─ BotSquad: 7 personas         market crank: market_tick 1 Hz (33 feeds)
                                                  │  real seats, same rules       moonswap / claim_airdrop ─▶ VRF callback
                                                  ├─ liquidator (market history)  bell: commit + undelegate the room
                                                  └─ wrapUp                         + settle Magic Action (Profiles + Week)
                                                                                  release_homes / release_avatars /
                                                                                  release_secret (4 accounts per commit)
                                                                         Solana  close_room (bot Homes, secret, avatars)
```

## Layout
| Path | What |
|---|---|
| `programs/crasho/` | Anchor 0.32.1 program, `ephemeral-rollups-sdk 0.18.0` (ER, private ER access control, crank, VRF, Magic Actions), `session-keys 3.1.1` |
| `programs/crasho/src/logic.rs` | pure map and match rules: GD street sockets, green-candle decks, running speed, the Crash band, the vault door, upgrades |
| `programs/crasho/src/game.rs` | the crank's tick: income, gates, holds, auto-tags, listings, the Crash, rain, the vault, runaways, the bell |
| `programs/crasho/src/economy.rs` | the long game: Cycles, hold-to-own, Next Cycle cards, Moonswap, Airdrops, Bench, Cold Wallet, insurance, Collection |
| `programs/crasho/src/market.rs` | the oracle history (1 s SOL ring, 5 s buckets per coin): mood, Send It windows, volatility, the SOL latch |
| `programs/crasho/src/catalog.rs` | generated from `ROSTER.md` and `FEEDS.md` by `scripts/gen-catalog.py` (64 brainrots, 33 oracle feeds) |
| `sdk/src/` | TypeScript SDK: PDAs, decoders, the map and rule mirrors, every action, rollup send + poll, live subscriptions, session keys |
| `server/src/` | matchmaker (WebSocket), room lifecycle, bots, market crank upkeep, liquidation watcher, read API |
| `scripts/setup.ts` | one-time config, crank keeper and Market (all delegated) on a cluster |
| `scripts/e2e-devnet.ts` | full matches on devnet with headless players through the real server |
| `tests/rules.test.ts` | the SDK's rule mirrors against numbers the program writes |

## Accounts
| Account | What |
|---|---|
| `Home` (per wallet, persistent) | 12 pads on 3 floors, bank and pile, Bench (8), Cold Wallet (2), upgrades, Cycle R, Collection, Airdrop clock, season points, hold-to-own tenure. Delegated into a match and released after it. |
| `Room` (zero-copy) | status, 8 seats and their Homes, the visible street (40 listings + the revealed Insider), Crash, rain, vault, runaways, session points, Coin Wars totals |
| `RoomSecret` (per room) | the seed stream, the listing bags and species decks, the hidden Insider, the vault's contents. Private on the TEE rollup during the match; committed back for audit afterwards. |
| `Avatar` x8 per room | position, height, carry, yoink in progress. **Moves only write the avatar**, so eight players move in parallel. |
| `Market` (one, delegated) | MagicBlock oracle observations for 33 feeds: a 301 s SOL ring and 13 five-second buckets per coin |
| `Week` (per season week) | top 20 by session points and Coin Wars totals, written by the settle Magic Action |
| `Profile` (per wallet) | games, wins, best worth, yoinks |
| `Config`, `Keeper` | settings; a delegated PDA that signs and pays both cranks |

## Anti-cheat on chain
- **Speed:** run speed is 8 m/s plus 12% per Speed level, and **75% while carrying stolen loot**. Each step spends running credit that refills at run speed (rollup slots elapsed × `slot_ms`). Changing
  height costs credit. Floors are allowed only inside a base, and green candles only standing on one.
- **Reach:** grab, place, yoink, tag, sell and Moonswap check distances and height on chain. The Rug Vault wall
  refuses steps while the door is shut.
- **Ticks:** they run only as the keeper's scheduled crank (checked through the instructions sysvar).
- **Hidden information:**
  - The street draws come from a private account no RPC client can read, seeded by the rollup VRF.
  - The vault's face shows only through an open door.
  - The Insider shows only to a runner on foot within 6 m.
- **Market data:** only fresh, forward-moving oracle observations are recorded. Send It needs a live price window.
- **Fair stealing:**
  - shields: the new-player shield (600 s of live play), the fresh-brainrot shield and the robbed-base lock;
  - holds: 1.5 s (+0.75 s per floor up), and pads are reserved, never destroyed;
  - Diamond Lock with a cooldown; it lasts 60 s + 30 s per extra floor + 15 s per Lock level, so a bigger base
    stays shut longer;
  - Owned copies (hold-to-own) can't be stolen.

## Bear waves
Every 48 s a bear-candle wave rolls up the street. It comes in three speeds: **Slow** (65% of base speed), **Medium**
(100%) and **Fast** (150%). The room's secret RNG picks the kind at the siren, with odds set by the market: calm
markets mostly send Slow waves, wild ones mostly Fast (60/30/10, 25/50/25, 10/30/60 by volatility band), and a Mega
wave is always Fast. The kind is stored as `Room.crash_kind` and sent in the `CrashSiren` event so clients can show it
and time the arrival (`waveSpeed`, `arrivalMs` in the SDK).

## Run
```bash
npm install
npm run test:unit                  # program rules (cargo); also writes target/rules-fixture.json
npm test                           # SDK rule mirrors vs the program
scripts/build-v3.sh                # SBPF v3 build (Agave 4.5 CLI)
CRASHO_KEYS=.keys scripts/deploy-devnet.sh
CRASHO_HOST_KEY=.keys/devnet-host.json npm run setup:devnet
CRASHO_HOST_KEY=.keys/devnet-host.json npm run server
CRASHO_HOST_KEY=.keys/devnet-host.json npm run e2e:devnet
```
Server env:
- `CRASHO_BASE_URL` (default: MagicBlock's devnet RPC)
- `CRASHO_ER_URL` (default: `https://devnet-tee.magicblock.app`)
- `CRASHO_HOST_KEY`
- `PORT` (default 8787)
- `CRASHO_PVP_WAIT_MS`, `CRASHO_LONE_WAIT_MS`, `CRASHO_MAX_ROOMS`

Missing setup fails loudly with `Setup required: ...`.

Networking: in Node each `CrashoClient` (and each `fork()`) has its own HTTP/1.1 connection pool. Node's global
fetch served one process's rollup requests one at a time (~100 ms each), which stalled room lifecycles behind bot
traffic for 20 s; with the pools, 300 concurrent requests take 0.7 s.

Dev tools in `scripts/dev/`:
- `market.ts`: every feed's last price and its age on the rollup.
- `market-crank.ts`: schedules or tops up the market crank.
- `recover-room.ts <id>`: brings a room abandoned by a crashed server home (the server also runs this itself when a
  room fails). A room that never started is aborted on the rollup (`abort_room`), its Homes released and the room
  closed; without that, its Homes free themselves 600 s after it was created.
- `escrow.ts [--top-up SOL]`: the keeper's and host's Magic Action escrows (they pay for the settle action on
  Solana; `setup.ts` funds them).
- `peek-rooms.ts <from> [to]`: each room's status on Solana and on the rollup.
- `program-check.ts`: does devnet run `target/deploy/crasho.so`, and does the rollup know v2's instructions? The server
  runs the rollup check at startup and every minute, and refuses to start rooms on a wrong build (any deploy from
  another checkout to the same program id replaces this one).
- `tx-logs.ts <address>`: recent Solana transactions and logs for an account, including Magic Action settlements.
- `er-logs.ts`, `feeds.ts`, `slot-rate.ts`.

## Matchmaking protocol (ws `/mm`)
```
→ {type:'queue', mode:'pvp'|'bots', wallet, name?}
← {type:'queued', position}
← {type:'matched', players, bots, status}            room is being opened + seeded
← {type:'match', roomId, room, seat, erUrl, baseUrl, avatar, home}
← {type:'over', roomId, winner, points, settledBy}
← {type:'error', message}
```
- **PvP:** once two humans are queued, the room starts after `CRASHO_PVP_WAIT_MS` (or as soon as 8 are queued). A lone
  player gets bots after `CRASHO_LONE_WAIT_MS`.
- **Solo (`bots`):** one human and seven bots, at once.

## Read API
| Route | Returns |
|---|---|
| `GET /health` | server status |
| `/rooms` | live and recent rooms |
| `/rooms/:id` | live state, Homes, bots' stats, last events |
| `/profile/:wallet` | the wallet's profile |
| `/home/:wallet` | the wallet's persistent Home |
| `/week` (or `/week/:n`) | the season table and Coin Wars totals |
| `/leaderboard` | top profiles |

## Hosting (devnet)

| Piece | Where |
|---|---|
| Game | https://crasho.vercel.app (Vercel project `crasho`, built with `VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io`) |
| Server | https://crasho.201-18-198-162.sslip.io (`/health`, WebSocket `/mm`), Docker on the hackathon VPS in `/opt/hk/crasho`, `backend/deploy/` |
| Host wallet | `BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx`, generated on the VPS and never copied off it |
| Handover | `scripts/handover-host.ts` (admin moves the host role, funds it, tops up its Magic Action escrow): [tx](https://explorer.solana.com/tx/5GAUAHYGqEZYkWxnLzv1GznsoCpy6k7anhksfMdMcJXBmrGcVGz4P8x9dwWKMyufZnYKLcogUMrr4AK4g8mTcywU?cluster=devnet) |

Running the server locally now needs the same host key, so local play points `VITE_CRASHO_SERVER` at the VPS.
