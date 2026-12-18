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

## Phase D decisions (Dec 18)
- Income x 3^R / 2^R (exact) per completed Cycle; Next Cycle cards 1-10 name GD's 16 faces by roster id; the reset keeps
  R, the Collection, times yoinked, season score, shield age and the Airdrop clock.
- Moonswap and Airdrops roll through MagicBlock's rollup VRF: the request takes the inputs and locks the Home
  (`vrf_kind`); the callback places the copy (lowest free pad, then the Bench; with nowhere left it is sold on the spot,
  never lost). Bots' Airdrops are claimed by the host on the same 300-active-second clock.
- Hold-to-own per tier (1 h Common to 24 h Mythic+) of unbroken tenure: the crank marks it in a match, `mature_home`
  on Solana for Homes at rest. Owned copies keep the bit through the Bench and Cold Wallet.
- Floors are priced as GD's four pad openings each (46,280 then 303,301); other upgrades follow GD's 1.6^k curve with
  round-half-up and no compounding of rounded costs.
- Season points land on the Home at the bell; the settle Magic Action also writes the Week (top 20 + Coin Wars). A
  Week that nobody opened is skipped, never an error; the server opens this week and next.
- v2 Homes use new seeds (`home2`, `bothome2`), so v1 devnet Homes are left untouched.

## Phase E notes (Dec 18)
- Devnet: program data extended 647,344 -> 1,000,000 bytes; v2 deployed to CF654PLX...; Market created and delegated;
  the market crank runs in 3 feed parts at 1 Hz for 24 h at a time (the server tops it up when SOL goes stale).
- The SDK decodes accounts to plain numbers (every game value fits in 2^53) and mirrors the map/rules; a TS test checks
  the mirrors against numbers the program writes.
- The game client (`game/src/online/network.ts`) still speaks v1: the Astra round rewires it to the v2 SDK.
