//! The game's rules as pure functions (no accounts), so they are unit-tested off-chain and shared by every instruction.
//! Distances are decimetres, times are unix seconds unless named `_ms`, money is Wen.

use crate::catalog::{CREATURES, CREATURE_COUNT};
use crate::state::{MAX_FLOORS, PADS_PER_FLOOR};

// ---------------------------------------------------------------- map (decimetres; +z is uphill, toward the plaza)

pub const MAP_MIN_X: i32 = -600;
pub const MAP_MAX_X: i32 = 600;
pub const MAP_MIN_Z: i32 = STREET_END_Z;
pub const MAP_MAX_Z: i32 = 1250;

/// The plaza's centre; the 8 bases sit on a ring around it.
pub const PLAZA: (i32, i32) = (0, 900);
/// The Pawn Shop counter at the plaza's centre: sell and Moonswap within 4 m of its centre (GD: 2.2 m from the counter).
pub const PAWN_SHOP: (i32, i32) = PLAZA;
pub const SHOP_RADIUS: i32 = 40;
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

/// GD §2 Degen Street: d metres from the plaza mouth (d = 0, z = STREET_TOP_Z) to the end wall (d = 264,
/// z = STREET_END_Z), 44 m wide. Street coordinates use ten decimetres per metre.
pub const fn d_to_z(d_dm: i32) -> i32 {
    STREET_TOP_Z - d_dm
}
/// Legacy interaction distances. Changing street geometry must not alter combat reach.
pub const fn m_to_dm(m_dm: i32) -> i32 {
    m_dm * 1540 / 2640
}
pub const STREET_HALF_W: i32 = 220;

/// Four columns, inner pair first. The last 12 m of each block
/// are empty. The vault holds just one pair.
pub const STREET_SLOTS: usize = 40;
pub const SOCKETS: usize = 94;
pub const BLOCKS: usize = 5;
pub const BLOCK_START: [usize; BLOCKS + 1] = [0, 24, 48, 72, 92, 94];
pub const VAULT_BLOCK: u8 = 4;
const DISC_X: i32 = 70;
// Keep the discs clear of the 6 m long refuges centred at 10, 26 and 42 m.
const ROW_D: [i32; 6] = [12, 140, 220, 300, 380, 468];
const RED_ROW_D: [i32; 5] = [12, 140, 220, 340, 468];

pub fn socket_block(s: usize) -> u8 {
    (0..BLOCKS).find(|&b| s < BLOCK_START[b + 1]).unwrap_or(BLOCKS - 1) as u8
}

/// Street position of socket `s`.
pub fn socket_pos(s: usize) -> (i32, i32) {
    let b = socket_block(s) as usize;
    let i = (s - BLOCK_START[b]) as i32;
    let side = if i % 2 == 0 { -1 } else { 1 };
    if b == BLOCKS - 1 {
        return (side * DISC_X, d_to_z(2580));
    }
    let outer = (i / 2) % 2;
    let rows: &[i32] = if b == 3 { &RED_ROW_D } else { &ROW_D };
    let d = 600 * b as i32 + rows[(i / 4) as usize];
    (side * (DISC_X + 130 * outer), d_to_z(d))
}

/// GD §3: each minute's counts per block (Green, Yellow, Orange, Red, Rug Vault), five rows per bag, by mode.
pub const MODE_NORMAL: usize = 0;
pub const MODE_DUMP: usize = 1;
pub const MODE_DEV: usize = 2;
pub const BAG_ROWS: [[[u8; BLOCKS]; 5]; 3] = [
    [[22, 11, 5, 2, 0], [22, 11, 5, 2, 0], [22, 11, 5, 2, 0], [22, 11, 5, 2, 0], [22, 12, 4, 1, 1]],
    [[11, 22, 5, 2, 0], [11, 22, 5, 2, 0], [11, 22, 5, 2, 0], [11, 22, 5, 2, 0], [10, 24, 4, 1, 1]],
    [[4, 22, 10, 4, 0], [4, 22, 10, 4, 0], [4, 22, 10, 4, 0], [4, 23, 9, 3, 1], [4, 23, 9, 3, 1]],
];

/// "Dev is doing something": every Saturday 18:00-19:00 UTC, from the clock alone.
pub fn dev_hour_at(now: i64) -> bool {
    let day = now.div_euclid(86_400);
    // 1970-01-01 was a Thursday: (day + 4) % 7 == 6 is Saturday
    (day + 4).rem_euclid(7) == 6 && now.rem_euclid(86_400) / 3_600 == 18
}

/// An Insider hides somewhere on the street (d 5..235) and shows itself to a runner on foot within 6 m.
pub const INSIDER_REVEAL: i32 = 60;
/// Per-minute chance an Insider hides (in 1/1000; doubled during a Mega Crash), and a Genesis takes the Rug Vault in
/// the Dev hour.
pub const INSIDER_PER_MILLE: u64 = 150;
pub const GENESIS_PER_MILLE: u64 = 100;
/// The Rug Vault door (GD §2): a wall across the street at VAULT_WALL_Z with a plate on each side. One grounded runner
/// holding either plate (0.6 s, rounded up to the crank's whole second) opens it for exactly 8 s for everyone; after it
/// shuts it ignores the plates for 1.5 s (rounded up), and a plate must be vacated before it can trigger again.
pub const VAULT_PLATE: (i32, i32, i32) = (0, d_to_z(2340), 16);
pub const VAULT_PLATE_IN: (i32, i32, i32) = (0, d_to_z(2460), 16);
pub const VAULT_WALL_Z: i32 = d_to_z(2400);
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
pub const RAIN_RADIUS: i32 = m_to_dm(14) + 1;

/// A liquidated brainrot (GD §4 Send It): leaps its gate, then runs down the street centre line at 5 m/s (GD scale) to
/// d = 232 and back, for 60 s; anyone on foot can grab it on the street.
pub const RUNAWAY_SPEED: i64 = 29;
pub const RUNAWAY_LIFE: i64 = 60;
pub const RUNAWAY_TURN_Z: i32 = d_to_z(2320);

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
/// GD: grab within 1.8 m (rounded up to whole decimetres, plus one for the client's last step).
pub const GRAB_RADIUS: i32 = m_to_dm(18) + 1;
pub const TAG_RADIUS: i32 = m_to_dm(35) + 1;

/// GD §2 refuges: 13 centres d, mirrored each side (26 green candles). Each deck spans centre d +/- 3 m and x = 4..14 m
/// (ramp, then level deck); on chain the upper ramp and deck (x >= 7 m) count.
pub const REFUGE_D: [i32; 13] = [10, 26, 42, 70, 86, 102, 130, 146, 162, 190, 206, 222, 252];
pub const REFUGE_X0: i32 = 70;
pub const REFUGE_X1: i32 = 140;
pub const REFUGE_HALF: i32 = 30;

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
    let ax = p.0.abs();
    ax >= REFUGE_X0 && ax <= REFUGE_X1 && REFUGE_D.iter().any(|&d| (p.1 - d_to_z(d * 10)).abs() <= REFUGE_HALF)
}

/// A point on a refuge deck (side -1 west, +1 east), for tests and bots.
pub fn refuge_point(i: usize, side: i32) -> (i32, i32) {
    (side * (REFUGE_X0 + REFUGE_X1) / 2, d_to_z(REFUGE_D[i % 13] * 10))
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
    (n.max(0) as u64).isqrt() as i64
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
    // Keep roster metadata immutable. Above Epic, space match payouts by 10 Wen/s.
    match id {
        15 => 240, // Mertpooh is the first Legendary
        38..=64 => 250 + 10 * (id as u64 - 38),
        _ => creature(id).map(|c| c.2 as u64).unwrap_or(0),
    }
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

// Each listing draw used to rescan all 64 entries for this immutable count.
const TIER_COUNTS: [u8; 8] = {
    let mut counts = [0; 8];
    let mut i = 0;
    while i < CREATURE_COUNT {
        counts[CREATURES[i].0 as usize] += 1;
        i += 1;
    }
    counts
};

pub fn tier_size(t: u8) -> u8 {
    TIER_COUNTS.get(t as usize).copied().unwrap_or_default()
}

/// Mood multiplier in basis points from the coin's real move over the last minute: pumping (> +0.2%) x1.5, dumping
/// (< -0.2%) x0.7, otherwise x1. A closed market (stocks, metals off-hours) or no data is x1.
pub fn mood_bps(price: u64, ref_price: u64) -> u64 {
    if price == 0 || ref_price == 0 {
        return 10_000;
    }
    // same as `(price - ref) * 10_000 / ref` (truncated) compared with +/-20, without the i128 divide:
    // |change| > 20  <=>  |price - ref| * 10_000 >= 21 * ref
    let big = price.abs_diff(ref_price) as u128 * 10_000 >= 21 * ref_price as u128;
    if !big {
        10_000
    } else if price > ref_price {
        15_000
    } else {
        7_000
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
/// Degen Street (d = 264 m, here z = STREET_END_Z) to home (d = 0, z = STREET_TOP_Z) at 9.1, 14 or 21 m/s; every
/// point it passes is dangerous for 2.5 s. Height H = 2.10 (1 + v) m (x2 in a Mega) is shown to players; every refuge
/// deck stands above it, so on chain "safe" means standing on a green candle (level 4).
pub const FIRST_LAUNCH: i64 = 45;
pub const CRASH_EVERY: i64 = 48;
pub const SOLO_CRASH_EVERY: i64 = 80;
pub const SOLO_SHIELD: i64 = 90;
pub fn crash_interval(mode: u8, mega: bool, v_bp: u16) -> i64 {
    if mode == 1 && !mega && v_bp < 6668 { SOLO_CRASH_EVERY } else { CRASH_EVERY }
}
pub const CRASH_WARN: i64 = 5;
pub const CRASH_TAIL_MS: i64 = 2_500;
pub const STREET_END_Z: i32 = STREET_TOP_Z - 2640;
pub const STREET_TOP_Z: i32 = 540;
/// GD's street is 264 m long; ours spans STREET_END_Z..STREET_TOP_Z.
pub const GD_STREET_MM: i64 = 264_000;
/// A Mega detected while a Crash runs waits this long after it clears.
pub const MEGA_GAP: i64 = 3;

/// The bear wave comes in three speeds. SOL's realised volatility sets the odds (calm: mostly Slow; hot: mostly
/// Fast); the private secret stream rolls the kind at the siren, which announces it. A Mega Crash is always Fast.
pub mod wave_kind {
    pub const SLOW: u8 = 0;
    pub const MEDIUM: u8 = 1;
    pub const FAST: u8 = 2;
}
/// Speed of each kind as a percentage of GD's 14 m/s.
pub const WAVE_PCT: [i64; 3] = [65, 100, 150];
/// Odds (out of 100) of Slow / Medium / Fast in a calm, normal and hot market (v below 1/3, 2/3, or above).
pub const WAVE_ODDS: [[u64; 3]; 3] = [[60, 30, 10], [25, 50, 25], [10, 30, 60]];

/// The wave's kind for this siren: `roll` is uniform in 0..100 from the secret stream.
pub fn wave_kind_for(v_bp: u16, mega: bool, roll: u64) -> u8 {
    if mega {
        return wave_kind::FAST;
    }
    let band = (v_bp as usize * 3 / 10_001).min(2);
    let odds = WAVE_ODDS[band];
    if roll < odds[0] {
        wave_kind::SLOW
    } else if roll < odds[0] + odds[1] {
        wave_kind::MEDIUM
    } else {
        wave_kind::FAST
    }
}

/// Wave speed in GD millimetres per second for a wave kind.
pub fn wave_speed_mmps(kind: u8) -> i64 {
    14_000 * WAVE_PCT[(kind as usize).min(2)] / 100
}

/// Wave height in centimetres (shown to players; Mega doubles it).
pub fn wave_height_cm(v_bp: u16, mega: bool) -> i64 {
    210 * (10_000 + v_bp as i64) / 10_000 * if mega { 2 } else { 1 }
}

/// Milliseconds after launch the front reaches street position z (None above the street: homes and the plaza).
pub fn arrival_ms(z: i32, kind: u8) -> Option<i64> {
    if z > STREET_TOP_Z {
        return None;
    }
    let z = z.max(STREET_END_Z);
    let gd_mm = (z - STREET_END_Z) as i64 * GD_STREET_MM / (STREET_TOP_Z - STREET_END_Z) as i64;
    Some(gd_mm * 1_000 / wave_speed_mmps(kind))
}

/// How long after launch the whole Crash has cleared (the tail passed home).
pub fn crash_len_ms(kind: u8) -> i64 {
    GD_STREET_MM * 1_000 / wave_speed_mmps(kind) + CRASH_TAIL_MS
}

/// Whether street position z is inside the danger band `t_ms` after launch.
pub fn in_band(z: i32, kind: u8, t_ms: i64) -> bool {
    arrival_ms(z, kind).is_some_and(|a| t_ms >= a && t_ms < a + CRASH_TAIL_MS)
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
/// Diamond Lock: 60 s, +30 s for each floor built onto the base, +15 s per Lock Time level (3 floors and Lock Time 4
/// = 180 s), then a 120 s cooldown.
pub const LOCK_SECS: i64 = 60;
pub const LOCK_PER_FLOOR: i64 = 30;
pub const LOCK_PER_LVL: i64 = 15;
pub const LOCK_COOLDOWN: i64 = 120;

/// How long a Diamond Lock holds: grows with the base's level (floors built, `floors_lvl` 0-2) and Lock Time.
pub fn lock_secs(floors_lvl: u8, lock_lvl: u8) -> i64 {
    LOCK_SECS + LOCK_PER_FLOOR * floors_lvl as i64 + LOCK_PER_LVL * lock_lvl as i64
}

// ---------------------------------------------------------------- spawns

/// Listings refresh this often.
pub const LISTING_EVERY: i64 = 60;
/// The tier a street block lists.
pub fn block_tier(b: u8) -> u8 {
    b.min(TIER_MYTHIC)
}

/// The block a returned brainrot of tier `t` is relisted in (Whale, Insider, Genesis: the Rug Vault).
pub fn tier_block(t: u8) -> u8 {
    t.min(VAULT_BLOCK)
}

/// A brainrot of tier `t` picked by `r` (bot starter pads; street listings use the secret RNG).
pub fn species_of(t: u8, r: u64) -> u8 {
    let n = tier_size(t) as u64;
    tier_members(t).nth((r % n.max(1)) as usize).unwrap_or(1)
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
    fn distance_sqrt_rounds_down() {
        for n in [-1, 0, 1, 2, 9999, 10000, 10001, i64::MAX] {
            let root = isqrt(n) as i128;
            let squared = n.max(0) as i128;
            assert!(root * root <= squared && squared < (root + 1) * (root + 1));
        }
    }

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
    fn the_lock_grows_with_the_base() {
        assert_eq!(lock_secs(0, 0), 60, "a one-floor base");
        assert_eq!(lock_secs(1, 0), 90, "second floor built");
        assert_eq!(lock_secs(2, 0), 120, "all three floors");
        assert_eq!(lock_secs(2, 4), 180, "three floors and Lock Time maxed");
        assert!((0..=2).all(|f| lock_secs(f + 1, 0) > lock_secs(f, 0)));
    }

    #[test]
    fn carrying_loot_slows_you() {
        for lvl in 0..=6 {
            assert_eq!(run_speed(lvl, true), run_speed(lvl, false) * 75 / 100);
            assert!(max_step(500, lvl, true) < max_step(500, lvl, false));
        }
    }

    #[test]
    fn catalog_is_whole() {
        let sizes: Vec<u8> = (0..8).map(tier_size).collect();
        assert_eq!(sizes, vec![14, 11, 11, 10, 7, 5, 4, 2]);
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
        let old = |price: u64, r: u64| {
            if price == 0 || r == 0 {
                return 10_000;
            }
            let change = (price as i128 - r as i128) * 10_000 / r as i128;
            if change > 20 { 15_000 } else if change < -20 { 7_000 } else { 10_000 }
        };
        let mut x: u64 = 0x2545_F491_4F6C_DD1D;
        for _ in 0..20_000 {
            x ^= x << 13;
            x ^= x >> 7;
            x ^= x << 17;
            let r = (x >> 8) % 10_000_000_000 + 1;
            for price in [r, r + r / 400, r - r / 400, r + r * 21 / 10_000, r - r * 21 / 10_000, r + r / 500, r - r / 500, x, x % 10_000] {
                assert_eq!(mood_bps(price, r), old(price, r), "price {price} ref {r}");
            }
        }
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
        assert_eq!(carry_cap(9), 3);
        assert_eq!(pad_cap(0), 4);
        assert_eq!(pad_cap(1), 8);
        assert_eq!(pad_cap(9), 12);
        assert_eq!(yoink_hold_ms(11), 3_000);
    }

    #[test]
    fn the_wave_follows_gd() {
        // v = 0: 14 m/s, reaches home after 18.86 s; v = 1: 21 m/s, 12.57 s (GD table)
        assert_eq!(crash_len_ms(wave_kind::MEDIUM) - CRASH_TAIL_MS, 18_857);
        assert_eq!(crash_len_ms(wave_kind::FAST) - CRASH_TAIL_MS, 12_571);
        assert_eq!(crash_len_ms(wave_kind::SLOW) - CRASH_TAIL_MS, 29_010);
        assert_eq!(wave_height_cm(0, false), 210);
        assert_eq!(wave_height_cm(5_000, false), 315);
        assert_eq!(wave_height_cm(10_000, true), 840);
        // the far end is hit at launch, home never
        let m = wave_kind::MEDIUM;
        assert!(in_band(STREET_END_Z, m, 0) && !in_band(STREET_END_Z, m, CRASH_TAIL_MS));
        assert!(!in_band(700, m, 10_000));
        let mid = arrival_ms(0, m).unwrap();
        assert!(!in_band(0, m, mid - 1) && in_band(0, m, mid) && !in_band(0, m, mid + CRASH_TAIL_MS));
        assert!(arrival_ms(0, wave_kind::FAST).unwrap() < mid && mid < arrival_ms(0, wave_kind::SLOW).unwrap());
    }

    #[test]
    fn the_market_sets_the_odds_of_each_wave() {
        let count = |v: u16| {
            let mut c = [0; 3];
            for roll in 0..100 {
                c[wave_kind_for(v, false, roll) as usize] += 1;
            }
            c
        };
        assert_eq!(count(0), [60, 30, 10], "calm market: mostly Slow");
        assert_eq!(count(5_000), [25, 50, 25]);
        assert_eq!(count(10_000), [10, 30, 60], "hot market: mostly Fast");
        assert!((0..100).all(|roll| wave_kind_for(0, true, roll) == wave_kind::FAST), "a Mega is always Fast");
        // a green candle keeps you dry; claiming one off the roof doesn't
        let roof = refuge_point(3, 1);
        assert!(sheltered(roof, 4) && !sheltered(roof, 0) && !sheltered((0, roof.1), 4));
    }

    #[test]
    fn all_socket_centres_are_at_least_eight_metres_apart() {
        assert_eq!((STREET_SLOTS, SOCKETS), (40, 94));
        assert_eq!(i64::from(STREET_TOP_Z - STREET_END_Z) * 100, GD_STREET_MM);
        for s in 0..SOCKETS {
            for other in 0..s {
                assert!(dist2(socket_pos(s), socket_pos(other)) >= 80 * 80, "{s} too close to {other}");
            }
        }
    }

    #[test]
    fn the_street_matches_gd() {
        assert_eq!(d_to_z(0), STREET_TOP_Z);
        assert_eq!(d_to_z(2640), STREET_END_Z);
        // 94 sockets, each in its block's depth range and on its lane
        for s in 0..SOCKETS {
            let b = socket_block(s) as i32;
            let (x, z) = socket_pos(s);
            assert!(matches!(x.abs(), 70 | 200));
            assert!(in_bounds((x, z)) && x.abs() < STREET_HALF_W);
            assert!(!on_high_ground((x, z)));
            let (top, end) = (d_to_z(600 * b), d_to_z(if b == 4 { 2640 } else { 600 * b + 480 }));
            assert!(z <= top && z > end, "socket {s} at {z} outside block {b}");
            assert!(!on_plate((x, z)) || b == 4, "socket {s} on a plate");
        }
        assert_eq!(BLOCK_START[4] - BLOCK_START[3], 20, "Red omits two pairs");
        // every bag row lists 40, within each block's sockets; one full normal bag has exactly one Mythic
        for mode in 0..3 {
            for row in BAG_ROWS[mode] {
                assert_eq!(row.iter().map(|&c| c as u32).sum::<u32>(), 40);
                for b in 0..BLOCKS {
                    assert!(row[b] as usize <= BLOCK_START[b + 1] - BLOCK_START[b]);
                }
            }
        }
        assert_eq!(BAG_ROWS[MODE_NORMAL].iter().map(|r| r[4]).sum::<u8>(), 1);
        // the vault wall sits between the plates, the runaway turns before it
        assert!(VAULT_PLATE.1 > VAULT_WALL_Z && VAULT_PLATE_IN.1 < VAULT_WALL_Z && RUNAWAY_TURN_Z > VAULT_WALL_Z);
        // refuges: 26 decks, none on the sprint lane
        assert!(on_high_ground(refuge_point(0, -1)) && on_high_ground(refuge_point(12, 1)));
        assert!(!on_high_ground((0, d_to_z(100))) && !on_high_ground((REFUGE_X0 - 1, d_to_z(100))));
    }

    #[test]
    fn dev_hour_is_saturday_1800_utc() {
        // 2026-12-19 is a Saturday
        let sat = 1_797_638_400; // 2026-12-19 00:00 UTC
        assert!(!dev_hour_at(sat + 17 * 3_600 + 3_599));
        assert!(dev_hour_at(sat + 18 * 3_600));
        assert!(dev_hour_at(sat + 18 * 3_600 + 3_599));
        assert!(!dev_hour_at(sat + 19 * 3_600));
        assert!(!dev_hour_at(sat - 86_400 + 18 * 3_600), "Friday");
    }

    #[test]
    fn species_stay_in_their_tier() {
        for t in 0..=TIER_GENESIS {
            for r in 0..50 {
                assert_eq!(tier(species_of(t, r)), t);
            }
        }
    }

    #[test]
    fn net_worth_counts_the_base() {
        assert_eq!(net_worth(100, &[1, 0, 1]), 500);
    }
}
