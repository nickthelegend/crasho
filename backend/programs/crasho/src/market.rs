//! The live-market history every room reads (GD §4 oracle contract), as plain functions over `Market`.
//!
//! The keeper's MagicBlock crank calls `market_tick` once a second on the rollup with the oracle accounts. An
//! observation is accepted only if it is fresh (published at most 3 s before, or 2 s after, the rollup clock) and not
//! older than the last one for that feed. SOL keeps one accepted close per wall-clock second (301 of them: the 60 s
//! realised volatility needs 61, the five-minute events 301); every coin keeps its last price per 5 s bucket (13: now
//! and 60 s back) for mood and Send It. SOL events require every close. Nothing is backfilled or interpolated.

use crate::catalog::COIN_COUNT;
use crate::state::{Market, BUCKETS, SOL_RING};

/// GD: an observation older than 3 s, or more than 2 s in the future, is not live.
pub const MAX_AGE: i64 = 3;
pub const MAX_AHEAD: i64 = 2;
pub const BUCKET_SECS: i64 = 5;
/// v = 1 at 0.6% realised volatility over the last minute.
pub const RV_CAP_PPB: i128 = 6_000_000;

pub fn fresh(ts: i64, now: i64) -> bool {
    ts != 0 && ts >= now - MAX_AGE && ts <= now + MAX_AHEAD
}

/// Records coin `c`'s observation (price mantissa, publish time) at rollup time `now`. Returns whether it was accepted.
pub fn record(m: &mut Market, c: usize, px: u64, ts: i64, now: i64) -> bool {
    if c >= COIN_COUNT || px == 0 || !fresh(ts, now) || ts < m.ts[c] {
        return false;
    }
    m.px[c] = px;
    m.ts[c] = ts;
    let b = now.div_euclid(BUCKET_SECS);
    let i = b.rem_euclid(BUCKETS as i64) as usize;
    m.bucket[c][i] = px;
    m.bucket_no[c][i] = b as u32;
    if c == 0 {
        let i = now.rem_euclid(SOL_RING as i64) as usize;
        m.sol[i] = px;
        m.sol_sec[i] = now as u32;
    }
    m.samples += 1;
    true
}

/// SOL's accepted close at wall-clock second `sec`, if that second was sampled.
pub fn sol_at(m: &Market, sec: i64) -> Option<u64> {
    let i = sec.rem_euclid(SOL_RING as i64) as usize;
    (m.sol_sec[i] as i64 == sec && m.sol[i] != 0).then_some(m.sol[i])
}

/// The newest second at or before `now` that holds a SOL close, looking back at most 2 s (the crank's own jitter).
pub fn sol_head(m: &Market, now: i64) -> Option<i64> {
    (0..=2).map(|k| now - k).find(|&s| sol_at(m, s).is_some())
}

/// 60 s realised volatility of SOL ending at `now`, as v in basis points (0..=10_000), from 61 consecutive closes:
/// sqrt(sum r^2) with r = dP/P (equal to ln(P/P') to well under 0.1% of v at one-second moves), divided by 0.6%.
/// None when the window isn't complete (GD: then v = 0 for sizing, and nothing invented is shown).
pub fn sol_v_bp(m: &Market, now: i64) -> Option<u16> {
    let head = sol_head(m, now)?;
    let mut sum = 0u64;
    let mut prev = sol_at(m, head - 60)?;
    let cap = RV_CAP_PPB as u64;
    for s in (head - 59)..=head {
        let p = sol_at(m, s)?;
        // Only the magnitude matters after squaring. Saturate at the volatility
        // cap, but still check every timestamp before accepting the window.
        if sum < cap * cap {
            let delta = p.abs_diff(prev);
            let r = match delta.checked_mul(1_000_000_000) {
                Some(n) => (n / prev).min(cap),
                None => ((delta as u128 * 1_000_000_000 / prev as u128).min(cap as u128)) as u64,
            };
            sum += r * r;
        }
        prev = p;
    }
    Some((sum.isqrt() * 10_000 / cap).min(10_000) as u16)
}

/// SOL's five-minute move class from 301 consecutive closes: -1 strictly below -1%, +1 strictly above +1%, 0 inside
/// (exactly +/-1% is quiet). None without a complete window.
pub fn sol_5m(m: &Market, now: i64) -> Option<i8> {
    let head = sol_head(m, now)?;
    let old = sol_at(m, head - 300)?;
    // Check consecutive timestamps in physical ring order. Signed remainder
    // per sample costs more than the actual comparison on SBF.
    let mut i = (head - 299).rem_euclid(SOL_RING as i64) as usize;
    for sec in head - 299..head {
        if m.sol_sec[i] as i64 != sec || m.sol[i] == 0 {
            return None;
        }
        i += 1;
        if i == SOL_RING {
            i = 0;
        }
    }
    let new = sol_at(m, head)? as u128;
    let old = old as u128;
    Some(if new * 100 < old * 99 {
        -1
    } else if new * 100 > old * 101 {
        1
    } else {
        0
    })
}

/// Real endpoints 60 s apart. Permit one skipped interior five-second bucket
/// (10 s between observations) without weakening current-quote freshness.
fn coin_minute_ago(m: &Market, c: usize, now: i64) -> Option<u64> {
    let b = now.div_euclid(BUCKET_SECS);
    let oldest = b - (BUCKETS as i64 - 1);
    let start = oldest.rem_euclid(BUCKETS as i64) as usize;
    let mut i = start;
    let mut missed = false;
    for expected in oldest..=b {
        if m.bucket_no[c][i] as i64 != expected || m.bucket[c][i] == 0 {
            if missed || expected == oldest || expected == b { return None; }
            missed = true;
        }
        i += 1;
        if i == BUCKETS {
            i = 0;
        }
    }
    Some(m.bucket[c][start])
}

/// Coin `c`'s live price at `now` (None if stale or missing: "market closed").
pub fn live(m: &Market, c: usize, now: i64) -> Option<u64> {
    (c < COIN_COUNT && fresh(m.ts[c], now) && m.px[c] != 0).then_some(m.px[c])
}

/// Whether coin `c` has a fresh, usable 60 s window (Send It may start).
pub fn window_ok(m: &Market, c: usize, now: i64) -> bool {
    live(m, c, now).is_some() && coin_minute_ago(m, c, now).is_some()
}

/// Mood multiplier in basis points (GD: Pumping above +0.20% x1.5, Dumping below -0.20% x0.7, else x1; x1 whenever the
/// coin isn't live or its minute isn't complete).
pub fn mood(m: &Market, c: usize, now: i64) -> u64 {
    match (live(m, c, now), coin_minute_ago(m, c, now)) {
        (Some(p), Some(old)) => crate::logic::mood_bps(p, old),
        _ => 10_000,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn market() -> Box<Market> {
        Box::new(bytemuck::Zeroable::zeroed())
    }

    #[test]
    fn stale_future_and_backwards_prices_are_refused() {
        let mut m = market();
        assert!(record(&mut m, 0, 100, 1_000, 1_001));
        assert!(!record(&mut m, 0, 100, 990, 1_001), "older than 3 s");
        assert!(!record(&mut m, 0, 100, 1_010, 1_001), "more than 2 s ahead");
        assert!(!record(&mut m, 0, 100, 999, 1_001), "backwards for this feed");
        assert!(!record(&mut m, 0, 0, 1_001, 1_001), "nonpositive");
        assert!(record(&mut m, 0, 101, 1_000, 1_001), "a repeated fresh publication still counts");
    }

    #[test]
    fn volatility_needs_a_complete_minute() {
        let mut m = market();
        for s in 0..60 {
            record(&mut m, 0, 100_000_000, 10_000 + s, 10_000 + s);
        }
        assert_eq!(sol_v_bp(&m, 10_059), None, "60 closes are not 61");
        record(&mut m, 0, 100_000_000, 10_060, 10_060);
        assert_eq!(sol_v_bp(&m, 10_060), Some(0), "flat");
        // alternate +/-0.1% each second: RV = sqrt(60) * 0.1% ~ 0.77% > 0.6% -> v capped at 1
        let mut m = market();
        for s in 0..=60 {
            let p = if s % 2 == 0 { 100_000_000 } else { 100_100_000 };
            record(&mut m, 0, p, 20_000 + s, 20_000 + s);
        }
        assert_eq!(sol_v_bp(&m, 20_060), Some(10_000));
        // one 0.3% move in the minute: v = 0.5
        let mut m = market();
        for s in 0..=60 {
            let p = if s < 30 { 100_000_000 } else { 100_300_000 };
            record(&mut m, 0, p, 30_000 + s, 30_000 + s);
        }
        assert!((4_990..=5_000).contains(&sol_v_bp(&m, 30_060).unwrap()));
        // a missed second breaks the window
        let mut m = market();
        for s in (0..=60).filter(|&s| s != 30) {
            record(&mut m, 0, 100_000_000, 40_000 + s, 40_000 + s);
        }
        assert_eq!(sol_v_bp(&m, 40_060), None);
    }

    #[test]
    fn extreme_volatility_still_requires_every_close() {
        let mut m = market();
        for s in 0..=60 {
            let p = if s == 0 { 1 } else { u64::MAX };
            record(&mut m, 0, p, 60_000 + s, 60_000 + s);
        }
        assert_eq!(sol_v_bp(&m, 60_060), Some(10_000));
        m.sol_sec[60_050 % SOL_RING] = 0;
        assert_eq!(sol_v_bp(&m, 60_060), None);
    }

    #[test]
    fn five_minute_events_are_strict() {
        let run = |end: u64| {
            let mut m = market();
            for s in 0..=300 {
                let p = if s == 300 { end } else { 100_000_000 };
                record(&mut m, 0, p, 50_000 + s, 50_000 + s);
            }
            sol_5m(&m, 50_300)
        };
        assert_eq!(run(98_999_999), Some(-1));
        assert_eq!(run(99_000_000), Some(0), "exactly -1% is quiet");
        assert_eq!(run(101_000_000), Some(0), "exactly +1% is quiet");
        assert_eq!(run(101_000_001), Some(1));
        let mut m = market();
        for s in 0..300 {
            record(&mut m, 0, 100, 60_000 + s, 60_000 + s);
        }
        assert_eq!(sol_5m(&m, 60_299), None, "300 closes are not 301");
    }

    #[test]
    fn one_interior_gap_keeps_real_endpoints_and_current_freshness() {
        let mut m = market();
        for s in (0..=60).step_by(5).filter(|&s| s != 30) {
            assert!(record(&mut m, 3, 10000, 70000 + s, 70000 + s));
        }
        assert!(window_ok(&m, 3, 70060));
        assert!(!window_ok(&m, 3, 70064));
        m.bucket[3][(70035 / 5) % BUCKETS] = 0;
        assert!(!window_ok(&m, 3, 70060));
    }

    #[test]
    fn mood_and_windows() {
        let mut m = market();
        for s in 0..=60 {
            let p = if s == 60 { 10_030 } else { 10_000 };
            record(&mut m, 3, p, 70_000 + s, 70_000 + s);
        }
        assert_eq!(mood(&m, 3, 70_060), 15_000, "+0.3% in a minute: pumping");
        assert!(window_ok(&m, 3, 70_060));
        assert_eq!(mood(&m, 3, 70_070), 10_000, "stale: market closed, x1");
        assert!(!window_ok(&m, 3, 70_070));
        assert_eq!(mood(&m, 4, 70_060), 10_000, "never sampled");
    }
}
