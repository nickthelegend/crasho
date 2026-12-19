# CRASHO backend (MagicBlock)


**Online podium rule.** Earn positive points and bank at least one street delivery or permanent steal. Eligible humans rank by points, then deliveries, then lower seat. Pickups alone earn no prize. The first three receive 5, 3 and 1 devnet WEN with no monetary value. See [Host a heist](../BUSINESS.md) for the event and attendance rules.

The game runs on Solana through MagicBlock:
- A match lives on an **Ephemeral Rollup** (about 10 ms blocks, gasless) on MagicBlock's TEE validator.
- Its hidden street (listing bags, species decks, the Insider, the Rug Vault) sits in a **private TEE account**. It is
  sealed with an access-control permission that has no members, and it is seeded by **MagicBlock VRF** on the rollup.
- The room is ticked by a **MagicBlock crank**.
- Prices are recorded every second by a second crank from **MagicBlock's oracle**.
- The match is settled on Solana by a **Magic Action**, which writes the profiles and the season Week.
- Moonswaps and Airdrops are rolled by the rollup VRF with a callback.
- Players approve a sponsored **session key** for gameplay. Core claims and owner-paid Solana rescues require separate signatures.

Every player owns a persistent **Home**: 3 floors, the bank, Bench, Cold Wallet, upgrades, Cycles, the Collection and
season points. The Home is delegated into each match and comes back afterwards.

```
 game client (three.js)              server/ (Node)                      chain
 ──────────────────────              ─────────────────────────           ───────────────────────────────────────────────
 ws /mm {queue pvp|bots} ──────────▶ matchmaker ─▶ RoomRunner             Solana  create_home / create_profile (first play)
                                                  │                               open_room + request_seed ─▶ VRF
                                                  │                               join_home (humans) / open_bot_home
                                                  │                               open_secret, delegate 8 Homes,
 match {room, seat, home} ◀─────────              │                               the RoomSecret, then the room
 session key (1 signature)                        │                      Rollup  spawn_runners, seal_secret (private)
 step/grab/place/... on the rollup ───────────────┼──────────────────▶           request_reseed ─▶ rollup VRF (+ each Crash)
 watch room, avatars, Homes ◀─────────────────────┼──────────────────            start_room ─▶ crank: tick every 500 ms
                                                  ├─ BotSquad: 7 personas         market crank: market_tick 1 Hz (33 feeds)
                                                  │  real seats, same rules       moonswap / claim_airdrop ─▶ VRF callback
                                                  ├─ liquidator (market history)  bell: commit + undelegate the room
                                                  └─ wrapUp                         + settle Magic Action (Profiles + Week)
                                                                                  release_homes / despawn_runners /
                                                                                  release_secret (4 accounts per commit)
                                                                         Solana  close_room (receipt, rent recovery)
```

## Built on MagicBlock

Open **Proof** in a match or visit [the replay for room 91](https://crasho.vercel.app/replay/91). The table uses [room 91’s archived transactions](../qa/round24/replay-read.txt) and public devnet accounts. Round 24 is awaiting operator release. Program, keeper and collection links identify infrastructure only. New room receipts appear after release. TEE explorer links omit auth tokens and may require authenticated RPC access.

| Product | What CRASHO does | Code | Devnet evidence |
|---|---|---|---|
| Private Ephemeral Rollup | Delegates a room, seals its hidden street and checks a fresh TDX challenge against the configured validator. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `seal_secret`, [`game/src/online/attest.ts`](../game/src/online/attest.ts) | [Room 91 delegation](https://explorer.solana.com/tx/tLfXmGgc3QMRngGDhpXvNMDKNAHhhd4gP81Vyf3ZQtepsLxB1tw9SMs1dx5JVRqENxCrY78aAPs3HaK4s1ZHaT2?cluster=devnet) · [validator](https://explorer.solana.com/address/MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo?cluster=devnet) |
| Session Keys | The owner authorizes a session. Its signer co-signs the seat and plays on the ER. | [`sdk/src/index.ts`](sdk/src/index.ts) · `createSessionIx`, [`server/src/trust.ts`](server/src/trust.ts) | [Seat join](https://explorer.solana.com/tx/34zWedf8KnPRzxaybbk7srnNty8g6NCwHB3CEDgGpMGqhBBypghACMVwRu8k1fbJWgzJKw6o2ezFnigc8WcZpJta?cluster=devnet) |
| VRF on Solana | Seeds the room before delegation. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `request_seed`, `seed_callback` | [Request](https://explorer.solana.com/tx/32ZJSDbLsCbkK7rZtKSyvJG5seyGeZ18gmT42RWFQWUegWbFvxSrmmC4X6yjD8paAaU5Tw9AQEn3TLTrcHNmyEA8?cluster=devnet) · [callback](https://explorer.solana.com/tx/7aqM6EGacu5yMd9rHuk2qLP1jzfrYiCLUWVNNj2Y3YsqiHYEtpxoVhJBLdVy62GgQMg7EWnNYeZukYCPMmDVQYY?cluster=devnet) |
| VRF on the rollup | Seeds the sealed street and reseeds each Crash. Replay verifies the signed outputs. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `crank_reseed`, [`game/src/replay/oracle.ts`](../game/src/replay/oracle.ts) | [Request](https://explorer.solana.com/tx/3aja6Vrbwo4P8rP9vuUsizc491pyvqZQQQDotKoo9u9XvdqMDhyYU5gm9Sv58ATiq3azT5qBms6urP4pUi83fgiR?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) · [callback](https://explorer.solana.com/tx/3shgbN7vSAC8rh9Z4bYLyMuq4zh57C8J7MvqfKwWKbhuDt44QV1bpsfHhZ7W5a4w5xvmfBCKdgPLYUBDkkfKP5XT?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Hydra cranks | Schedules the room clock, Crash tasks and Market updates. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `start_room`, `tick`, `market_tick` | [Schedule](https://explorer.solana.com/tx/5NjCusb9FtDFbkcyqFmtFr7fWvgg2cqPoLkGRssE7uXEbou1NMZa72J98jzX7gXHhcV4KKtsn11K7yMGbWMjrL6v?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) · [tick](https://explorer.solana.com/tx/3731p6v9oJSUy8eqryZG4KokNNTnQbC1C4LEhe7E2UZYPZt4jixA684USqEWpyr5EgQ8EFw3i8g51kwh8siPtdzN?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Pricing Oracle | The Market uses Pyth Lazer prices for the wave and coin income. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `market_tick`, [`sdk/src/index.ts`](sdk/src/index.ts) · `FEEDS` | [SOL feed](https://explorer.solana.com/address/ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app) |
| Magic Actions | The bell commits the room and calls settlement on Solana for profiles and the Week. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `MagicIntentBundleBuilder`, `settle_room` | [Settlement CPI](https://explorer.solana.com/tx/52DcHuSshrw2v1wxVvG1GGvhfgYKfih2EfPX5983UJeqCXqpZwiBYFW7TBeaVYnmHs7i58es3a9nwaTn9mgLfyH9?cluster=devnet) |
| Ephemeral Accounts | Creates eight playable Avatars on the ER. Closing them returns the keeper’s deposit. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `RoomRunners`, [`server/src/host.ts`](server/src/host.ts) | [Keeper](https://explorer.solana.com/address/EPTcnKzcv82sgUk6Az1NQFhraeWMx7GBAS9SyUEsfDUi?cluster=devnet) · spawn pending upgrade |
| Ephemeral SPL | Pays the first three eligible humans 5, 3 and 1 devnet WEN via private ER transfers and withdrawals to player ATAs. | [`server/src/wen.ts`](server/src/wen.ts), [`server/src/products.ts`](server/src/products.ts), [`game/src/online/home.ts`](../game/src/online/home.ts) | [eSPL program](https://explorer.solana.com/address/SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2?cluster=devnet) · payouts pending setup |
| SOAR | Ranks cumulative Week points and unlocks five achievements from settled results and confirmed claims. | [`server/src/soar.ts`](server/src/soar.ts), [`sdk/src/enrollment.ts`](sdk/src/enrollment.ts), [`server/src/products.ts`](server/src/products.ts) | [SOAR program](https://explorer.solana.com/address/SoarNNzwQHMwcfdkdLc6kvbkoMSxcHy89gTHrjhJYkk?cluster=devnet) · game pending setup |
| Magic Router | Reads public Week, profile and Home data. The proof sheet checks the room’s Week via the router. | [`sdk/src/index.ts`](sdk/src/index.ts) · `publicAccount`, [`game/src/online/sheet.ts`](../game/src/online/sheet.ts) | [Week 2971](https://explorer.solana.com/address/3BoxXempt3F3nmN1oR3gZgNHncnzCscBbaPkNUP3zAyL?cluster=devnet) · [read trace](../qa/round24/devnet-read.txt) |
| Metaplex Core | An owner can claim an Owned copy on Solana. The server confirms the claim before awarding SOAR credit. | [`programs/crasho/src/lib.rs`](programs/crasho/src/lib.rs) · `claim_owned`, [`server/src/products.ts`](server/src/products.ts) | [Collection](https://explorer.solana.com/address/3UesDz4mYq2g5Xnb1jCAazQgz4Fzgc4F9zLBwdU9h2QJ?cluster=devnet) |

[Magic Router](https://docs.magicblock.gg/pages/ephemeral-rollups-ers/introduction/magic-router) served the public Week. Its [route list](../qa/round24/routes.json) omitted the TEE validator, and the keeper read failed through the router while direct authenticated TEE access worked. CRASHO sends no TEE tokens to the router. Public reads fall back to Solana. Gameplay, oracle and private token transactions use the authenticated TEE. Solana sponsorship, delegation, settlement, SOAR and withdrawals need base state, specific signers and a base blockhash.

See the [Round 24 report](../qa/round24/REPORT.md) for local receipts, rent measurements and the ordered release checklist.

### Settlement products

Run `npx tsx scripts/setup-products.ts "$HOST_KEY_PATH"` once on the devnet host after Config and Core exist. The script checks the cluster and Config host, creates the zero-decimal WEN mint and delegates its 1,000,000-token supply to a private treasury. It creates the SOAR game, five achievements and this Week’s and next Week’s boards. Re-running checks existing accounts. The server extends the boards hourly. Keep one writer, the same host and the persistent `CRASHO_DATA_DIR` volume across restarts.

Before starting the Round 28B host, drain the legacy rooms and rewards queue. With the upgraded program and matching IDL, use `scripts/reward-policy.ts inspect` on the host, `init` as Config admin and `transfer` as the old SOAR authority. Verify the sole SOAR authority is the policy PDA. The [release checklist](../qa/round28b/REPORT.md) covers the order and Week boundary.

The session quote includes any required SOAR player and board registrations. The SDK reconstructs the allowed instructions before signing. The server journals the confirmed Room before closing it. It retries score submission, unlocks and prize payments independently. Each prize uses a single-use relay because the withdrawal requires its owner’s signature. One Solana transaction withdraws to a relay, funds the policy vault and consumes the settled entitlement for the winner’s ATA. A separate consumption bit controls the SOAR submission. The transfer inside the TEE is private. Final token balances and withdrawals are public.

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
| `Avatar` x8 per room | ER only, sponsored by the keeper. Position, height, carry, yoink in progress. **Moves only write the avatar**, so eight players move in parallel. |
| `Market` (one, delegated) | MagicBlock oracle observations for 33 feeds: a 301 s SOL ring and 13 five-second buckets per coin |
| `Week` (per season week) | top 20 by session points and Coin Wars totals, written by the settle Magic Action |
| `Profile` (per wallet) | games, wins, best worth, yoinks |
| `Config`, `Keeper` | settings; a delegated PDA that signs and pays both cranks |

## Owned copies and Home compatibility

The online hold clock uses unbroken pad tenure, including time between matches. After the Home returns to Solana
and its room binding clears, the owner may call `claim_owned(src, id, seq)` on an eligible pad, Bench or Cold Wallet
copy. The program checks the owner signature, settled state, ID, maturity and sequence. A successful Metaplex Core
CreateV1 consumes that copy and increments the sequence atomically. The host sponsors devnet fees and rent after the owner signs the exact claim. This
keeps minting independent of the settle Magic Action, which can run before the Home returns from the rollup.
The asset PDA uses `["owned-v1", owner, seq_u32_le]`. The CRASHO Core collection at `["collection"]` is
its own update authority. Each asset carries catalog, id, tier, coin and rate as on-chain Attributes.
The program has no update instruction. The metadata lives at `https://crasho.vercel.app/owned/v1/{id}.json`.

An owner can sign `importOwned(asset, id, cold, user)` on the SDK to move a collection asset into
the Home's `["owned-vault", owner]` PDA. The copy goes to the first free Bench slot or, with cold=true,
a Cold bay. `withdrawOwned(asset, src, id, user)` returns the original asset for a settled Owned copy
of that species. These transfers use the owner's transaction fee. Selling or swapping the playable
copy leaves the original locked until the Home has an equivalent Owned copy.

Treat `programs/crasho/src/catalog_v1.rs`, the 64 metadata files and their referenced art as a release contract.
Compilation checks the generated roster's tier, coin index and rate at every ID against v1. Keep v1 mappings and
URLs stable for existing copies. A different price schedule needs explicit versioning and a migration plan.
A program upgrade or a change to the web host remains a trust boundary.

Home remains 912 bytes including its discriminator. The three existing padding bytes on each of 12 pads form
a 36-byte Home journal. Zero means no prior losses, bot deliveries or claims. Use `Home::replace` to preserve
the journal across item movement, liquidation and Cycle resets. The layout test pins every Home and Pad offset.

- A human losing a copy to another human records the counterparty for 300 seconds. A reverse delivery in
  that window cannot earn insurance, even with new seats in a later room. Same-room pending claims can still
  be cancelled. Previously paid Wen stays paid. Three 32-bit wallet fingerprints fit. Collisions or overflow
  may suppress an unrelated reward through the evicted expiry.
- Each human Home may bank three bot thefts per UTC day. Carried bot copies reserve capacity. Successful
  deliveries count normally toward progression. The fourth is refused until the next UTC day.
- Owner rescue uses `owner_release_home` on the rollup or `unjoin_home` for a Home already back on Solana.
  Ended and settled rooms qualify immediately. Open and seeded rooms use creation plus 600 seconds and live
  rooms use scheduled end plus 600 seconds. A delegated room's stale base clock cannot authorize release.
  Only the owner can clear a matching closed room PDA with empty data, zero lamports and system ownership.

## Street verification and tick budget

After finalization, `/replay/<room>` reads the ordered VRF callback bytes, sirens, refreshes and hidden draws
from the released RoomSecret. A new secret keeps the original 248-byte prefix and appends a length and private
transcript. A 300-second match allocates 1,114 bytes. On Solana, `close_room` logs the used bytes with tag
`crasho-v1` before closing. Above 6,000 transcript bytes it retains the PDA and its rent. An incomplete
transcript fails verification. Older rooms require both the undelegation payload and archived TEE transactions.
Both paths verify the oracle transaction signature, VRF parent and CRASHO callback for this room and
secret. The browser requires every v1 seed to match those receipts in order. It relies on the VRF callback and RPC history
and makes no independent determination of randomness quality or live transaction confidentiality.

On connection the browser verifies the endpoint's TDX quote and fresh challenge. It checks the RPC
validator identity against Config and both base delegation records. Proof displays MRTD without pinning it.
The RPC reports the validator through getIdentity. The quote echoes a client-supplied challenge and
does not itself certify possession of the validator signing key. The server's health endpoint reports operational status only.

A siren latches reseed_due and schedules an immediate keeper task for that Crash number. The task
and delayed host fallback share one pending gate. Hydra triggers require the pinned devnet executor
signature, so executor rotation requires an upgrade. Tick spacing is at least 80% of 500 ms in slots.
Odd ticks may refresh listings. Even ticks mature at most one copy per Home. A refresh defers elapsed income
until the next income pass. All eight Avatars are validated and read, and only changed seats are serialized
during normal play. See [the local benchmark](../qa/round19/REPORT.md) for measured CU and reproduction.

## Anti-cheat on chain
- **Speed:** run speed is 8 m/s plus 12% per Speed level, and **75% while carrying stolen loot**. Each step spends running credit that refills at run speed (rollup slots elapsed × `slot_ms`). Changing
  height costs credit. Floors are allowed only inside a base, and green candles only standing on one.
- **Reach:** grab, place, yoink, tag, sell and Moonswap check distances and height on chain. The Rug Vault wall
  refuses steps while the door is shut.
- **Ticks:** the program checks the scheduled tick path through the instructions sysvar.
- **Hidden information:**
  - The street draws use a rollup VRF seed in a TEE account with a no-members read permission.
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
The normal Crash interval is 48 seconds. Low-volatility Solo uses 80 seconds. A Mega can interrupt the schedule. It comes in three speeds: **Slow** (65% of base speed), **Medium**
(100%) and **Fast** (150%). The room's secret RNG picks the kind at the siren, with odds set by the market: calm
markets mostly send Slow waves, wild ones mostly Fast (60/30/10, 25/50/25, 10/30/60 by volatility band), and a Mega
wave is always Fast. The kind is stored as `Room.crash_kind` and sent in the `CrashSiren` event so clients can show it
and time the arrival (`waveSpeed`, `arrivalMs` in the SDK).

## Release and verification

During the hackathon one key can upgrade the program. There is no multisig or freeze.
The same authority can change the deployed rules. A verified build identifies a particular release.

For releases use Docker and [solana-verify](https://github.com/solana-foundation/solana-verifiable-build/tree/858314a40c936a0072acb5eed62b2e9ebd070ff8).
From backend, with a published revision and an HTTPS repository URL, run the following in release order.
The build script stages only tracked build inputs. The CLI pins the Solana 4.4.2 image by digest and uses Cargo.lock.
Set ADMIN to the upgrade authority keypair path and REPO to the public repository URL.

```bash
REV=$(git rev-parse HEAD)
RPC=https://api.devnet.solana.com
PID=CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN
cargo install --locked --git https://github.com/solana-foundation/solana-verifiable-build --rev 858314a40c936a0072acb5eed62b2e9ebd070ff8 solana-verify
scripts/verified-v3.sh "$REV"
# Upgrade using this exact artifact and create the collection before publishing receipts.
anchor idl init "$PID" --filepath sdk/src/idl/crasho.json --provider.cluster "$RPC" --provider.wallet "$ADMIN"
solana-verify get-program-hash "$PID" --url "$RPC"
solana-verify verify-from-repo "$REPO" --mount-path backend --commit-hash "$REV" --library-name crasho --arch v3 --program-id "$PID" --url "$RPC" --keypair "$ADMIN" --skip-prompt
```

Use `anchor idl upgrade` in place of `init` for subsequent releases. Compare both hashes and check the
verification transaction on devnet. The verifier rebuilds locally and uploads the record after comparison.

## Run
```bash
npm install
npm run test:unit                  # program rules (cargo); also writes target/rules-fixture.json
npm test                           # SDK rule mirrors vs the program, capacity, journal, claim and rescue
scripts/build-v3.sh                # SBPF v3 build (Agave 4.5 CLI)
CRASHO_KEYS=.keys scripts/deploy-devnet.sh
CRASHO_HOST_KEY="$HOST_KEY_PATH" npm run setup:devnet
npx tsx scripts/setup-products.ts "$HOST_KEY_PATH"
CRASHO_HOST_KEY="$HOST_KEY_PATH" npm run server
CRASHO_HOST_KEY="$HOST_KEY_PATH" npm run e2e:devnet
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
  closed. Owners can request rescue 600 seconds after creation if an unopened room stalls.
- `escrow.ts [--top-up SOL]`: the keeper's and host's Magic Action escrows (they pay for the settle action on
  Solana; `setup.ts` funds them).
- `peek-rooms.ts <from> [to]`: each room's status on Solana and on the rollup.
- `program-check.ts`: does devnet run `target/deploy/crasho.so`, and does the rollup know the ER-only Avatar instructions? The server
  runs the rollup check at startup and every minute, and refuses to start rooms on a wrong build (any deploy from
  another checkout to the same program id replaces this one).
- `tx-logs.ts <address>`: recent Solana transactions and logs for an account, including Magic Action settlements.
- `er-logs.ts`, `feeds.ts`, `slot-rate.ts`.

## Matchmaking protocol (ws `/mm`)
```
→ {type:'queue', mode:'pvp'|'bots', wallet, signer}
← {type:'challenge', nonce}
→ {type:'proof', signature}
← {type:'queued', mode, position, blocked}
← {type:'matched', players, bots, status}            room is being opened + seeded
← {type:'join', id, seat, blockhash}
→ {type:'consent', signature}
← {type:'match', roomId, room, seat, erUrl, baseUrl, avatar, home}
← {type:'over', roomId, winner, points, settledBy}
← {type:'error', message}
```
- **PvP:** once two humans are queued, the room starts after `CRASHO_PVP_WAIT_MS` (or as soon as 8 are queued). A lone
  player gets bots after `CRASHO_LONE_WAIT_MS`.
- **Solo (`bots`)** seats one human and seven bots when capacity is free.
- The single matchmaker reserves one starting or live room per IP and wallet before opening it. Different wallets
  behind the same IP may share one PvP room. Blocked tickets keep their queue position while eligible groups
  pass. The server repeats positions every 15 seconds. A lost socket does not free a starting or live seat.
  Reservations are in memory. Startup recovery runs before the server listens. Resolve any recovery alerts
  before reopening traffic. Use a single host and set `CRASHO_TRUST_PROXY` to the immediate proxy's socket IP
  only when that proxy appends the real client IP as the rightmost forwarded hop. Otherwise the socket peer
  counts as the client. Shared networks share this limit.

## Read API
| Route | Returns |
|---|---|
| `GET /health` | server status |
| `/rooms` | live and recent rooms |
| `/rooms/:id` | live state, Homes, bots' stats, last events |
| `/profile/:wallet` | the wallet's profile |
| `/home/:wallet` | the wallet's persistent Home and confirmed WEN ATA balance or explicit unavailable state |
| `/week` (or `/week/:n`) | the SOAR board, linked scores and Coin Wars totals |
| `/proof/:id` | room-specific receipts, attestation status and pending rewards |
| `/leaderboard` | top profiles |

## Hosting (devnet)

| Piece | Where |
|---|---|
| Game | https://crasho.vercel.app (Vercel project `crasho`, built with `VITE_CRASHO_SERVER=https://crasho.201-18-198-162.sslip.io`) |
| Server | https://crasho.201-18-198-162.sslip.io (`/health`, WebSocket `/mm`), Docker on the hackathon VPS in `/opt/hk/crasho`, `backend/deploy/` |
| Host wallet | `BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx`, generated on the VPS and never copied off it |
| Handover | `scripts/handover-host.ts` (admin moves the host role, funds it, tops up its Magic Action escrow): [tx](https://explorer.solana.com/tx/5GAUAHYGqEZYkWxnLzv1GznsoCpy6k7anhksfMdMcJXBmrGcVGz4P8x9dwWKMyufZnYKLcogUMrr4AK4g8mTcywU?cluster=devnet) |

Running the server locally now needs the same host key, so local play points `VITE_CRASHO_SERVER` at the VPS.
