//! The game's rules as pure functions (no accounts), so they are unit-tested off-chain and shared by every instruction.
//! Distances are decimetres, times are unix seconds unless named `_ms`, money is Wen.

use crate::catalog::{CREATURES, CREATURE_COUNT};
use crate::state::{MAX_FLOORS, PADS_PER_FLOOR};

// ---------------------------------------------------------------- map (decimetres; +z is uphill, toward the plaza)

pub const MAP_MIN_X: i32 = -600;
pub const MAP_MAX_X: i32 = 600;
pub const MAP_MIN_Z: i32 = -1000;
pub const MAP_MAX_Z: i32 = 1250;

/// The plaza's centre; the 8 bases sit on a ring around it.
pub const PLAZA: (i32, i32) = (0, 900);
pub const BASE_RING: i32 = 260;
/// Inside this radius of a base's centre you are "at" that base (to place, yoink, sell).
pub const BASE_RADIUS: i32 = 80;

/// Base centres, seat 0..8, on a ring (cos/sin of i*45 degrees, times BASE_RING, precomputed).
pub const BASES: [(i32, i32); 8] = [
    (0, 900 - 260),
    (184, 900 - 184),
    (260, 900),
    (184, 900 + 184),
    (0, 900 + 260),
    (-184, 900 + 184),
    (-260, 900),
    (-184, 900 - 184),
];

/// Street listing pads by zone: Green (Common) 0..6, Yellow (Rare) 6..10, Orange (Epic) 10..13, Red (Legendary)
/// 13..15, the Rug Vault (Mythic, or Whale during a Mega Crash) 15.
pub const STREET_SLOTS: usize = 16;
pub const SLOTS: [(i32, i32); STREET_SLOTS] = [
    (-120, 500), (0, 470), (120, 500), (-120, 380), (0, 350), (120, 380),
    (-120, 220), (120, 220), (-60, 120), (60, 120),
    (-120, -60), (120, -60), (0, -140),
    (-100, -340), (100, -340),
    (0, -800),
];
pub const VAULT_SLOT: usize = 15;
/// The Rug Vault door (GD §2): a wall across the street at VAULT_WALL_Z with a plate on each side. One grounded runner
/// holding either plate (0.6 s, rounded up to the crank's whole second) opens it for exactly 8 s for everyone; after it
/// shuts it ignores the plates for 1.5 s (rounded up), and a plate must be vacated before it can trigger again.
pub const VAULT_PLATE: (i32, i32, i32) = (0, -680, 30);
pub const VAULT_PLATE_IN: (i32, i32, i32) = (0, -775, 20);
pub const VAULT_WALL_Z: i32 = -740;
pub const VAULT_OPEN_SECS: i64 = 8;
pub const VAULT_HOLD_SECS: i64 = 1;
pub const VAULT_REARM_SECS: i64 = 2;

pub fn on_plate(p: (i32, i32)) -> bool {
    within(p, (VAULT_PLATE.0, VAULT_PLATE.1), VAULT_PLATE.2) || within(p, (VAULT_PLATE_IN.0, VAULT_PLATE_IN.1), VAULT_PLATE_IN.2)
}

/// Whether a move from `a` to `b` passes through the vault wall.
pub fn crosses_vault_wall(a: (i32, i32), b: (i32, i32)) -> bool {
    (a.1 > VAULT_WALL_Z) != (b.1 > VAULT_WALL_Z)
}

/// Green Candle Rain (GD §4): for 20 s, one burst a second of five coins, one per block (Green .. Rug Vault), worth
/// 50 / 100 / 200 / 400 / 800 Wen; each lands on the lane at x = +/-1.5 m (alternating per burst) over a listing disc
/// of its block and lives 3 s; the first runner on foot within 1.4 m takes it, straight to the bank.
pub const RAIN_SECS: i64 = 20;
pub const RAIN_COINS: usize = 100;
pub const RAIN_LIFE: i64 = 3;
pub const RAIN_VALUES: [u64; 5] = [50, 100, 200, 400, 800];
pub const RAIN_RADIUS: i32 = 14;

/// A liquidated brainrot (GD §4 Send It): leaps its gate, then runs down the street centre line at 5 m/s (GD scale) to
/// d = 232 and back, for 60 s; anyone on foot can grab it on the street.
pub const RUNAWAY_SPEED: i64 = 29;
pub const RUNAWAY_LIFE: i64 = 60;
pub const RUNAWAY_TURN_Z: i32 = -813;

/// A runaway's position `t` seconds after it landed at `from`, and whether it is out on the street (catchable).
pub fn runaway_pos(from: (i32, i32), t: i64) -> ((i32, i32), bool) {
    let top = (0, STREET_TOP_Z);
    let s = RUNAWAY_SPEED * t.max(0);
    let l1 = isqrt(dist2(from, top));
    if s <= l1 {
        let f = if l1 == 0 { 0 } else { s * 1_000 / l1 };
        let x = from.0 as i64 + (top.0 - from.0) as i64 * f / 1_000;
        let z = from.1 as i64 + (top.1 - from.1) as i64 * f / 1_000;
        return ((x as i32, z as i32), false);
    }
    let leg = (top.1 - RUNAWAY_TURN_Z) as i64;
    let u = (s - l1) % (2 * leg);
    let down = if u <= leg { u } else { 2 * leg - u };
    ((0, top.1 - down as i32), true)
}
/// The tier each slot lists (Rug Vault: Mythic, upgraded to Whale in a Mega Crash).
pub const SLOT_TIER: [u8; STREET_SLOTS] = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4];
pub const GRAB_RADIUS: i32 = 45;
pub const TAG_RADIUS: i32 = 35;

/// High ground (x, z, radius): stall roofs, awnings, balconies, the fountain, the clock tower, the lighthouse, a bridge
/// arch. Standing on one keeps you dry in a Crash.
pub const HIGH_GROUND: [(i32, i32, i32); 10] = [
    (-210, 430, 45), (210, 300, 45), (-210, 150, 45), (210, 0, 45), (0, 40, 35),
    (-200, -200, 50), (200, -250, 45), (-150, -500, 45), (150, -560, 50), (0, -420, 35),
];

pub fn dist2(a: (i32, i32), b: (i32, i32)) -> i64 {
    let dx = (a.0 - b.0) as i64;
    let dz = (a.1 - b.1) as i64;
    dx * dx + dz * dz
}

pub fn within(a: (i32, i32), b: (i32, i32), r: i32) -> bool {
    dist2(a, b) <= (r as i64) * (r as i64)
}

pub fn in_bounds(p: (i32, i32)) -> bool {
    p.0 >= MAP_MIN_X && p.0 <= MAP_MAX_X && p.1 >= MAP_MIN_Z && p.1 <= MAP_MAX_Z
}

pub fn on_high_ground(p: (i32, i32)) -> bool {
    HIGH_GROUND.iter().any(|&(x, z, r)| within(p, (x, z), r))
}

pub fn at_base(p: (i32, i32), seat: usize) -> bool {
    seat < 8 && within(p, BASES[seat], BASE_RADIUS)
}

/// The base circle `p` is in, if any.
pub fn base_at(p: (i32, i32)) -> Option<usize> {
    (0..8).find(|&s| at_base(p, s))
}

/// Changing height (a staircase or climbing a candle) costs this much running credit, decimetres.
pub const LEVEL_COST: i64 = 20;

/// Whether `level` is a legal height at `to`, coming from `from_level`: home floors 1-3 one per step and only inside a
/// base circle; a green candle (4) only from or to the street, standing on one; 0 anywhere.
pub fn level_ok(to: (i32, i32), from_level: u8, level: u8) -> bool {
    match (from_level, level) {
        // a green candle is climbed from (or jumped off to) the street
        (0 | 4, 4) => on_high_ground(to),
        (4, 0) => true,
        (4, _) | (_, 4) => false,
        // home stairs: one floor per step
        (f, l) if l.abs_diff(f) > 1 => false,
        (_, 0) => true,
        (_, 1..=3) => base_at(to).is_some(),
        _ => false,
    }
}

/// Where a visitor inside a base whose gate just shut is put: the nearest point just outside its circle.
pub fn eject_point(p: (i32, i32), seat: usize) -> (i32, i32) {
    let c = BASES[seat];
    let (dx, dz) = ((p.0 - c.0) as i64, (p.1 - c.1) as i64);
    let d = isqrt(dx * dx + dz * dz);
    let out = (BASE_RADIUS + 12) as i64;
    if d == 0 {
        // dead centre: out the front door, toward the plaza
        let (fx, fz) = ((PLAZA.0 - c.0) as i64, (PLAZA.1 - c.1) as i64);
        let f = isqrt(fx * fx + fz * fz).max(1);
        return ((c.0 as i64 + fx * out / f) as i32, (c.1 as i64 + fz * out / f) as i32);
    }
    ((c.0 as i64 + dx * out / d) as i32, (c.1 as i64 + dz * out / d) as i32)
}

// ---------------------------------------------------------------- movement

/// Base run speed, decimetres per second (8 m/s), plus 12% per Run Speed level.
pub const RUN_SPEED: i64 = 80;
/// Grace for jitter and the client's prediction, decimetres.
pub const MOVE_SLACK: i64 = 25;

/// The furthest an avatar may move between two accepted steps `dt_ms` apart. Carrying a yoinked brainrot slows you
/// 25%. dt is clamped to [100 ms, 2 s] so a long pause can't bank a teleport.
pub fn max_step(dt_ms: i64, speed_lvl: u8, carrying_loot: bool) -> i64 {
    let dt = dt_ms.clamp(100, 2000);
    let mut speed = RUN_SPEED * (100 + 12 * speed_lvl as i64) / 100;
    if carrying_loot {
        speed = speed * 75 / 100;
    }
    speed * dt / 1000 + MOVE_SLACK
}

/// Run speed in dm/s for a speed level, slowed while carrying a yoinked brainrot.
pub fn run_speed(speed_lvl: u8, carrying_loot: bool) -> i64 {
    let speed = RUN_SPEED * (100 + 12 * speed_lvl as i64) / 100;
    if carrying_loot { speed * 75 / 100 } else { speed }
}

/// The most running credit an avatar can bank: 1.5 s of running plus slack. Credit refills at run speed and each step
/// spends its length, so the average speed is capped while moves that land bunched together (network jitter) pass.
pub const STRIDE_BANK_MS: i64 = 1_500;

pub fn isqrt(n: i64) -> i64 {
    if n <= 0 {
        return 0;
    }
    let mut x = n;
    let mut y = (x + 1) / 2;
    while y < x {
        x = y;
        y = (x + n / x) / 2;
    }
    x
}

/// Spends running credit on a step from `from` to `to`, `dt_ms` after the last one. Returns the credit left, or None
/// when the step is out of bounds or longer than the credit (too fast).
pub fn spend_stride(credit: i64, from: (i32, i32), to: (i32, i32), dt_ms: i64, speed_lvl: u8, carrying_loot: bool) -> Option<i64> {
    spend_stride_up(credit, from, to, dt_ms, speed_lvl, carrying_loot, 0)
}

/// spend_stride plus `extra` decimetres (a level change).
pub fn spend_stride_up(credit: i64, from: (i32, i32), to: (i32, i32), dt_ms: i64, speed_lvl: u8, carrying_loot: bool, extra: i64) -> Option<i64> {
    if !in_bounds(to) {
        return None;
    }
    let speed = run_speed(speed_lvl, carrying_loot);
    let cap = speed * STRIDE_BANK_MS / 1000 + MOVE_SLACK;
    let available = (credit.max(0) + speed * dt_ms.clamp(0, 10_000) / 1000).min(cap);
    let len = isqrt(dist2(from, to)) + extra;
    if len > available { None } else { Some(available - len) }
}

pub fn step_ok(from: (i32, i32), to: (i32, i32), dt_ms: i64, speed_lvl: u8, carrying_loot: bool) -> bool {
    let m = max_step(dt_ms, speed_lvl, carrying_loot);
    in_bounds(to) && dist2(from, to) <= m * m
}

// ---------------------------------------------------------------- creatures and money

pub const TIER_COMMON: u8 = 0;
pub const TIER_MYTHIC: u8 = 4;
pub const TIER_WHALE: u8 = 5;
pub const TIER_INSIDER: u8 = 6;
pub const TIER_GENESIS: u8 = 7;

pub fn creature(id: u8) -> Option<(u8, u8, u32)> {
    if id == 0 || id as usize > CREATURE_COUNT {
        return None;
    }
    Some(CREATURES[id as usize - 1])
}

pub fn rate(id: u8) -> u64 {
    creature(id).map(|c| c.2 as u64).unwrap_or(0)
}

pub fn tier(id: u8) -> u8 {
    creature(id).map(|c| c.0).unwrap_or(0)
}

pub fn coin(id: u8) -> u8 {
    creature(id).map(|c| c.1).unwrap_or(0)
}

/// Pawn Shop price: 40x the brainrot's base Wen per second.
pub fn sell_value(id: u8) -> u64 {
    rate(id) * 40
}

/// The ids of every creature in a tier, in roster order.
pub fn tier_members(t: u8) -> impl Iterator<Item = u8> {
    (1..=CREATURE_COUNT as u8).filter(move |&id| tier(id) == t)
}

pub fn tier_size(t: u8) -> u8 {
    tier_members(t).count() as u8
}

/// Mood multiplier in basis points from the coin's real move over the last minute: pumping (> +0.2%) x1.5, dumping
/// (< -0.2%) x0.7, otherwise x1. A closed market (stocks, metals off-hours) or no data is x1.
pub fn mood_bps(price: u64, ref_price: u64) -> u64 {
    if price == 0 || ref_price == 0 {
        return 10_000;
    }
    let change = (price as i128 - ref_price as i128) * 10_000 / ref_price as i128;
    if change > 20 {
        15_000
    } else if change < -20 {
        7_000
    } else {
        10_000
    }
}

/// Send It: the leverage's liquidation threshold, basis points against you (2x 0.5%, 5x 0.2%, 10x 0.1%).
pub fn liq_threshold_bps(lev: u8) -> Option<i128> {
    match lev {
        2 => Some(50),
        5 => Some(20),
        10 => Some(10),
        _ => None,
    }
}

pub fn liquidated(entry: u64, price: u64, lev: u8) -> bool {
    match liq_threshold_bps(lev) {
        Some(t) if entry > 0 && price > 0 => (entry as i128 - price as i128) * 10_000 >= t * entry as i128,
        _ => false,
    }
}

/// Income of one pad for `dt` seconds: base rate x mood x leverage (if its Send It window is still open).
pub fn pad_income(id: u8, dt: i64, mood: u64, lev: u8, lev_live: bool) -> u64 {
    if id == 0 || dt <= 0 {
        return 0;
    }
    let mult = if lev_live && liq_threshold_bps(lev).is_some() { lev as u64 } else { 1 };
    rate(id) * dt as u64 * mood * mult / 10_000
}

/// Upgrade price for the next level: base x 1.6^level. Kinds: 0 Run Speed, 1 Carry, 2 Base Pads, 3 Lock Time.
/// Upgrade kinds: 0 speed, 1 carry, 2 next floor of the home (4 more spots, max 3 floors), 3 Diamond Lock time.
pub const UPGRADE_BASE: [u64; 4] = [200, 1_500, 800, 400];
pub const UPGRADE_MAX: [u8; 4] = [5, 2, (MAX_FLOORS - 1) as u8, 4];

pub fn upgrade_cost(kind: usize, level: u8) -> u64 {
    let mut c = UPGRADE_BASE[kind] as u128;
    for _ in 0..level {
        c = c * 16 / 10;
    }
    c as u64
}

pub fn carry_cap(carry_lvl: u8) -> usize {
    1 + carry_lvl.min(2) as usize
}

/// Spots a home has with `floors_lvl` floors built above the ground floor.
pub fn pad_cap(floors_lvl: u8) -> usize {
    PADS_PER_FLOOR * (1 + floors_lvl.min((MAX_FLOORS - 1) as u8) as usize)
}

/// Which floor a spot is on (0 = ground).
pub fn floor_of(pad: usize) -> usize {
    pad / PADS_PER_FLOOR
}

/// Holding to yoink takes 1.5 s on the ground floor and 0.75 s longer per floor up: the top floor is the safest.
pub fn yoink_hold_ms(pad: usize) -> i64 {
    YOINK_HOLD_MS + 750 * floor_of(pad) as i64
}

// ---------------------------------------------------------------- the Crash

/// GD §4: Crash n launches at 45 + 48(n - 1) s; its siren sounds 5 s before. A wall of red wax runs from the far end of
/// Degen Street (d = 264 m, here z = STREET_END_Z) to home (d = 0, z = STREET_TOP_Z) at S = 14 (1 + v/2) m/s; every
/// point it passes is dangerous for 2.5 s. Height H = 2.10 (1 + v) m (x2 in a Mega) is shown to players; every refuge
/// deck stands above it, so on chain "safe" means standing on a green candle (level 4).
pub const FIRST_LAUNCH: i64 = 45;
pub const CRASH_EVERY: i64 = 48;
pub const CRASH_WARN: i64 = 5;
pub const CRASH_TAIL_MS: i64 = 2_500;
pub const STREET_END_Z: i32 = -1000;
pub const STREET_TOP_Z: i32 = 540;
/// GD's street is 264 m long; ours spans STREET_END_Z..STREET_TOP_Z.
pub const GD_STREET_MM: i64 = 264_000;
/// A Mega detected while a Crash runs waits this long after it clears.
pub const MEGA_GAP: i64 = 3;

/// Wave speed in GD millimetres per second for v (basis points of the 0.6% cap).
pub fn wave_speed_mmps(v_bp: u16) -> i64 {
    14_000 * (20_000 + v_bp as i64) / 20_000
}

/// Wave height in centimetres (shown to players; Mega doubles it).
pub fn wave_height_cm(v_bp: u16, mega: bool) -> i64 {
    210 * (10_000 + v_bp as i64) / 10_000 * if mega { 2 } else { 1 }
}

/// Milliseconds after launch the front reaches street position z (None above the street: homes and the plaza).
pub fn arrival_ms(z: i32, v_bp: u16) -> Option<i64> {
    if z > STREET_TOP_Z {
        return None;
    }
    let z = z.max(STREET_END_Z);
    let gd_mm = (z - STREET_END_Z) as i64 * GD_STREET_MM / (STREET_TOP_Z - STREET_END_Z) as i64;
    Some(gd_mm * 1_000 / wave_speed_mmps(v_bp))
}

/// How long after launch the whole Crash has cleared (the tail passed home).
pub fn crash_len_ms(v_bp: u16) -> i64 {
    GD_STREET_MM * 1_000 / wave_speed_mmps(v_bp) + CRASH_TAIL_MS
}

/// Whether street position z is inside the danger band `t_ms` after launch.
pub fn in_band(z: i32, v_bp: u16, t_ms: i64) -> bool {
    arrival_ms(z, v_bp).is_some_and(|a| t_ms >= a && t_ms < a + CRASH_TAIL_MS)
}

/// Whether a runner at `p` and height `level` is safe from a band passing over them: only on a green candle.
pub fn sheltered(p: (i32, i32), level: u8) -> bool {
    level == crate::state::LEVEL_CANDLE && on_high_ground(p)
}

// ---------------------------------------------------------------- fair stealing

/// A freshly placed brainrot is safe this long.
pub const FRESH_SAFE: i64 = 30;
/// Nobody can be robbed in the first NEWBIE_SHIELD seconds of a match.
pub const NEWBIE_SHIELD: i64 = 30;
/// After you are robbed your base locks itself this long.
pub const ROBBED_LOCK: i64 = 20;
/// Hold E this long next to the pad to lift a brainrot.
pub const YOINK_HOLD_MS: i64 = 1_500;
/// Rob your robber within this window for the revenge bonus (2x the brainrot's sell value).
pub const REVENGE_WINDOW: i64 = 90;
/// Diamond Lock costs this much from the bank per activation (GD §3).
pub const LOCK_COST: u64 = 500;
/// A new human Home can't be yoinked for its first 600 active seconds, across matches (GD §3).
pub const PLAYER_SHIELD_MS: u32 = 600_000;
/// A Home stuck in a room that never finished can be sent home this long after the room's bell.
pub const RECOVER_AFTER: i64 = 600;
/// Diamond Lock: 60 s (+15 s per Lock Time level), then a 120 s cooldown.
pub const LOCK_SECS: i64 = 60;
pub const LOCK_PER_LVL: i64 = 15;
pub const LOCK_COOLDOWN: i64 = 120;

// ---------------------------------------------------------------- spawns

/// Listings refresh this often.
pub const LISTING_EVERY: i64 = 60;
/// Chance per listing that a slot rolls a secret Insider instead (0.25%; doubled in a Mega Crash), and a Genesis while
/// "Dev is doing something" hour is on (0.05%).
pub const INSIDER_BPS: u64 = 25;
pub const GENESIS_BPS: u64 = 5;

/// What a street slot lists from 8 random bytes: usually a creature of the slot's tier; rarely an Insider or Genesis.
pub fn roll_creature(rand: &[u8; 32], slot: usize, mega: bool, dev_hour: bool) -> u8 {
    let a = u64::from_le_bytes(rand[0..8].try_into().unwrap());
    let b = u64::from_le_bytes(rand[8..16].try_into().unwrap());
    let roll = a % 10_000;
    let special = if dev_hour && roll < GENESIS_BPS {
        Some(TIER_GENESIS)
    } else if roll < INSIDER_BPS * if mega { 2 } else { 1 } + if dev_hour { GENESIS_BPS } else { 0 } {
        Some(TIER_INSIDER)
    } else {
        None
    };
    let t = special.unwrap_or(if slot == VAULT_SLOT && mega { TIER_WHALE } else { SLOT_TIER[slot] });
    let n = tier_size(t) as u64;
    tier_members(t).nth((b % n) as usize).unwrap_or(1)
}

// ---------------------------------------------------------------- score

/// A seat's net worth at the bell: its Wen plus what its base would fetch at the Pawn Shop.
pub fn net_worth(cash: u64, pads: &[u8]) -> u64 {
    cash + pads.iter().map(|&id| sell_value(id)).sum::<u64>()
}

#[cfg(test)]
mod stride_tests {
    use super::*;

    #[test]
    fn bunched_steps_pass_but_teleports_fail() {
        // two 16 dm steps landing 20 ms apart after a quiet second: fine (jitter)
        let c = spend_stride(0, (0, 0), (16, 0), 1_000, 0, false).unwrap();
        assert!(spend_stride(c, (16, 0), (32, 0), 20, 0, false).is_some());
        // a 3 s jump in one go is refused even after a long rest (the bank holds 1.5 s)
        assert!(spend_stride(0, (0, 0), (240, 0), 10_000, 0, false).is_none());
        // sustained: 10 steps of 20 dm every 200 ms at 80 dm/s run speed would be 100 dm/s: refused before the end
        let mut credit = 0;
        let mut ok = 0;
        for i in 0..20 {
            match spend_stride(credit, (i * 20, 0), (i * 20 + 20, 0), 200, 0, false) {
                Some(c) => { credit = c; ok += 1; }
                None => break,
            }
        }
        assert!(ok < 20);
        assert_eq!(isqrt(10_000), 100);
        assert!(spend_stride(1_000, (0, 0), (0, 2_000), 0, 0, false).is_none(), "out of bounds");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_is_whole() {
        let sizes: Vec<u8> = (0..8).map(tier_size).collect();
        assert_eq!(sizes, vec![14, 12, 11, 9, 7, 5, 4, 2]);
        assert_eq!(rate(1), 5);
        assert_eq!(sell_value(1), 200);
        assert!(creature(0).is_none() && creature(65).is_none());
    }

    #[test]
    fn bases_are_on_the_ring_and_dry() {
        for (i, b) in BASES.iter().enumerate() {
            let d = (dist2(*b, PLAZA) as f64).sqrt();
            assert!((d - BASE_RING as f64).abs() < 2.0, "base {i} at {d}");
            assert!(b.1 - BASE_RADIUS > STREET_TOP_Z, "base {i} can flood");
        }
    }

    #[test]
    fn running_speed_is_enforced() {
        // 8 m/s for 100 ms = 8 dm, plus slack
        assert!(step_ok((0, 0), (0, 33), 100, 0, false));
        assert!(!step_ok((0, 0), (0, 34), 100, 0, false));
        // a long pause can't bank a teleport
        assert!(!step_ok((0, 0), (0, 400), 60_000, 0, false));
        // loot slows you down
        assert!(step_ok((0, 0), (0, 100), 1000, 0, false));
        assert!(!step_ok((0, 0), (0, 100), 1000, 0, true));
        // off the map
        assert!(!step_ok((595, 0), (610, 0), 1000, 0, false));
    }

    #[test]
    fn mood_and_send_it() {
        assert_eq!(mood_bps(1003, 1000), 15_000);
        assert_eq!(mood_bps(997, 1000), 7_000);
        assert_eq!(mood_bps(1001, 1000), 10_000);
        assert_eq!(mood_bps(1000, 0), 10_000);
        assert!(liquidated(10_000, 9_950, 2));
        assert!(!liquidated(10_000, 9_951, 2));
        assert!(liquidated(10_000, 9_990, 10));
        assert!(!liquidated(10_000, 11_000, 10));
        assert!(!liquidated(10_000, 1, 3));
        assert_eq!(pad_income(1, 10, 15_000, 0, false), 75);
        assert_eq!(pad_income(1, 10, 10_000, 5, true), 250);
        assert_eq!(pad_income(1, 10, 10_000, 5, false), 50);
    }

    #[test]
    fn upgrades_compound() {
        assert_eq!(upgrade_cost(0, 0), 200);
        assert_eq!(upgrade_cost(0, 1), 320);
        assert_eq!(upgrade_cost(0, 2), 512);
        assert_eq!(carry_cap(9), 3);
        assert_eq!(pad_cap(0), 4);
        assert_eq!(pad_cap(1), 8);
        assert_eq!(pad_cap(9), 12);
        assert_eq!(yoink_hold_ms(11), 3_000);
    }

    #[test]
    fn the_wave_follows_gd() {
        // v = 0: 14 m/s, reaches home after 18.86 s; v = 1: 21 m/s, 12.57 s (GD table)
        assert_eq!(crash_len_ms(0) - CRASH_TAIL_MS, 18_857);
        assert_eq!(crash_len_ms(10_000) - CRASH_TAIL_MS, 12_571);
        assert_eq!(wave_height_cm(0, false), 210);
        assert_eq!(wave_height_cm(5_000, false), 315);
        assert_eq!(wave_height_cm(10_000, true), 840);
        // the far end is hit at launch, home never
        assert!(in_band(STREET_END_Z, 0, 0) && !in_band(STREET_END_Z, 0, CRASH_TAIL_MS));
        assert!(!in_band(700, 0, 10_000));
        let mid = arrival_ms(0, 0).unwrap();
        assert!(!in_band(0, 0, mid - 1) && in_band(0, 0, mid) && !in_band(0, 0, mid + CRASH_TAIL_MS));
        // a green candle keeps you dry; claiming one off the roof doesn't
        let roof = (HIGH_GROUND[3].0, HIGH_GROUND[3].1);
        assert!(sheltered(roof, 4) && !sheltered(roof, 0) && !sheltered((400, 0), 4));
    }

    #[test]
    fn spawns_follow_the_zone() {
        let mut r = [0u8; 32];
        for s in 0..STREET_SLOTS {
            for k in 0..200u64 {
                r[..8].copy_from_slice(&(k * 10_000 + 100 + k).to_le_bytes()); // roll 100..300: no specials
                r[8..16].copy_from_slice(&(k * 104_729).to_le_bytes());
                let id = roll_creature(&r, s, false, false);
                assert_eq!(tier(id), SLOT_TIER[s], "slot {s}");
                let mega = roll_creature(&r, VAULT_SLOT, true, false);
                assert_eq!(tier(mega), TIER_WHALE);
            }
        }
        r[..8].copy_from_slice(&3u64.to_le_bytes());
        assert_eq!(tier(roll_creature(&r, 0, false, false)), TIER_INSIDER);
        assert_eq!(tier(roll_creature(&r, 0, false, true)), TIER_GENESIS);
        r[..8].copy_from_slice(&40u64.to_le_bytes());
        assert_eq!(tier(roll_creature(&r, 0, true, false)), TIER_INSIDER);
        assert_eq!(tier(roll_creature(&r, 0, false, false)), TIER_COMMON);
    }

    #[test]
    fn net_worth_counts_the_base() {
        assert_eq!(net_worth(100, &[1, 0, 1]), 500);
    }
}
