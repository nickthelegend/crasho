# CRASHO backend v2 — every mechanic on chain, MagicBlock used properly

Status: spec (Dec 18, 2026). Inputs: GAME_DESIGN.md (wins on rules and numbers), ECONOMY.md, EARNING.md, ROSTER.md,
FEATURES-GAP.md (the audit: what is missing today, with line refs), prompts/06-homes-lava.md (3-floor homes).
Where docs disagree, GAME_DESIGN.md wins; write every decision you make into backend/DECISIONS.md.

## 0. Ground rules (hard)
- Anchor 0.32.1, `ephemeral-rollups-sdk =0.18.0` (features anchor-compat, vrf, crank, access-control),
  `session-keys =3.1.1`, Rust 1.89. Devnet only accepts SBPF v3: build with `npm run build:program` (anchor build for
  the IDL + scripts/build-v3.sh). Zero stack-frame warnings (`grep -c "Stack offset"` must be 0): big accounts are
  `#[account(zero_copy)]` + `AccountLoader`, explicit `_pad`, no bools/tuples in zero-copy structs.
- Rooms run on the MagicBlock TEE rollup (devnet-tee.magicblock.app, validator MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo).
  A commit may lock at most 64 accounts: never commit more than ~8 accounts in one intent.
- No mocks of chains or oracles; no fake success. Missing setup fails loudly ("Setup required: ...").
- Never open, print or copy anything in backend/.keys/ or any .env. Pass key files by path only.
- Do not deploy and do not run devnet transactions; the lead does that. You may run `cargo test`, `npx tsc -p .`,
  `npm run build:program`, and pure local scripts.
- Commit per logical step on your branch with a message describing only that diff.

## 1. Accounts

| Account | Seeds | Lives | Holds |
|---|---|---|---|
| Config | config | Solana | admin, host, keeper, match_secs, slot_ms, validator, feeds |
| **Home** (new, zero-copy) | home, owner | Solana; delegated into the room for a match, committed back at the bell | the persistent base: 12 pads (3 floors x 4), each `{creature, placed_at, held_since, owned u8, lev, lev_until, lev_entry, stolen_by}`; upgrades [speed, carry, floors, lock]; bank (Wen); cycle R + multiplier; Bench [8]; Cold Wallet [4]; discovery bitmap u64 + times_yoinked [u16;64] + losses; shield_secs_left (starts 600); airdrop_next ts; season points; lifetime stats; last_settled ts; in_room (room key or default) |
| BotHome | bothome, room, seat | rollup-only for the match | same layout as Home for bot seats; closed after |
| Profile (keep) | profile, owner | Solana | name + counters (games, wins, best worth, yoinks...) |
| Room (zero-copy) | room, id | Solana → rollup → Solana | street (40 listings per GD), Crash clock + Mega latch, rain schedule + 100-bit taken map, vault door state, chases/holds, runaways (closed-form), price buckets, bounty, per-seat match score; NO bases (they are Homes now) |
| Avatar | avatar, room, seat | rollup | x, z, **level** (0 street, 1-3 home floor, 4 green candle), stride credit, carry, yoink hold, steps |
| **RoomSecret** (new) | ephemeral account on the rollup | rollup only, never committed | the VRF seed stream, the upcoming listing queue, Insider hidden spots, Rug Vault contents. Created with `ephemeral_rollups_sdk::ephemeral_accounts::EphemeralAccount` (sponsor = keeper/host PDA) and made private with an access-control `EphemeralPermission` whose members list is empty (only the program writes it; no RPC client can read it). Pattern to copy: projects/clashy/chain/programs/clashy/src/lib.rs `CreateEphemeralPermissionCpi` around lines 1040-1110 (proven on devnet-tee). |
| Week | week, n | Solana | weekly season points + Coin Wars totals, written once per room in the settle Magic Action |

Home flow: `join_room` (host) checks `home.in_room == default`, credits idle income since `last_settled`
(design value; cap it), sets `in_room`, delegates the Home with the room. At the bell the room commits alone with the
settle Magic Action; `release_homes` and `release_avatars` send them home in groups of 4. `settle_room` updates
Profile, Week, and clears `home.in_room`. A Home stuck in a dead room can be force-released by the host after
`ends_at + 10 min` (commit+undelegate through the rollup) — write the recovery instruction and test its guard.

## 2. Mechanics (each must be enforced by the program, not the client)
1. **Movement + height.** `step(x, z, level)`: stride credit as today. Level changes by at most 1 per step and only
   at stairs (inside any base circle for levels 1-3; inside a high-ground circle for level 4); a level change costs
   20 dm of stride. Level 1-3 only inside a base circle; 4 only on high ground. `high` = level 4.
2. **Grab / carry / place** with carry cap; place on a chosen spot requires `level == floor_of(spot) + 1` inside your
   own base; 255 = first free spot on your current floor.
3. **Floors**: 4 + 4 + 4 spots; floor 2 / 3 bought with Wen at home (upgrade kind 2). All upgrades only at home.
4. **Income** every tick from Home pads x live coin mood multiplier x cycle multiplier (GD §5), Collection bonus.
5. **Yoink** (GD §3 Yoink): `yoink_start` reserves the pad (`stolen_by`), emits an owner alert event; the thief must
   stay in the victim's base at the pad's floor level for `yoink_hold_ms(pad)`; the crank cancels the hold if they
   leave; `yoink_cancel` exists; `yoink_finish` lifts it. The source pad stays reserved until the creature is placed
   or returned, so a return never destroys a creature. Owned (hold-to-own complete) creatures cannot be yoinked.
6. **Tag** is automatic in the crank tick: an owner (or any defender per GD) within 3.5 m of a thief carrying their
   creature returns it to its reserved pad. Keep `tag` only as a manual fallback.
7. **Diamond Lock** costs GD's price (500 Wen), duration per upgrade level; the robbed auto-lock starts at delivery.
8. **New-player shield**: 600 active seconds per Home across matches (decrement while in a live room).
9. **Crash** (GD §4): GD's cadence (48 s) and volatility-based height from a SOL return ring (12 x 5 s buckets per
   coin, 61 buckets for SOL), siren 5 s / rise 4 s / hold 4 s, sweep rules (carried creatures go back to their
   source pads or the street, never destroyed), "saved" payouts, Mega Crash on SOL 5-minute move strictly below -1%
   with a latch (one Mega per drop) and GD's Rare x2 bonus on the next listing refresh.
10. **Green Candle Rain**: on SOL 5-minute move strictly above +1%: a deterministic coin schedule from the secret seed
    + trigger time, 100 coins, a taken bitmap, `pick_coin(i)` checks distance to the coin's position at now. No
    global income multiplier.
11. **Rug Vault**: pressure plate opens the door for 8 s one-shot, then it re-arms after GD's cooldown; contents are
    in RoomSecret until the door opens.
12. **Send It** (GD §4): one contract per Home at a time, cooldown, refused on stale price (> 3 s), no selling during
    a contract; the crank evaluates barriers every tick from the price buckets; on liquidation the creature becomes a
    **runaway** `{creature, owner, start_ts}` whose position is a closed-form path down the street; `grab_runaway`
    checks distance to that position. `liquidate` stays as a public fallback.
13. **Pawn Shop sell**, **Moonswap** (3 of a tier -> 1 of the next per GD, using a VRF roll), **Airdrop** (schedule on
    Home, claim rolls VRF), **Next Cycle** (requirements and reset per GD §5; R and multiplier persist), **Collection**
    (bitmap + counts, GD bonus), **Bench**/**Cold Wallet** (capped), **season points** (GD score events) -> Week.
14. **Hold-to-own**: `held_since` per pad on the Home (persistent); Owned after GD's threshold; Owned = steal-proof.
    Label: practice ownership, no minting, no real money (EARNING.md).
15. **Listings** (40 per GD) rolled from the secret seed stream; Insider at hidden spots (revealed within 6 m);
    Whale only in a Mega Crash or by Moonswap; Genesis in the Dev hour (derived from the clock: Saturday 18:00-19:00
    UTC) or on a +/-5% SOL day.
16. **Bounty** on the richest base by production (GD), frozen at hold start.

## 3. MagicBlock, properly
- **Ephemeral Rollup**: room + avatars + homes delegated; all play is gasless on the rollup with session keys.
- **VRF**: base VRF seeds the room (as today) into RoomSecret; rollup VRF (`ER_VRF_QUEUE`) reseeds after each Crash
  and serves every reward roll (Moonswap, Airdrop, Insider, Whale) through request -> callback with a pending state.
  No reward is ever derived from public data alone.
- **Private ER (TEE + access control)**: RoomSecret as above. Public state only shows what players may know.
- **Ephemeral accounts**: RoomSecret, BotHomes.
- **Crank**: `tick` every 500 ms (contact, holds, Crash, rain, vault, Send It barriers, income); price refresh cranks
  (3 tasks x 11 feeds every 1 s) so nothing depends on the host being online.
- **Magic Actions**: the bell commits the room with `settle_room` attached (Profile + Week); homes/avatars follow.
- **Session keys**: SessionTokenV2 as today, server-sponsored.

## 4. Server + SDK
- Server: join flow with Homes; bots use exactly the same instructions as humans and follow GD §6 personas (fix the
  audit's mismatches: no special auto-tag, no x2 human weighting unless GD says so, Andy/Sally/Carl per GD); REST
  `/home/:wallet`, `/week/:n`; leaderboard from Week. Keep `/session` sponsorship and its rate limit.
- SDK: decoders for every account, `rules.*` mirrors of every program rule with unit tests that compare them to the
  Rust (golden vectors), browser-safe.
- Keep scripts/e2e-devnet.ts working against v2 (the lead runs it) and extend it to cover: floors, chosen spot,
  yoink + auto-tag, Diamond Lock, Send It, Moonswap, Airdrop, Next Cycle, settle with Homes persisted.

## 5. Done means
`cargo test` (rules unit tests for every mechanic, incl. attack cases: yoink from the wrong floor, finish after
leaving, place on an unbuilt floor, liquidation never destroys, return to a full home never destroys, reward roll
without VRF refused), `npm run build:program` with 0 stack warnings, `npx tsc -p .` clean, README + DECISIONS.md
updated, and a list of exactly what the lead must run on devnet.

## 6. MagicBlock facts already learned (do not relearn them the hard way)
- At most 10 sponsored commits per delegated account: never commit Homes/avatars/room on a timer; commit once at
  the bell with commit_and_undelegate (a delegated payer can use the magic fee vault).
- SDK 0.18 `#[vrf_callback]` bug: declare `vrf_program_identity` with `address = VRF_IDENTITY` where
  `const VRF_IDENTITY: Pubkey = ...scoped_vrf_identity_const(&crate::ID).0` (the current callbacks already work on
  devnet: keep their pattern).
- Crank: ScheduleCrankCpi signed by the delegated keeper PDA; scheduled ix accounts must match the `#[commit]` order
  (magic_program BEFORE magic_context); delegated PDA payer needs `.magic_fee_vault`.
- Delegate an account's dependents BEFORE the account they read (avatars before the room), and the bell commit of
  room + 8 avatars needed 82 locks (limit 64): that is why release_avatars exists.
- Rollup moves land bunched (jitter): movement uses the stride credit; keep it.
- Anchor `.rpc()` hangs on the rollup: send raw transactions and poll signature statuses.
