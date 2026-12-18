# Backend v2 — working plan (Claude builds it; branch backend-v2, worktree projects/scappa-v2)

Spec: ../BACKEND-V2.md. Audit: ../FEATURES-GAP.md. Rules: ../GAME_DESIGN.md (wins).

## Phase A — persistent Homes + correctness (in progress)
State:
- `Pad` 40 B: placed_at, held_since, lev_until i64; lev_entry u64; creature, lev, lifted (thief seat+1 while carried
  away: the pad stays reserved, no income), claim (seat+1 holding a yoink on it), owned, _pad[3].
- `Home` zero-copy. Humans `[b"home", owner]`, bots `[b"bothome", room, seat]`. owner, in_room, room_seat; bank `cash`,
  `pile` (income lands here; `collect` moves it to the bank from anywhere; never stolen, never spent — GD §5),
  lifetime `earned`; lock_until/lock_ready/robbed_at/robbed_by; shield_ms (600 000 for humans, 0 bots, ticks down
  while live); upgrades [speed, carry, floors, lock]; pads[12]; bench[8], cold[4]; discovered u64, times_yoinked
  [u16;64]; cycle; season_points; airdrop_next; send_ready; last_settled; bot; bump.
- Room loses `bases`; gains `homes [Pubkey;8]`, per-seat match `score [u64;8]`, yoinks/rugged/liquidated/swept [u16;8].
  Winner = highest match score (veterans' banks don't decide a match).
- Avatar: `level` (0 street, 1-3 home floor, 4 green candle) replaces `high`; carry_pad[3] (source pad of a yoink).
Flow: create_home (with create_profile) -> open_room sets room.homes -> create_bot_home per bot seat -> delegate homes +
avatars, then the room -> start_room / tick take 8 avatars + 8 homes as remaining accounts -> bell: room commits alone
with settle_room -> release_homes (<=4 per tx; sets in_room=default, last_settled) + release_avatars -> close_room
closes room, avatars, bot homes. release_homes also works for a dead room after ends_at + 600 s (recovery).
Rules: step(x,z,level) (±1 level, climb costs 20 dm stride, 1-3 only in a base circle, 4 only on high ground);
place(spot) needs level == floor+1 at home; yoink_start reserves (claim) + YoinkAlert, crank cancels if the thief
leaves/changes level, yoink_cancel, yoink_finish marks lifted; delivery clears the victim pad + robbed lock 20 s;
tag/sweep/auto-tag return = clear `lifted` (never destroyed); liquidation never destroys; Diamond Lock 500 Wen 60 s
+15 s/lvl, 120 s cooldown; shield 600 active s; upgrades only at home; 30 s fresh-placement protection.

## Phase B — market: price buckets + price cranks, Crash per GD (48 s, RV height, Mega latch strict), rain coins,
vault one-shot door, Send It rules + runaways (closed form), liquidation in the crank.
## Phase C — RoomSecret (ephemeral + private permission), VRF reward rolls, listings/Insider/Whale/Genesis/dev hour.
## Phase D — Moonswap, Airdrop, Next Cycle, Collection, Bench, Cold Wallet, hold-to-own, season points + Week.
## Phase E — server, bots, SDK, e2e; devnet deploy + live verification of every mechanic.

## Phase C decisions (Dec 18)
- Street = GD §3: 94 sockets (24/24/24/20/2), 40 listings a minute from shuffled five-row bags (normal, dump, Dev),
  species from complete shuffled decks per tier; all draws come from the private RoomSecret stream.
- RoomSecret = a PDA pre-funded with its permission rent, delegated with the room, sealed on the TEE rollup with an
  access-control permission that has **no members**; the rollup VRF callback mixes randomness into it (first seed
  before start_room, then one per Crash). Released and closed after the match, so past draws become auditable.
- Homes keep Nick's ring of 3-floor homes (not GD's garage rows). The street, refuges (26 green candles), vault wall and
  plates use GD distances at 5.83 dm per metre.
- Not built, with reason: the two launch-exclusive event editions (need serial-edition pads and a release manifest:
  Phase D+ if wanted) and Genesis on a +/-5% SOL day (the Market keeps 5 minutes of SOL, not 24 hours). Genesis comes
  only in the clock-derived Dev hour.
