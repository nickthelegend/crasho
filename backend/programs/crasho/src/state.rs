use anchor_lang::prelude::*;

use crate::catalog::COIN_COUNT;
use crate::logic::STREET_SLOTS;

pub const CONFIG_SEED: &[u8] = b"config";
pub const KEEPER_SEED: &[u8] = b"keeper";
pub const PROFILE_SEED: &[u8] = b"profile";
pub const ROOM_SEED: &[u8] = b"room";
pub const AVATAR_SEED: &[u8] = b"avatar";
pub const HOME_SEED: &[u8] = b"home";
pub const BOT_HOME_SEED: &[u8] = b"bothome";

pub const SEATS: usize = 8;
/// A home has up to 3 floors of 4 spots: the ground floor is free, floors 2 and 3 are bought with Wen.
pub const PADS_PER_FLOOR: usize = 4;
pub const MAX_FLOORS: usize = 3;
pub const MAX_PADS: usize = PADS_PER_FLOOR * MAX_FLOORS;
pub const MAX_CARRY: usize = 3;
pub const BENCH: usize = 8;
pub const COLD_WALLET: usize = 4;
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
    /// Hold-to-own finished: steal-proof (practice ownership, no minting, no money).
    pub owned: u8,
    pub _pad: [u8; 3],
}

#[zero_copy]
#[derive(Default)]
pub struct Listing {
    pub listed_at: i64,
    pub creature: u8,
    pub _pad: [u8; 7],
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
    /// Collection: one bit per creature id - 1.
    pub discovered: u64,
    pub lock_until: i64,
    pub lock_ready: i64,
    pub robbed_at: i64,
    pub last_settled: i64,
    pub airdrop_next: i64,
    pub send_ready: i64,
    pub pads: [Pad; MAX_PADS],
    pub times_yoinked: [u16; 64],
    /// New-player shield, in active milliseconds left (600 s for a new human, 0 for bots).
    pub shield_ms: u32,
    pub cycle: u16,
    /// Run Speed, Carry, Floors, Lock Time.
    pub upgrades: [u8; 4],
    pub bench: [u8; BENCH],
    pub cold: [u8; COLD_WALLET],
    /// Who robbed this base last (seat + 1 in the current room), for the revenge bonus.
    pub robbed_by: u8,
    /// Its seat in the current room.
    pub seat: u8,
    pub bot: u8,
    pub bump: u8,
    pub _pad: [u8; 6],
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

/// A match. Zero-copy (about 4.2 KB): borsh-deserialising it overflowed the 4 KB SBF stack.
#[account(zero_copy)]
pub struct Room {
    pub id: u64,
    pub created: i64,
    pub started: i64,
    pub ends_at: i64,
    pub next_listing: i64,
    pub vault_open_until: i64,
    /// The current or next Crash: its siren time (its reach is crash_top, Mega if mega != 0).
    pub crash_at: i64,
    pub rain_until: i64,
    pub last_rain: i64,
    pub last_income: i64,
    /// SOL: latest, ~1 minute ago, ~5 minutes ago.
    pub sol: Px,
    pub sol_1m: Px,
    pub sol_5m: Px,
    /// Every coin's latest price and the one ~1 minute before (for mood and Send It), with publish times.
    pub coin_price: [u64; COIN_COUNT],
    pub coin_ts: [i64; COIN_COUNT],
    pub coin_ref: [u64; COIN_COUNT],
    pub coin_ref_ts: [i64; COIN_COUNT],
    /// Each seat's Home (persistent for humans, per-room for bots).
    pub homes: [Pubkey; 8],
    /// This match's score per seat (Wen earned + bonuses): decides the winner, so a veteran's bank can't.
    pub score: [u64; 8],
    /// Each seat's production (base Wen/s of its pads), refreshed every tick: the Bounty targets the top one.
    pub prod: [u64; 8],
    /// When each seat's gate opens again (Diamond Lock or the robbed auto-lock, whichever ends later).
    pub gate_until: [i64; 8],
    pub yoinks: [u16; 8],
    pub rugged: [u16; 8],
    pub liquidated: [u16; 8],
    pub swept: [u16; 8],
    pub street: [Listing; STREET_SLOTS],
    /// Seat owners (wallets); bots' seats are the host's.
    pub players: [Pubkey; 8],
    /// MagicBlock VRF seed (Solana at open, re-rolled on the rollup at every Crash); every spawn hashes it with a counter
    /// and the live SOL price.
    pub seed: [u8; 32],
    pub crash_top: i32,
    pub nonce: u32,
    pub ticks: u32,
    pub reseeds: u16,
    pub crashes: u16,
    pub bump: u8,
    pub status: u8,
    /// 0 = PvP (humans, bots fill the empty seats), 1 = solo vs bots.
    pub mode: u8,
    pub humans: u8,
    pub bots: u8,
    pub vrf_pending: u8,
    pub mega: u8,
    pub winner: u8,
}

pub const ROOM_SPACE: usize = 8 + core::mem::size_of::<Room>();

/// One seat's runner, delegated with its room. Moves only write here, so eight players move in parallel on the rollup.
#[account]
#[derive(InitSpace)]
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
    /// Per carried brainrot: bit 0 = the Bounty was on when the hold started.
    pub carry_flags: [u8; MAX_CARRY],
    pub carrying: u8,
    /// A yoink in progress: the victim's seat + 1, the pad and when the hold started.
    pub yoink_seat: u8,
    pub yoink_pad: u8,
    pub yoink_slot: u64,
    /// The Bounty was on the victim when this hold started (frozen at hold start).
    pub yoink_bounty: u8,
    pub steps: u32,
    pub bump: u8,
    /// Banked running credit in decimetres (see logic::spend_stride).
    pub stride: i32,
}
