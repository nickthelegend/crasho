# Round 13 · Judge 2 (chain, server, MagicBlock depth)

Reviewed 19 Dec 2026 against `backend-v2` at `0ceae8e`. Read-only, apart from this file.

**What I ran**
- `cargo test --lib`: 51/51 pass.
- `npm test` in backend: 11/11 pass.
- Read-only devnet reads: the Config account, the leftover room accounts, and the rollup state of those rooms through a throwaway auth keypair. No transactions were sent.
- Live `/health`: ok, host `BGjD…B1Nx`, queue 0, live 0.

Devnet Config `3Kw9jA9K…ZZ3H`: `match_secs = 300`, `slot_ms = 10`, validator `MTEW…3xzo` (TEE), `rooms = 72`.

## Score: 7.5 / 10

This is the deepest MagicBlock integration I have judged. Every primitive is used for a real game reason, not as decoration:
- The match lives on the ER.
- A private TEE account with an empty-member permission hides the street.
- Base VRF seeds the room, and rollup VRF reseeds it at every Crash and rolls Moonswap and Airdrop.
- Two keeper cranks run: the room at 2 Hz, guarded through the instructions sysvar, and the oracle market at 1 Hz across 33 feeds.
- A post-undelegate Magic Action writes Profiles and the Week.
- Session keys mean one signature per match.
- Real oracle prices drive the wave height and kind, coin mood, Send It and liquidations.

There is live evidence on devnet: 19+ rooms settled by Magic Action, per-tick compute measurements, and catch transactions.

It loses points for one structural flaw that undermines the whole idea of a persistent Home. **The program lets the host put anyone's Home into a room without the owner's consent. The server never checks who owns a wallet. Only the host can bring a Home back from the rollup.** Devnet already has four human Homes stuck delegated with no way for their owners to rescue them. Several other problems:
- A permanent brick on `vrf_kind`.
- A two-wallet insurance and revenge money pump.
- Global write locks in every tick.
- "Owned" is still a flag, not an asset.

Fix the consent and escape-hatch pair and the score is 8.5 or more.

---

## (a) Designed vs built (re-verified today; FEATURES-GAP.md is stale)

Legend: **Chain** = enforced by the program · **Srv** = server or bots · **Online** = online client (`game/src/online`) · **Practice** = local-only client (`game/src/game`).

| # | Mechanic (doc) | Chain | Srv | Online | Practice | Evidence / gap |
|---|---|---|---|---|---|---|
| 1 | Run + stride credit, 75% speed with loot (GD §3) | Yes | bots | Yes | Yes | lib.rs:849-875, logic.rs:224-278. No walls or collision, only bounds, gates and the vault wall (logic.rs:164, lib.rs:860-863) |
| 2 | Height: floors 1-3 in a base, candle level 4 (GD §2/§3, BV2 #1) | Yes | bots | Yes | Yes | logic.rs:192-205. Any base's stairs can be climbed (fine: a yoink checks the victim's floor at game.rs:47) |
| 3 | Grab street listing (GD §3) | Yes | bots | Yes | Yes | lib.rs:879-905. GD's 0.25 s grab cooldown is **missing**; the first transaction wins |
| 4 | Carry cap 1→3 | Yes | Yes | Yes | Yes | logic.rs:370 |
| 5 | Place on a chosen spot, Bench overflow | Yes | bots | Yes | Yes | game.rs:138-159. One copy per transaction (no on-chain "Place all") |
| 6 | Floors 4→12 (upgrade 2) | Yes | bots | Yes | Yes | economy.rs:78-98 |
| 7 | Income → pile → Collect → bank | Yes | bots | Yes | Yes | game.rs:546-577, lib.rs:1039-1054 |
| 8 | Coin mood ×1.5/×1/×0.7 | Yes | – | Yes | Yes | market.rs:115 |
| 9 | Oracle market, 1 Hz, 33 feeds, freshness | Yes (crank) | schedules | display | Yes | lib.rs:239-268, market.rs:19-44 |
| 10 | Yoink hold, reservation, alert, cancel, continuity | Yes | bots | Yes | Yes | lib.rs:942-991; holds break in the tick (game.rs:627-638) |
| 11 | Tag: auto in the tick + manual | Yes | bots | Yes | Yes | game.rs:640-655, lib.rs:995-1014. No line of sight and **no 8 s re-hold ban** (practice has it: game/src/game/tick.ts:222) |
| 12 | Confirmed loss, robbed lock at delivery | Yes | – | Yes | Yes | game.rs:173-223 |
| 13 | Crash 45/48 s, 3 wave kinds, v frozen at the siren | Yes | reseed | Yes | Yes | game.rs:680-749 |
| 14 | Swept rules / 1.2 s stun | Partial | – | Yes | Yes | game.rs:503-513. **No stun on chain** |
| 15 | "Saved" payout | Yes | – | Yes | Yes | game.rs:732-748 |
| 16 | Mega Crash latch, Whale, Rare ×2 | Yes | – | Yes | Yes | game.rs:657-678, 461-470 |
| 17 | Green Candle Rain coins | Yes | – | Yes | Yes | game.rs:751-771. Schedule from the **public** room key (game.rs:305), not the secret seed as BACKEND-V2 #10 said |
| 18 | Rug Vault plate, 8 s door, re-arm | Yes | bots | Yes | Yes | game.rs:780-802 |
| 19 | 40 listings a minute from private bags | Yes (TEE) | – | Yes | Yes | game.rs:387-460 |
| 20 | Hidden Insider (6 m reveal) | Yes (TEE) | – | Yes | Yes | game.rs:472-491 |
| 21 | Genesis | Dev hour only | – | – | Yes | game.rs:428-430. Not surfaced online |
| 22 | Dev hour derived from the clock | Yes | – | **No UI** | Yes | logic.rs:81. Not referenced in `game/src/online` |
| 23 | Limited event editions (GD §7) | **No** | – | – | Yes | practice `game/state.ts` only |
| 24 | Send It 2/5/10×, one per Home, cooldown, window | Yes | bots | Yes | Yes | lib.rs:1303-1328 |
| 25 | LIQUIDATED + closed-form runaway | Yes | liquidator | Yes | Yes | lib.rs:1332-1375, logic.rs:128 |
| 26 | Diamond Lock 500 Wen, visitors ejected | Yes | bots | Yes | Yes | lib.rs:1018-1036, game.rs:616-625 |
| 27 | 600 s new-player shield, persistent | Yes | – | Yes | Yes | game.rs:574. **Drains in rooms the owner never asked to join** (see S1) |
| 28 | 30 s fresh-placement safety | Yes | Yes | Yes | Yes | game.rs:57 |
| 29 | Bounty by production, frozen at hold start | Yes | – | Yes | Yes | game.rs:36-40, 72-74 |
| 30 | Revenge (90 s) | Partial | – | **no toast** | Yes | One `robbed_by` slot per Home (game.rs:205), not per ordered pair |
| 31 | Rug Insurance | Yes | bots | Yes | Yes | lib.rs:1187-1213, game.rs:191-194. **Exploitable** (S4) |
| 32 | Cold Wallet (2 bays, half rate) | Yes | – | Yes | Yes | lib.rs:1216-1239 |
| 33 | Magnet upgrade (GD §5 curves) | **No** | – | – | Yes | only 4 upgrade kinds (economy.rs:78) |
| 34 | Pawn Shop sell, at the shop only | Yes | bots | Yes | Yes | lib.rs:1058-1078 |
| 35 | Moonswap 3→1, VRF | Yes | bots | Yes | Yes | lib.rs:1082-1136 |
| 36 | Airdrop, every 300 active s, VRF | Yes | bots | Yes | Yes | lib.rs:1140-1183 |
| 37 | Next Cycle cards, 1.5^R | Yes | – | Yes | Yes | economy.rs:216-262 |
| 38 | Collection book (64 bits) | Yes | – | Yes | Yes | economy.rs:126-138 |
| 39 | Session points (GD §11) | Yes | – | Yes | Yes | game.rs:259-282 |
| 40 | Week season table + Coin Wars | Yes (Magic Action) | opens weeks | Yes | Yes | lib.rs:1402-1445. Not atomic (S7) |
| 41 | Hold-to-own → **Owned** | Flag only | – | Yes | Yes | economy.rs:64-75 |
| 42 | Owned = real collectible in your wallet (EARNING core loop #2) | **No** | – | – | – | no mint, no asset program |
| 43 | Owned Market, fees, season USDC, bounty pot, creator codes | **No** | – | – | – | EARNING tables, unbuilt |
| 44 | Profiles + leaderboard | Yes | `/leaderboard` | Yes | local | lib.rs:1426-1442 |
| 45 | 7 bot personas, same rules | n/a (host-signed) | Yes | – | Yes | bots.ts |
| 46 | Autopilot / base skins | No | – | – | Yes | practice only |
| 47 | Share cards / loss receipts (GD §7) | events only | – | **No** | Yes | `ui/cards.ts` is used only by `ui/panels.ts`; `online/` never imports it |
| 48 | Room lifecycle (VRF→ER→crank→Magic Action→close) | Yes | Yes | Yes | n/a | host.ts |
| 49 | Player consent to enter a room / wallet auth | **No** | **No** | – | – | S1 |
| 50 | Owner self-rescue of a delegated Home | **No** | – | – | – | S2 |

Net result: the round-4/v2 work closed about 40 of the old audit's gaps. What is still missing is the *ownership layer* (42, 43, 49, 50) plus small GD polish (3, 11, 14, 23, 33, 47).

---

## (b) Security findings by severity

### Critical

**S1. Anyone can force anyone's persistent Home into a room and have it raided while they are absent.**
- `ws /mm` accepts any `wallet` string with no signature (index.ts:240-245).
- The host then creates the victim's Home and Profile and calls `join_home` (host.ts:97-104, 217).
- `JoinHome` needs only the host's signature (lib.rs:1796-1806, 482-504). The owner never consents.

Attack, with no skill needed:
1. Queue the victim's wallet in `bots` mode twice. The shield drains by `dt` on every tick for every Home in the room (game.rs:574), and `match_secs = 300`, so two matches burn the 600 s shield.
2. Queue them a third time. Bots raid humans first with ×2 weight (bots.ts:327, 433-435). The idle victim cannot lock or tag.
3. Every non-Owned copy is delivered into throwaway bot Homes, which `close_room` deletes (lib.rs:1471-1486). The copies are destroyed.

PvP variant: one attacker opens 8 sockets with 7 victim wallets plus their own, and raids 7 undefended Homes at once. The same hole also lets anyone lock any Home (`HomeBusy`, lib.rs:494) for about 5 minutes at a time, indefinitely.

### High

**S2. Human Homes can be stuck delegated forever; only the host can free them.**
- `release_homes` is host-only (lib.rs:769-802).
- `unjoin_home` only works on Solana, where a delegated Home is owned by the delegation program, so `load_mut` fails (lib.rs:558-571).

Live evidence (devnet, read today):
- Rooms 32 and 33 are `settled` on Solana. All 17 of their parts (8 avatars, 8 Homes, secret) are still delegated.
- Room 35 is `seeded` on Solana and was **never delegated**, but its 17 parts are.
- The human Homes `HgKK…5VMe` (cash 369), `B5i4…6xpVW`, `CBRb…9gCS` and `4STT…7gt` read `inRoom = Ftf2…/3zzt…/G937…` on the rollup.
- `recover()` gives up on room 35 with "Room has not been delegated. Cannot abort on the rollup yet." (host.ts:337).
- The recovery map lives only in memory (index.ts:103). After a restart nobody retries.

About 0.034 SOL is also locked per room in rent (17 parts plus the room).

**S3. A lost VRF callback permanently bricks a Home.** `vrf_kind` is set by `moonswap`/`claim_airdrop` (lib.rs:1105, 1152) and is cleared **only** in the callbacks (lib.rs:1127, 1172). Neither `release_homes` (lib.rs:779-792) nor `join_home` (lib.rs:495-501) resets it. If a callback misses the bell, or the Home leaves first, that Home fails three checks in every future match:
- `moonswap` fails with `VrfInflight`.
- `claim_airdrop` fails with `VrfInflight`.
- `next_cycle` fails with `Claimed` (lib.rs:1291).

The 3 inputs and the fee of the lost Moonswap are already burned (lib.rs:1101-1104).

**S4. Two-wallet insurance and revenge money pump.**
- Premium is 8×rate (economy.rs:268). The payout to the victim is 40×rate and the creature still exists (game.rs:191-194).
- Revenge pays +2× the sell value = 80×rate (game.rs:205-210).

Round trip between wallets A and B on a Legendary (rate about 700):
1. A insures the copy.
2. B yoinks it and delivers.
3. Within 90 s, A yoinks it back from B, who also insured.

A nets about +112r ≈ 78k Wen per minute and B about +32r. That is more than the copy's own income (42k a minute), plus 310+ points per cycle for the Week table. S1 makes getting two wallets into one room trivial. Per EARNING.md, the Week table is meant to pay USDC.

**S5. Host-paid rent and capacity DoS.**
- Every queued wallet gets a sponsored Home and Profile, about 0.008 SOL that is never reclaimed (host.ts:83-104).
- `/session` sponsors a token per *owner* every 10 minutes, but owners are free to generate (index.ts:184-191).
- `MAX_ROOMS = 4` (index.ts:33). A few sockets occupy every room slot.

### Medium

**S6. Global write locks serialise every room.** The scheduled tick marks `keeper` and the validator's `magic_fee_vault` writable (lib.rs:616, 621), and `tick` writes `keeper.ticks` / `keeper.finished` (lib.rs:659, 671). Every room's 2 Hz tick, and the market crank's `keeper`, contend on the same accounts. That works at 4 rooms but does not scale; it is the opposite of "8 players move in parallel".

**S7. The Week can be skipped, because the Magic Action is not atomic.** `settle_room` is permissionless and silently ignores a missing or wrong Week account (lib.rs:1411-1425). The host's own comment says actions "are not atomic with the undelegation" (host.ts:377). Anyone can settle first without the Week, and that room's season points and Coin Wars are lost.

**S8. Stale entry price for Send It (latency arbitrage).** The entry is the last 1 Hz crank sample `m.px[c]`, which can be up to 3 s old (lib.rs:1321, market.rs:19-21). A player watching the faster base-layer oracle can open 10× only on upticks. The liquidation line, 0.1%, sits below a price that has already moved up.

**S9. Thin compute headroom in busy rooms.**
- After the bell split: 1,201 ticks, bell ticks 2/2 OK, but non-bell max **312,276 CU**, 78% of the 400k limit (qa/round12/tick-cu.json, after `cut_slot`).
- Before the split, 125 ticks went over 300k and 15 bell ticks failed at 399,523.
- Only 2 post-fix bell samples exist, and no full 8-human, 12-pad room has been measured.

**S10. No Solana-side abort.** `abort_room` is rollup-only (lib.rs:723-739), and `close_room` needs `SETTLED` (lib.rs:1473). A room that fails before `delegate_room` can never be closed, as room 35 shows. Its secret, avatars and bot Homes leak.

**S11. Free farm against bots.** Bot Homes start with 3 VRF copies that are raidable at once (shield 0, `placed_at = now - FRESH_SAFE`, lib.rs:515-526). Solo rooms therefore pay unlimited copies and points into persistent Homes and the Week. Before any real-money Market this needs a cap per wallet per day, or bot loot that is excluded from Owned and the Week.

### Low / to verify

**S12. Unverified simulation side channel.** The TEE hides the RoomSecret from RPC reads, but the program still branches on it. `scheduled_by_keeper`'s Hydra branch accepts a top-level `tick` when the previous instruction is a Hydra trigger for this room's crank (lib.rs:1770-1777). If an authenticated user can get a Hydra trigger to succeed in a `sigVerify:false` simulation, then `[step(me→x), hydraTrigger, tick]` emits `InsiderFound` or `VaultRevealed` from the secret. Confirm with MagicBlock, or add a `last_tick_slot` guard so a tick only runs once per scheduled slot.

**Minor issues:**
- `liquidate` doesn't check `now < lev_until` (lib.rs:1340-1343), so there is a ≤0.5 s window after expiry.
- `yoink_cancel` skips the status check and its own `check_home` (lib.rs:982-991).
- `create_profile` lets anyone squat a name (lib.rs:271-277). The name is renameable.
- When `room_clock` returns `None`, the release guards are skipped entirely (lib.rs:429, 748, 775). This is host-only.

### What is solid
- Every player action goes through `authorize` with PDA-derived `SessionTokenV2` checks (lib.rs:1567-1583).
- Avatars are seat-bound by seeds, and Homes are bound by `room.homes[seat]` (lib.rs:1493).
- VRF callbacks require `address = VRF_IDENTITY` (lib.rs:1965, 1997, 2075).
- Ticks are bound to the keeper's crank (lib.rs:1760-1778).
- Holds reserve pads, so nothing is destroyed by a raid.
- Owned copies are steal-proof.
- `overflow-checks = true` (Cargo.toml:7).

---

## (c) MagicBlock depth, and what would impress judges more

| Primitive | Used | Depth |
|---|---|---|
| Ephemeral Rollup | room, 8 avatars, 8 Homes, secret, market, keeper delegated | Deep: moves write only the avatar; 10 ms slots drive the movement maths |
| Private ER / TEE | RoomSecret with a no-member permission (lib.rs:402-423); committed back for audit | Real, but one account only; the client never checks attestation |
| VRF | base seed, rollup reseed every Crash, Moonswap and Airdrop callbacks | Deep, with a workaround for the SDK 0.18 identity CU bug (lib.rs:43-47) |
| Cranks | room 2 Hz + market 1 Hz (3 parts), keeper PDA as delegated fee payer, instructions-sysvar guard | Very deep |
| Magic Actions | settle Profiles + Week after undelegation | Real, but not atomic (S7) and only stats; nothing of value moves |
| Session keys | gpl_session V2, server-sponsored | Standard |
| Oracle | 33 MagicBlock feeds drive wave, mood, Send It, liquidation, Mega/Rain | The most creative part |

To make it more impressive:
1. Have the settle Magic Action **mint Owned copies as Metaplex Core assets**. EARNING's "Steal it. Hold it. Own it." is then real on Solana, and the Magic Action does more than write stats.
2. Ship a **provably fair replay page**. After `release_secret`, recompute every listing, Insider and vault draw from the on-chain VRF outputs and show a match against the `Listed` events.
3. Show the TEE attestation in the client: a badge reading "street sealed in TEE · verified".
4. Make matchmaking trustless: an owner-signed join ticket checked on chain (fix 1). It is a good story for a judge: "the server can't seat you without your signature".
5. Use a per-room keeper or fee payer to remove the global locks (S6). A demo with 20 rooms in parallel would then show the ER really scaling.

---

## (d) Single biggest structural gap

**Custody of the persistent Home sits with one hot host key, and the owner has no say in it.** The program never asks the owner before their Home enters a room (S1), and never lets them take it back from the rollup (S2). Their shield, stock and lock state are spent in matches they never joined. The four stuck Homes on devnet show the failure mode is already happening. Everything else (VRF, TEE, cranks, Magic Actions) is built on top of this trust model. A judge who asks "what stops the operator or a griefer from emptying my base?" gets no on-chain answer today.

---

## TOP 12 fixes, ranked by impact

| # | Fix | Evidence | Exact change | Effort |
|---|---|---|---|---|
| 1 | **Owner consent to join** | S1 | `JoinHome`: add `owner_ticket` verified via the Ed25519 sysvar (owner signs `"crasho-join" ‖ room_id ‖ expiry`), or require a valid `SessionTokenV2` for `home.owner` among the accounts. The server sends a challenge nonce on `queue` and requires the signed reply before `push` (index.ts:240-245) | M |
| 2 | **Owner escape hatch on the rollup** | S2, devnet rooms 32/33/35 | New `owner_release_home`: signer == `home.owner` (or their session); allowed when `can_release(...)` or `now ≥ room.created + RECOVER_AFTER` if the room never went LIVE; clears `in_room`, `claim`, `lifted`, `vrf_kind`, then commit+undelegate | S |
| 3 | **Clear `vrf_kind` on release/join** | S3 | In `release_homes` (lib.rs:779-792) and `join_home` (lib.rs:495-501), set `vrf_kind = 0`. Refund a pending Moonswap as `cash += fee` and land one copy of `swap_tier` at the floor rate, or re-request | S |
| 4 | **Solana-side abort + persistent recovery** | S10, room 35 | `abort_room_base` (host, Solana, room owned by program, status OPEN/SEEDED) sets SETTLED. In `recover()`, when `local && parts delegated`, run `release_*` on the ER and then abort on base. Keep `recovering` on disk and sweep `config.rooms` at startup | M |
| 5 | **Kill the insurance and revenge pump** | S4 | Payout to the victim = `min(40×rate, premium×4)`, and none when the thief's Home has been robbed by the victim within 300 s. Revenge bonus only if the victim's previous theft was ≥ the same tier and was not insured | S |
| 6 | **Remove global write locks** | S6 | Scheduled tick: keeper `AccountMeta::new_readonly` (signer only via PDA seeds at the bell); drop `keeper.ticks/finished` writes, or move them to a per-room counter; fee vault writable only in the bell intent | M |
| 7 | **Atomic, unskippable Week** | S7 | `settle_room`: require the Week PDA, `require_keys_eq!` against `week_of(ends_at)`, and ensure it exists by opening the week in `start_room`'s preflight. Restrict the caller to the Magic Action escrow authority or the host | S |
| 8 | **Rate-limit the sponsored rent** | S5 | The server sponsors a Home or Profile only after fix 1's signature, with a per-IP cap and a lamport budget; `/session` keyed on the owner signature, not just the owner string | S |
| 9 | **Send It entry at the next sample** | S8 | Store `lev_entry = 0`, `lev_armed_at = now`; the next tick with `m.ts[c] > armed_at` sets the entry (commit-reveal against the oracle) | S |
| 10 | **Compute margin and a full-room CU test** | S9 | Run an 8-human, 12-pad, all-Send-It devnet room and record tick-cu. Split `mature`, events and listings across alternate ticks (`r.ticks & 1`); stop allocating a `Vec` in `economy::mature` in the tick | M |
| 11 | **Owned → real asset** | Row 42 | At settle, a Magic Action CPIs Metaplex Core `create` for copies that became Owned this match (into the owner's wallet), and removes them from the steal set. This is the project's own EARNING thesis | L |
| 12 | **Close the GD polish gaps that show in a demo** | Rows 3, 11, 14, 33, 47 | On chain: 8 s re-hold ban per (thief, victim) in the Avatar, 1.2 s post-sweep stun (`stun_until` checked in `step`), 0.25 s grab cooldown. Online: wire `ui/cards.ts` loss receipts to `Rugged` events; add a Magnet upgrade kind or drop it from GD | M |
