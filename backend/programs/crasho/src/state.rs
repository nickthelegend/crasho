use anchor_lang::prelude::*;

use crate::catalog::COIN_COUNT;
use crate::logic::STREET_SLOTS;

pub const CONFIG_SEED: &[u8] = b"config";
pub const KEEPER_SEED: &[u8] = b"keeper";
pub const PROFILE_SEED: &[u8] = b"profile";
pub const ROOM_SEED: &[u8] = b"room";
pub const AVATAR_SEED: &[u8] = b"avatar";
/// v2 seeds: v1 floor-program Homes on devnet have a different layout and stay untouched.
pub const HOME_SEED: &[u8] = b"home2";
pub const BOT_HOME_SEED: &[u8] = b"bothome2";
pub const WEEK_SEED: &[u8] = b"week";

pub const SEATS: usize = 8;
/// A home has up to 3 floors of 4 spots: the ground floor is free, floors 2 and 3 are bought with Wen.
pub const PADS_PER_FLOOR: usize = 4;
pub const MAX_FLOORS: usize = 3;
pub const MAX_PADS: usize = PADS_PER_FLOOR * MAX_FLOORS;
pub const MAX_CARRY: usize = 3;
pub const BENCH: usize = 8;
/// GD: two permanent Cold Wallet bays per base.
pub const COLD_WALLET: usize = 2;
/// Avatar heights: 0 street, 1-3 a home floor, 4 on top of a green candle (high ground).
pub const LEVEL_CANDLE: u8 = 4;

pub mod room_status {
    /// Opened on Solana by the matchmaker, waiting for its VRF seed.
    pub const OPEN: u8 = 0;
    /// Seeded by MagicBlock VRF; being delegated to the rollup.
    pub const SEEDED: u8 = 1;
    /// Running on the Ephemeral Rollup.
    pub const LIVE: u8 = 2;
    /// The bell rang; committed back to Solana.
    pub const ENDED: u8 = 3;
    /// Profiles updated by the settle Magic Action.
    pub const SETTLED: u8 = 4;
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// The matchmaker: opens rooms, seeds them, runs the bots' seats.
    pub host: Pubkey,
    /// Every room is delegated to this rollup validator.
    pub er_validator: Pubkey,
    /// MagicBlock VRF queue on Solana (room seeds) and on the rollup (reseeds at every Crash).
    pub vrf_queue: Pubkey,
    pub er_vrf_queue: Pubkey,
    pub match_secs: u32,
    /// Rollup slot length used to time movement (devnet TEE: 50 ms).
    pub slot_ms: u16,
    /// "Dev is doing something" hour: double rare odds, Genesis spawns.
    pub dev_hour: bool,
    /// The SOL feed the Crash reads (MagicBlock oracle, PriceUpdateV2).
    pub sol_feed: Pubkey,
    pub max_price_age: i64,
    pub rooms: u64,
    pub bump: u8,
}

/// Signs and pays for the rollup crank that ticks every live room (delegated to the rollup once).
#[account]
#[derive(InitSpace)]
pub struct Keeper {
    pub bump: u8,
    pub ticks: u64,
    pub finished: u64,
}

/// A player's lifetime record on Solana, updated by the settle Magic Action after every match.
#[account]
#[derive(InitSpace)]
pub struct Profile {
    pub owner: Pubkey,
    pub name: [u8; 16],
    pub games: u32,
    pub wins: u32,
    pub best_worth: u64,
    pub total_worth: u64,
    pub yoinks: u32,
    pub rugged: u32,
    pub liquidated: u32,
    pub bump: u8,
}

/// A base pad (zero-copy: explicit padding, no implicit gaps; the TS coder reads it as plain borsh).
#[zero_copy]
#[derive(Default)]
pub struct Pad {
    /// When the current owner placed it (30 s fresh protection runs from here).
    pub placed_at: i64,
    /// Hold-to-own: when this owner's unbroken tenure began (persists across matches).
    pub held_since: i64,
    /// Send It: its window end and the coin's price when it started.
    pub lev_until: i64,
    pub lev_entry: u64,
    /// Creature id (1..=64), 0 = empty.
    pub creature: u8,
    /// Send It leverage (2, 5, 10; 0 = none).
    pub lev: u8,
    /// Seat + 1 of the thief carrying it away: the pad stays reserved (no income) until it is delivered or returned.
    pub lifted: u8,
    /// Seat + 1 of a runner holding a yoink on it right now.
    pub claim: u8,
    /// Hold-to-own finished: steal-proof and claimable on Solana.
    pub owned: u8,
    /// Home journal bytes. Use Home::replace when moving or clearing a copy.
    pub _pad: [u8; 3],
    /// Rug Insurance on this copy runs until then (0 = none).
    pub insured_until: i64,
}

#[zero_copy]
#[derive(Default)]
pub struct Listing {
    pub listed_at: i64,
    pub creature: u8,
    /// Which of the 94 street sockets it sits on (logic::socket_pos).
    pub socket: u8,
    pub _pad: [u8; 6],
}

/// A player's persistent base: 3 floors of spots, the brainrots on them, the bank, upgrades and long-game progress.
/// It lives on Solana and is delegated into a room's rollup for a match (other players can raid it then), and the
/// bell commits it back. Bots get a throwaway one per room.
#[account(zero_copy)]
pub struct Home {
    pub owner: Pubkey,
    /// The room it is delegated into (default = at rest on Solana).
    pub in_room: Pubkey,
    /// Spendable Wen.
    pub cash: u64,
    /// Income lands here; `collect` banks it (GD: the pile is never stolen or spent).
    pub pile: u64,
    /// Lifetime Wen earned.
    pub earned: u64,
    pub season_points: u64,
    /// Banked pile income not yet worth a point (+1 per 5,000 Wen).
    pub collect_rem: u64,
    /// Collection: one bit per creature id - 1.
    pub discovered: u64,
    pub lock_until: i64,
    pub lock_ready: i64,
    pub robbed_at: i64,
    pub last_settled: i64,
    /// The active second (see active_s) at which the next Airdrop is due.
    pub airdrop_next: i64,
    pub send_ready: i64,
    pub pads: [Pad; MAX_PADS],
    pub times_yoinked: [u16; 64],
    /// New-player shield, in active milliseconds left (600 s for a new human, 0 for bots).
    pub shield_ms: u32,
    /// Seconds this Home has spent in live matches (drives the Airdrop schedule).
    pub active_s: u32,
    /// Completed Next Cycles (R): income x 1.5^R.
    pub cycle: u16,
    pub airdrops: u16,
    /// Run Speed, Carry, Floors, Lock Time.
    pub upgrades: [u8; 4],
    /// Non-earning overflow and Cold Wallet bays: creature ids, bit 7 = Owned.
    pub bench: [u8; BENCH],
    pub cold: [u8; COLD_WALLET],
    /// Who robbed this base last (seat + 1 in the current room), for the revenge bonus.
    pub robbed_by: u8,
    /// Its seat in the current room.
    pub seat: u8,
    pub bot: u8,
    pub bump: u8,
    /// A VRF roll in flight (1 Moonswap, 2 Airdrop) and the Moonswap's output tier.
    pub vrf_kind: u8,
    pub swap_tier: u8,
    /// Once-per-Cycle score flags (first Cold Wallet deposit, first insurance) and the complete-Collection award.
    pub cold_scored: u8,
    pub insured_scored: u8,
    pub collection_done: u8,
    pub _pad: [u8; 5],
}

pub const HOME_SPACE: usize = 8 + core::mem::size_of::<Home>();

/// A price and its publish time.
#[zero_copy]
#[derive(Default)]
pub struct Px {
    pub price: u64,
    pub ts: i64,
}

impl Px {
    pub fn t(&self) -> (u64, i64) {
        (self.price, self.ts)
    }
}

impl From<(u64, i64)> for Px {
    fn from(v: (u64, i64)) -> Self {
        Px { price: v.0, ts: v.1 }
    }
}

/// A liquidated brainrot running loose down the street (its position is a closed-form path from `start`).
#[zero_copy]
#[derive(Default)]
pub struct Runaway {
    pub start: i64,
    /// Where it landed after leaping its gate (the exterior stripe).
    pub x: i32,
    pub z: i32,
    pub id: u32,
    /// 0 = none.
    pub creature: u8,
    /// Its former owner's seat + 1.
    pub from: u8,
    pub _pad: [u8; 2],
}

/// A match. Zero-copy (borsh-deserialising rooms overflowed the 4 KB SBF stack).
#[account(zero_copy)]
pub struct Room {
    pub id: u64,
    pub created: i64,
    pub started: i64,
    pub ends_at: i64,
    pub next_listing: i64,
    pub last_income: i64,
    /// The Crash: the current or next siren (launch 5 s later); crash_end is when the live one clears (0 = none live).
    pub crash_at: i64,
    pub crash_end: i64,
    /// Five-minute SOL latch: the next Mega/Rain needs this time and a reading back inside +/-1% (ev_back).
    pub ev_ready_at: i64,
    /// Green Candle Rain's start (0 = none) and its 100 coins' taken bits.
    pub rain_start: i64,
    pub rain_taken: [u64; 2],
    /// Rug Vault door: open until, when it last closed, since when the plate has been held, the listing cycle whose
    /// opening already scored.
    pub vault_open_until: i64,
    pub vault_closed_at: i64,
    pub plate_since: i64,
    pub vault_paid: i64,
    /// Latest SOL (for spawn randomness).
    pub sol: Px,
    /// Each seat's Home (persistent for humans, per-room for bots).
    pub homes: [Pubkey; 8],
    /// Wen each seat earned this match.
    pub score: [u64; 8],
    /// Each seat's production (base Wen/s of its pads), refreshed every tick: the Bounty targets the top one.
    pub prod: [u64; 8],
    /// Coin Wars: Wen produced this match per coin, across all seats (before collection).
    pub coin_wen: [u64; crate::catalog::COIN_COUNT],
    /// When each seat's gate opens again (Diamond Lock or the robbed auto-lock, whichever ends later).
    pub gate_until: [i64; 8],
    pub runaways: [Runaway; 8],
    pub street: [Listing; STREET_SLOTS],
    pub insider: Listing,
    /// Seat owners (wallets); bots' seats are the host's.
    pub players: [Pubkey; 8],
    /// MagicBlock VRF seed from Solana at open: public, used only for bot starter pads. Street draws come from the
    /// private RoomSecret.
    pub seed: [u8; 32],
    /// Session points (GD score table): decide the winner.
    pub points: [u32; 8],
    pub nonce: u32,
    pub ticks: u32,
    pub runaway_ids: u32,
    /// A revealed Insider (creature 0 = none showing): it hid at (insider_x, insider_z) and a runner found it.
    pub insider_x: i32,
    pub insider_z: i32,
    pub yoinks: [u16; 8],
    pub rugged: [u16; 8],
    pub liquidated: [u16; 8],
    pub swept: [u16; 8],
    pub deliveries: [u16; 8],
    pub reseeds: u16,
    pub crashes: u16,
    /// v of the live or last Crash, basis points of the 0.6% realised-volatility cap (frozen at its siren).
    pub crash_v: u16,
    pub bump: u8,
    pub status: u8,
    /// 0 = PvP (humans, bots fill the empty seats), 1 = solo vs bots.
    pub mode: u8,
    pub humans: u8,
    pub bots: u8,
    pub vrf_pending: u8,
    /// The live Crash is a Mega; the next siren will be one; the next listing refresh doubles Rares.
    pub crash_mega: u8,
    pub mega_pending: u8,
    pub dump_bonus: u8,
    pub ev_back: u8,
    pub plate_armed: u8,
    pub winner: u8,
    /// The Rug Vault holds a listing behind its shut door (its face stays secret until the door opens).
    pub vault_stocked: u8,
    /// "Dev is doing something" hour was on at the last listing refresh.
    pub dev_hour: u8,
    /// The live or last Crash's wave: 0 Slow, 1 Medium, 2 Fast (rolled at its siren).
    pub crash_kind: u8,
    /// Little-endian slot. The previously unused high byte is the siren latch.
    pub last_tick_slot: [u8; 6],
    pub reseed_due: u8,
}

/// A room's hidden state on MagicBlock's TEE rollup: delegated with the room and made private by an access-control
/// permission with no members, so no RPC client can read it while the match runs. Holds the seed stream (re-rolled by
/// the rollup VRF at every Crash), the listing bags, the hidden Insider and the Rug Vault's contents.
pub const SECRET_SEED: &[u8] = b"secret";

#[account(zero_copy)]
pub struct RoomSecret {
    pub room: Pubkey,
    pub seed: [u8; 32],
    pub nonce: u64,
    pub insider_x: i32,
    pub insider_z: i32,
    /// Row order of each mode's five-row bag (normal, after a dump, Dev hour).
    pub bag: [[u8; 5]; 3],
    /// Legacy species decks and deck_pos are reserved to preserve the account layout.
    pub deck: [[u8; 16]; 8],
    pub bag_pos: [u8; 3],
    pub deck_pos: [u8; 8],
    /// The hidden Insider (0 = none) and the Rug Vault's hidden listing and its socket.
    pub insider: u8,
    pub vault: u8,
    pub vault_socket: u8,
    /// VRF has seeded it on the rollup; its permission is private.
    pub seeded: u8,
    pub sealed: u8,
    pub bump: u8,
}
pub const SECRET_SPACE: usize = 8 + core::mem::size_of::<RoomSecret>();

/// MagicBlock oracle history every room reads: filled once a second by the keeper's crank on the rollup.
pub const SOL_RING: usize = 301;
pub const BUCKETS: usize = 13;
pub const MARKET_SEED: &[u8] = b"market";

#[account(zero_copy)]
pub struct Market {
    pub samples: u64,
    /// Every coin's latest accepted price and its publish time.
    pub px: [u64; COIN_COUNT],
    pub ts: [i64; COIN_COUNT],
    /// SOL's accepted price per wall-clock second (ring indexed by second).
    pub sol: [u64; SOL_RING],
    /// Every coin's last price in each 5-second bucket (13 buckets: now and 60 s back).
    pub bucket: [[u64; BUCKETS]; COIN_COUNT],
    /// Which second each SOL slot holds, and which bucket number each coin slot holds (u32 keeps the account under the
    /// 10 KB an instruction may allocate).
    pub sol_sec: [u32; SOL_RING],
    pub bucket_no: [[u32; BUCKETS]; COIN_COUNT],
    pub bump: u8,
    pub _pad: [u8; 7],
}

pub const MARKET_SPACE: usize = 8 + core::mem::size_of::<Market>();

pub const ROOM_SPACE: usize = 8 + core::mem::size_of::<Room>();

/// One seat's runner, born on the rollup. Moves only write here, so eight players move in parallel on the rollup.
#[account]
#[derive(InitSpace, Default)]
pub struct Avatar {
    pub room: Pubkey,
    pub seat: u8,
    pub authority: Pubkey,
    pub bot: bool,
    pub x: i32,
    pub z: i32,
    /// 0 street, 1-3 a home floor, 4 on a green candle.
    pub level: u8,
    pub last_slot: u64,
    /// Bumps every time the avatar is teleported (swept home by a Crash), so clients snap instead of lerping.
    pub respawns: u16,
    pub carry: [u8; MAX_CARRY],
    /// Seat + 1 of the base each carried brainrot was yoinked from (0 = picked up on the street).
    pub carry_from: [u8; MAX_CARRY],
    /// The victim's pad each yoinked brainrot is reserved on.
    pub carry_pad: [u8; MAX_CARRY],
    /// Per carried brainrot: bit 0 = Bounty at hold start, bits 1–7 = shared Juke budget (game::juke_ms).
    pub carry_flags: [u8; MAX_CARRY],
    pub carrying: u8,
    /// A yoink in progress: the victim's seat + 1, the pad and when the hold started.
    pub yoink_seat: u8,
    pub yoink_pad: u8,
    pub yoink_slot: u64,
    /// The Bounty was on the victim when this hold started (frozen at hold start).
    pub yoink_bounty: u8,
    /// The last Crash that reached this runner (crashes count), and how: 1 saved (with saved_riders aboard), 2 swept.
    pub crash_n: u16,
    pub crash_state: u8,
    pub saved_riders: u8,
    pub steps: u32,
    pub bump: u8,
    /// Banked running credit in decimetres (see logic::spend_stride).
    pub stride: i32,
    pub swept_slot: u64,
    pub grabbed_slot: u64,
    pub tag_slots: [u64; SEATS],
    /// Losses indexed by thief seat. Conditional insurance clears on a reciprocal raid.
    pub losses: [Loss; SEATS],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, InitSpace, Default)]
pub struct Loss {
    pub at: i64,
    pub pending: u64,
    pub tier: u8,
    pub insured: bool,
    pub revenge_used: bool,
}

/// A week's season table (Monday 00:00 UTC to the next Monday): the top 20 players by session points summed over their
/// matches, and Coin Wars totals. Written once per room by settle_room (the bell's Magic Action).
pub const WEEK_TOP: usize = 20;

#[zero_copy]
#[derive(Default)]
pub struct WeekEntry {
    pub owner: Pubkey,
    pub points: u64,
}

#[account(zero_copy)]
pub struct Week {
    pub n: u64,
    pub coin_wen: [u64; crate::catalog::COIN_COUNT],
    pub top: [WeekEntry; WEEK_TOP],
    pub rooms: u32,
    pub bump: u8,
    pub _pad: [u8; 3],
}
pub const WEEK_SPACE: usize = 8 + core::mem::size_of::<Week>();

/// Week number of a unix time (weeks start Monday 00:00 UTC; 1970-01-05 was a Monday).
pub fn week_of(ts: i64) -> u64 {
    (ts - 4 * 86_400).div_euclid(604_800).max(0) as u64
}


// Runaway slots double as a per-seat journal. Replacing a slot must not
// erase the corresponding runner's achievements.
impl Room {
    pub fn replace_runaway(&mut self, i: usize, mut next: Runaway) {
        next._pad = self.runaways[i]._pad;
        self.runaways[i] = next;
    }
}

#[test]
fn round24_layout() {
    use core::mem::{offset_of, size_of};
    assert_eq!(ROOM_SPACE, 2160);
    assert_eq!(offset_of!(Room, runaways), 856);
    assert_eq!(size_of::<Runaway>(), 24);
    assert_eq!(offset_of!(Runaway, _pad), 22);
    let mut r: Room = bytemuck::Zeroable::zeroed();
    r.runaways[7]._pad[0] = 7;
    r.replace_runaway(7, Runaway::default());
    assert_eq!(bytemuck::bytes_of(&r)[856 + 7 * 24 + 22], 7);
    let mut bytes = Vec::new();
    Avatar::default().try_serialize(&mut bytes).unwrap();
    assert_eq!(bytes.len(), 8 + Avatar::INIT_SPACE);
    assert_eq!(bytes.len(), 362);
}
