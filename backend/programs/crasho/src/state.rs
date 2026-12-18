use anchor_lang::prelude::*;

use crate::catalog::COIN_COUNT;
use crate::logic::STREET_SLOTS;

pub const CONFIG_SEED: &[u8] = b"config";
pub const KEEPER_SEED: &[u8] = b"keeper";
pub const PROFILE_SEED: &[u8] = b"profile";
pub const ROOM_SEED: &[u8] = b"room";
pub const AVATAR_SEED: &[u8] = b"avatar";

pub const SEATS: usize = 8;
/// A home has up to 3 floors of 4 spots: the ground floor is free, floors 2 and 3 are bought with Wen.
pub const PADS_PER_FLOOR: usize = 4;
pub const MAX_FLOORS: usize = 3;
pub const MAX_PADS: usize = PADS_PER_FLOOR * MAX_FLOORS;
pub const MAX_CARRY: usize = 3;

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
    pub placed_at: i64,
    /// Send It: its window end and the coin's price when it started.
    pub lev_until: i64,
    pub lev_entry: u64,
    /// Creature id (1..=64), 0 = empty.
    pub creature: u8,
    /// Send It leverage (2, 5, 10; 0 = none).
    pub lev: u8,
    pub _pad: [u8; 6],
}

#[zero_copy]
#[derive(Default)]
pub struct Listing {
    pub listed_at: i64,
    pub creature: u8,
    pub _pad: [u8; 7],
}

#[zero_copy]
#[derive(Default)]
pub struct Base {
    pub cash: u64,
    /// Wen earned this match (score), never spent.
    pub earned: u64,
    pub lock_until: i64,
    pub lock_ready: i64,
    pub robbed_at: i64,
    pub pads: [Pad; MAX_PADS],
    pub yoinks: u16,
    pub rugged: u16,
    pub liquidated: u16,
    pub swept: u16,
    /// Run Speed, Carry, Base Pads, Lock Time.
    pub upgrades: [u8; 4],
    /// Who robbed this base last (seat + 1), for the revenge bonus.
    pub robbed_by: u8,
    pub _pad: [u8; 3],
}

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
    pub bases: [Base; 8],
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
    pub high: bool,
    pub last_slot: u64,
    /// Bumps every time the avatar is teleported (swept home by a Crash), so clients snap instead of lerping.
    pub respawns: u16,
    pub carry: [u8; MAX_CARRY],
    /// Seat + 1 of the base each carried brainrot was yoinked from (0 = picked up on the street).
    pub carry_from: [u8; MAX_CARRY],
    pub carrying: u8,
    /// A yoink in progress: the victim's seat + 1, the pad and when the hold started.
    pub yoink_seat: u8,
    pub yoink_pad: u8,
    pub yoink_slot: u64,
    pub steps: u32,
    pub bump: u8,
    /// Banked running credit in decimetres (see logic::spend_stride).
    pub stride: i32,
}
