//! The long game (GD §5) as pure functions over a `Home`: the Cycle multiplier, hold-to-own, Next Cycle cards, Moonswap,
//! Airdrop odds, upgrade curves, Bench and Cold Wallet, Rug Insurance and the Collection.
//!
//! GD numbers its 16 core faces 01-16; the program's roster has 64. Cards name the same faces, mapped by name to roster
//! ids (01 Priority Fee Plum = 15, 02 Sir Bonkalot = 1, ... 16 Candle King of Crash = 48).

use crate::logic::*;
use crate::state::*;

/// Score (GD §11) for the long-game actions.
pub const MOONSWAP_PTS: u32 = 60;
pub const AIRDROP_PTS: u32 = 15;
pub const CYCLE_PTS: u32 = 1_000;
pub const COLLECTION_PTS: u32 = 1_000;
pub const FIRST_COLD_PTS: u32 = 10;
pub const FIRST_INSURE_PTS: u32 = 10;

/// Owned-bit on Bench and Cold Wallet entries.
pub const OWNED_BIT: u8 = 0x80;

// ---------------------------------------------------------------- Cycle multiplier

/// 1.5^R as an exact fraction (3^R / 2^R).
pub fn cycle_frac(r: u16) -> (u128, u128) {
    let r = r.min(40) as u32;
    (3u128.pow(r), 2u128.pow(r))
}

/// 3^r for r = 0..=40, built at compile time (u128 pow and divide are software routines on SBF and ran per pad per tick).
const POW3: [u128; 41] = {
    let mut t = [1u128; 41];
    let mut i = 1;
    while i < 41 {
        t[i] = t[i - 1] * 3;
        i += 1;
    }
    t
};

/// `wen` x 1.5^r, floored: exactly `wen * 3^r / 2^r` (the divisor is a power of two, so a shift).
pub fn apply_cycle(wen: u64, r: u16) -> u64 {
    let r = r.min(40) as usize;
    if r == 0 {
        return wen;
    }
    // Even 3^40 fits a u64. Only very late Cycles need a wide product.
    let factor = POW3[r] as u64;
    match wen.checked_mul(factor) {
        Some(product) => product >> r,
        None => ((wen as u128 * factor as u128) >> r).min(u64::MAX as u128) as u64,
    }
}

// ---------------------------------------------------------------- hold to own (EARNING.md)

/// How long a copy must sit on its owner's base, never stolen, to become Owned (steal-proof): Common 1 h, Rare 3 h,
/// Epic 6 h, Legendary 12 h, Mythic and above 24 h.
pub fn own_after(t: u8) -> i64 {
    match t {
        0 => 3_600,
        1 => 3 * 3_600,
        2 => 6 * 3_600,
        3 => 12 * 3_600,
        _ => 24 * 3_600,
    }
}

/// Marks every pad whose unbroken tenure is long enough as Owned. Returns the ids that just became Owned.
pub fn mature(h: &mut Home, now: i64) -> impl Iterator<Item = u8> + '_ {
    h.pads.iter_mut().filter_map(move |p| {
        if p.creature != 0 && p.owned == 0 && p.lifted == 0 && p.claim == 0 && now - p.held_since >= own_after(tier(p.creature)) {
            p.owned = 1;
            Some(p.creature)
        } else {
            None
        }
    })
}

// ---------------------------------------------------------------- upgrades (GD §5 curves)

/// Upgrade kinds: 0 Run Speed (6 ranks), 1 Carry (2), 2 Floors (2: each opens 4 spots), 3 Diamond Lock time (4).
pub const UPGRADE_MAX: [u8; 4] = [6, 2, (MAX_FLOORS - 1) as u8, 4];
const UPGRADE_FIRST: [u64; 4] = [400, 8_000, 0, 3_000];
/// A floor is four of GD's pad openings at once: 5,000 x 1.6^k for pads 5-8, then pads 9-12.
const FLOOR_COST: [u64; 2] = [46_280, 303_301];
/// Score per purchased step: Speed 30, Carry 75, a floor 4 x 50, Lock time 40.
pub const UPGRADE_PTS: [u32; 4] = [30, 75, 200, 40];

/// round-half-up(first x 1.6^(k-1)) for purchase k = level + 1, never compounding rounded costs.
pub fn gd_curve(first: u64, level: u8) -> u64 {
    let k = level as u32;
    let num = first as u128 * 16u128.pow(k);
    let den = 10u128.pow(k);
    ((2 * num + den) / (2 * den)) as u64
}

pub fn upgrade_cost(kind: usize, level: u8) -> u64 {
    if kind == 2 {
        return FLOOR_COST[(level as usize).min(1)];
    }
    gd_curve(UPGRADE_FIRST[kind], level)
}

// ---------------------------------------------------------------- placing new copies

/// Where a new copy went.
#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Placed {
    Pad(usize),
    Bench(usize),
    Nowhere,
}

/// Only a strictly stronger incoming copy may displace an ordinary producer.
/// The Bench slot is already reserved by pick_spot or place_new.
pub fn promotion_pad(h: &Home, id: u8, now: i64) -> Option<usize> {
    h.pads[..pad_cap(h.upgrades[2])].iter().enumerate()
        .filter(|(_, p)| p.creature != 0 && p.claim == 0 && p.lifted == 0 && p.owned == 0
            && p.lev == 0 && p.insured_until <= now && rate(p.creature) < rate(id))
        .min_by_key(|(_, p)| rate(p.creature)).map(|(i, _)| i)
}

pub fn overflow(h: &mut Home, b: usize, id: u8, now: i64) -> Placed {
    if let Some(i) = promotion_pad(h, id, now) {
        h.bench[b] = h.pads[i].creature;
        h.replace(i, Pad { creature: id, placed_at: now, held_since: now, ..Default::default() });
        Placed::Pad(i)
    } else {
        h.bench[b] = id;
        Placed::Bench(b)
    }
}

/// Lowest free open pad, then the Bench (GD: "Fill lowest free pad then Bench").
pub fn place_new(h: &mut Home, id: u8, now: i64) -> Placed {
    let cap = pad_cap(h.upgrades[2]);
    if let Some(p) = (0..cap).find(|&p| h.pads[p].creature == 0 && h.pads[p].lifted == 0) {
        h.replace(p, Pad { creature: id, placed_at: now, held_since: now, ..Default::default() });
        return Placed::Pad(p);
    }
    if let Some(b) = h.bench.iter().position(|&x| x == 0) {
        return overflow(h, b, id, now);
    }
    Placed::Nowhere
}

/// Reveals a species in the Collection. Returns the score: +100 for a new face, +1,000 more when that completes the
/// core Collection (every Common to Mythic face).
pub fn discover(h: &mut Home, id: u8) -> u32 {
    if !(1..=64).contains(&id) || h.discovered & (1u64 << (id - 1)) != 0 {
        return 0;
    }
    h.discovered |= 1u64 << (id - 1);
    let mut pts = 100;
    if h.collection_done == 0 && h.discovered & core_mask() == core_mask() {
        h.collection_done = 1;
        pts += COLLECTION_PTS;
    }
    pts
}

/// Bits of every core face (tiers Common..Mythic).
pub fn core_mask() -> u64 {
    (1..=64u8).filter(|&id| tier(id) <= TIER_MYTHIC).fold(0u64, |m, id| m | 1u64 << (id - 1))
}

// ---------------------------------------------------------------- settled copies (pads + Bench + Cold Wallet)

/// A source index: 0..MAX_PADS = pad, then the Bench, then the Cold Wallet.
pub const SRC_BENCH: usize = MAX_PADS;
pub const SRC_COLD: usize = MAX_PADS + BENCH;
pub const SRC_END: usize = SRC_COLD + COLD_WALLET;

/// The settled copy at source `i`: (id, owned). Pads must be untouched (no lift, claim or live Send It).
pub fn settled(h: &Home, i: usize, now: i64) -> Option<(u8, bool)> {
    if i < MAX_PADS {
        let p = h.pads[i];
        let live_send = p.lev != 0 && (p.lev_entry != 0 || now < p.lev_until);
        return (p.creature != 0 && p.lifted == 0 && p.claim == 0 && !live_send).then_some((p.creature, p.owned != 0));
    }
    let raw = if i < SRC_COLD {
        h.bench[i - SRC_BENCH]
    } else if i < SRC_END {
        h.cold[i - SRC_COLD]
    } else {
        0
    };
    (raw & !OWNED_BIT != 0).then_some((raw & !OWNED_BIT, raw & OWNED_BIT != 0))
}

pub fn take(h: &mut Home, i: usize) {
    if i < MAX_PADS {
        h.replace(i, Pad::default());
    } else if i < SRC_COLD {
        h.bench[i - SRC_BENCH] = 0;
    } else if i < SRC_END {
        h.cold[i - SRC_COLD] = 0;
    }
}

// ---------------------------------------------------------------- Moonswap

/// Validates three distinct settled copies of one tier and returns (output tier, fee): 10 x the mean base rate,
/// rounded up (GD keeps exact thirds; the chain charges whole Wen). Commons -> Rare, Rare -> Epic, Epic -> Legendary;
/// Legendary and above can't go in (only the Rug Vault makes Mythics).
pub fn moonswap_quote(h: &Home, srcs: [u8; 3], now: i64) -> Option<(u8, u64)> {
    let s = srcs.map(|x| x as usize);
    if s[0] == s[1] || s[0] == s[2] || s[1] == s[2] {
        return None;
    }
    let ids: Vec<u8> = s.iter().map(|&i| settled(h, i, now).map(|c| c.0)).collect::<Option<_>>()?;
    let t = tier(ids[0]);
    if t > 2 || ids.iter().any(|&id| tier(id) != t) {
        return None;
    }
    let sum: u64 = ids.iter().map(|&id| rate(id)).sum();
    Some((t + 1, (10 * sum).div_ceil(3)))
}

// ---------------------------------------------------------------- Airdrop

/// Only the welcome draw goes straight Home. Later drops are shared street listings.
pub const AIRDROP_EVERY: i64 = 300;

pub fn airdrop_due(h: &Home) -> bool {
    h.airdrops == 0 && h.active_s as i64 >= h.airdrop_next
}

/// GD: first Airdrop 80/20/0/0/0, later 52/28/15/5/0, from 100 equal tickets.
pub fn airdrop_tier(first: bool, ticket: u64) -> u8 {
    let t = ticket % 100;
    let odds: [u64; 4] = if first { [80, 100, 100, 100] } else { [52, 80, 95, 100] };
    odds.iter().position(|&c| t < c).unwrap_or(0) as u8
}

// ---------------------------------------------------------------- Next Cycle

/// (banked Wen, required roster ids, 0-padded) for Next Cycle 1..=10.
pub const CARDS: [(u64, [u8; 7]); 10] = [
    (550_000, [17, 27, 0, 0, 0, 0, 0]),
    (3_000_000, [15, 4, 28, 38, 0, 0, 0]),
    (6_000_000, [1, 16, 29, 39, 0, 0, 0]),
    (10_000_000, [2, 3, 5, 40, 0, 0, 0]),
    (16_000_000, [27, 28, 38, 47, 0, 0, 0]),
    (27_000_000, [16, 16, 39, 40, 48, 0, 0]),
    (44_000_000, [27, 27, 28, 28, 47, 48, 0]),
    (72_000_000, [38, 38, 39, 39, 40, 47, 0]),
    (115_000_000, [29, 29, 40, 40, 47, 48, 48]),
    (185_000_000, [38, 39, 40, 47, 47, 48, 48]),
];

/// Whether `h` meets its next card: the banked Wen plus distinct settled instances of every required face.
pub fn card_ready(h: &Home, now: i64) -> bool {
    let Some((wen, need)) = CARDS.get(h.cycle as usize) else {
        return false;
    };
    if h.cash < *wen {
        return false;
    }
    let mut used = [false; SRC_END];
    for &id in need.iter().filter(|&&id| id != 0) {
        match (0..SRC_END).find(|&i| !used[i] && settled(h, i, now).map(|c| c.0) == Some(id)) {
            Some(i) => used[i] = true,
            None => return false,
        }
    }
    true
}

/// GD reset: both balances, every copy (pads, Bench, Cold Wallet), policies, Send It, all upgrades and floors go;
/// R, Collection, times yoinked, lifetime and season score, shield age and the Airdrop clock stay.
pub fn next_cycle(h: &mut Home) {
    h.cash = 0;
    h.pile = 0;
    h.collect_rem = 0;
    for i in 0..MAX_PADS {
        h.replace(i, Pad::default());
    }
    h.bench = [0; BENCH];
    h.cold = [0; COLD_WALLET];
    h.upgrades = [0; 4];
    h.send_ready = 0;
    h.cold_scored = 0;
    h.insured_scored = 0;
    h.cycle += 1;
}

// ---------------------------------------------------------------- Rug Insurance

pub const INSURE_SECS: i64 = 300;

/// Premium 8 x base rate; unreversed losses pay the lower of 40x rate and four premiums at settlement.
pub fn premium(id: u8) -> u64 {
    8 * rate(id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn home() -> Box<Home> {
        Box::new(bytemuck::Zeroable::zeroed())
    }

    #[test]
    fn cycle_multiplier_is_exact() {
        assert_eq!(apply_cycle(1_000, 0), 1_000);
        assert_eq!(apply_cycle(1_000, 1), 1_500);
        assert_eq!(apply_cycle(1_000, 2), 2_250);
        assert_eq!(apply_cycle(1_000, 10), 57_665); // GD x57.67
        // the shift form equals the original u128 divide everywhere
        let mut x: u64 = 0x9E37_79B9_7F4A_7C15;
        for r in 0..=45u16 {
            for _ in 0..200 {
                x ^= x << 13;
                x ^= x >> 7;
                x ^= x << 17;
                for wen in [x, x >> 20, x >> 40, x % 1_000, u64::MAX] {
                    let (n, d) = cycle_frac(r);
                    assert_eq!(apply_cycle(wen, r), (wen as u128 * n / d).min(u64::MAX as u128) as u64);
                }
            }
        }
    }

    #[test]
    fn gd_upgrade_curves() {
        let speed: Vec<u64> = (0..6).map(|k| upgrade_cost(0, k)).collect();
        assert_eq!(speed, [400, 640, 1_024, 1_638, 2_621, 4_194]);
        assert_eq!((upgrade_cost(1, 0), upgrade_cost(1, 1)), (8_000, 12_800));
        let lock: Vec<u64> = (0..4).map(|k| upgrade_cost(3, k)).collect();
        assert_eq!(lock, [3_000, 4_800, 7_680, 12_288]);
        let pads: Vec<u64> = (0..8).map(|k| gd_curve(5_000, k)).collect();
        assert_eq!(pads, [5_000, 8_000, 12_800, 20_480, 32_768, 52_429, 83_886, 134_218]);
        assert_eq!(upgrade_cost(2, 0), pads[..4].iter().sum::<u64>());
        assert_eq!(upgrade_cost(2, 1), pads[4..].iter().sum::<u64>());
    }

    #[test]
    fn hold_to_own_needs_unbroken_tenure() {
        let mut h = home();
        h.pads[0] = Pad {
            creature: 1,
            held_since: 0,
            ..Default::default()
        };
        h.pads[1] = Pad {
            creature: 16,
            held_since: 0,
            ..Default::default()
        };
        h.pads[2] = Pad {
            creature: 1,
            held_since: 0,
            lifted: 3,
            ..Default::default()
        };
        assert!(mature(&mut h, 3_599).next().is_none());
        assert_eq!(
            mature(&mut h, 3_600).collect::<Vec<_>>(),
            vec![1],
            "Common after 1 h; Rare needs 3 h; a lifted copy waits"
        );
        assert_eq!(mature(&mut h, 3 * 3_600).collect::<Vec<_>>(), vec![16]);
        assert_eq!(h.pads[2].owned, 0);
    }

    #[test]
    fn moonswap_rules() {
        let mut h = home();
        for (i, id) in [1u8, 2, 3, 15, 47].iter().enumerate() {
            h.replace(i, Pad { creature: *id, ..Default::default() });
        }
        h.bench[0] = 4;
        assert_eq!(moonswap_quote(&h, [0, 1, 2], 0), Some((1, (10 * (5 + 5 + 6) as u64).div_ceil(3))));
        assert_eq!(moonswap_quote(&h, [0, 1, SRC_BENCH as u8], 0), Some((1, 54)), "a Bench copy counts");
        assert_eq!(moonswap_quote(&h, [0, 0, 1], 0), None, "distinct instances");
        assert_eq!(moonswap_quote(&h, [0, 1, 3], 0), None, "one tier");
        h.replace(5, Pad { creature: 47, ..Default::default() });
        h.replace(6, Pad { creature: 48, ..Default::default() });
        assert_eq!(moonswap_quote(&h, [4, 5, 6], 0), None, "no Mythic input");
        h.pads[1].claim = 2;
        assert_eq!(moonswap_quote(&h, [0, 1, 2], 0), None, "a contested pad isn't settled");
    }

    #[test]
    fn airdrop_odds_and_schedule() {
        let count = |first: bool| {
            let mut c = [0u32; 5];
            for t in 0..100 {
                c[airdrop_tier(first, t) as usize] += 1;
            }
            c
        };
        assert_eq!(count(true), [80, 20, 0, 0, 0]);
        assert_eq!(count(false), [52, 28, 15, 5, 0]);
        let mut h = home();
        assert!(airdrop_due(&h), "first join");
        h.airdrops = 1;
        h.airdrop_next = AIRDROP_EVERY;
        h.active_s = 299;
        assert!(!airdrop_due(&h));
        h.active_s = 300;
        assert!(!airdrop_due(&h), "no recurring private claims");
    }

    #[test]
    fn next_cycle_needs_distinct_copies_and_resets() {
        let mut h = home();
        h.cash = 549_999;
        h.replace(0, Pad { creature: 17, ..Default::default() });
        h.cold[0] = 27 | OWNED_BIT;
        assert!(!card_ready(&h, 0));
        h.cash = 550_000;
        assert!(card_ready(&h, 0), "a Cold Wallet copy counts");
        h.pads[0].lev = 2;
        h.pads[0].lev_until = 10;
        assert!(!card_ready(&h, 0), "not while it's Sent");
        h.pads[0].lev = 0;
        h.upgrades = [3, 1, 1, 2];
        h.discovered = 7;
        next_cycle(&mut h);
        assert_eq!((h.cash, h.cycle, h.upgrades, h.discovered), (0, 1, [0; 4], 7));
        assert!(h.pads.iter().all(|p| p.creature == 0) && h.cold == [0; COLD_WALLET]);
        // card 6 needs two distinct copies of 16
        h.cycle = 5;
        h.cash = 27_000_000;
        for (i, id) in [16u8, 39, 40, 48].iter().enumerate() {
            h.replace(i, Pad { creature: *id, ..Default::default() });
        }
        assert!(!card_ready(&h, 0));
        h.bench[3] = 16;
        assert!(card_ready(&h, 0));
    }

    #[test]
    fn new_copies_fill_pads_then_the_bench_and_complete_the_collection() {
        let mut h = home();
        for p in 0..4 {
            assert_eq!(place_new(&mut h, 1, 0), Placed::Pad(p));
        }
        assert_eq!(place_new(&mut h, 2, 0), Placed::Bench(0), "floors 2-3 not built");
        let mut total = 0;
        for id in 1..=64u8 {
            if tier(id) <= TIER_MYTHIC {
                total += discover(&mut h, id);
            }
        }
        let core = (1..=64u8).filter(|&id| tier(id) <= TIER_MYTHIC).count() as u32;
        assert_eq!(total, core * 100 + COLLECTION_PTS);
        assert_eq!(discover(&mut h, 1), 0);
    }

    /// Writes the program's numbers for the SDK's rule mirrors (tests/rules.test.ts compares them).
    #[test]
    fn rules_fixture_for_the_sdk() {
        let sockets: Vec<String> = (0..SOCKETS).map(|s| format!("{:?}", socket_pos(s))).collect();
        let refuges: Vec<String> = (0..13).map(|i| format!("{:?}", refuge_point(i, 1))).collect();
        let costs: Vec<String> = (0..4).map(|k| format!("{:?}", (0..UPGRADE_MAX[k]).map(|l| upgrade_cost(k, l)).collect::<Vec<_>>())).collect();
        let arrivals: Vec<String> = [540, 300, 0, -500, -1000]
            .iter()
            .flat_map(|&z| [0u8, 1, 2].map(|k| format!("[{z},{k},{}]", arrival_ms(z, k).unwrap())))
            .collect();
        let json = format!(
            "{{\"sockets\":[{}],\"refuges\":[{}],\"costs\":[{}],\"arrivals\":[{}],\"vault_plate\":{:?},\"grab\":{},\"tag\":{},\"premium15\":{},\"fee_123\":{},\"lock\":{:?},\"speed\":{:?}}}",
            sockets.join(",").replace('(', "[").replace(')', "]"),
            refuges.join(",").replace('(', "[").replace(')', "]"),
            costs.join(","),
            arrivals.join(","),
            [VAULT_PLATE.0, VAULT_PLATE.1, VAULT_PLATE.2],
            GRAB_RADIUS,
            TAG_RADIUS,
            premium(15),
            {
                let mut h = home();
                for (i, id) in [1u8, 2, 3].iter().enumerate() {
                    h.replace(i, Pad { creature: *id, ..Default::default() });
                }
                moonswap_quote(&h, [0, 1, 2], 0).unwrap().1
            },
            (0..=2u8).flat_map(|f| (0..=4u8).map(move |l| lock_secs(f, l))).collect::<Vec<_>>(),
            (0..=6u8).flat_map(|l| [run_speed(l, false), run_speed(l, true)]).collect::<Vec<_>>(),
        );
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../target");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("rules-fixture.json"), json).unwrap();
    }
}
