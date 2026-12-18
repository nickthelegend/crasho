//! The match engine over persistent Homes: income, holds, delivery, returns, sweeps, gates, the bell. Plain functions
//! over `Room`, `Home` and `Avatar` (no accounts), so every rule, including the attack cases, is unit-tested off chain.
//!
//! A brainrot is never destroyed by a raid: while a thief carries it, its source pad stays reserved (`lifted`), earns
//! nothing and can't be reused. Delivery moves it to the thief's Home (confirmed loss); a tag, a Crash, the bell or a
//! broken hold puts it straight back.

use anchor_lang::prelude::*;

use crate::catalog::COIN_COUNT;
use crate::error::CrashoError;
use crate::logic::*;
use crate::price;
use crate::state::*;
use crate::{
    CrashSiren, GameOver, GreenCandleRain, Listed, Swept, Tagged, YoinkBroken,
};

/// carry_flags bit: the Bounty was on the victim when the hold started.
pub const FLAG_BOUNTY: u8 = 1;
/// A coin whose feed hasn't moved for this long counts as "market closed" (mood x1).
pub const MARKET_CLOSED_AFTER: i64 = 120;

/// When a Home's gate opens: the later of its Diamond Lock and its robbed auto-lock.
pub fn gate_until(h: &Home) -> i64 {
    let robbed = if h.robbed_at == 0 { 0 } else { h.robbed_at + ROBBED_LOCK };
    h.lock_until.max(robbed)
}

/// A Home's production: base Wen/s of its earning pads (reserved ones earn nothing).
pub fn production(h: &Home) -> u64 {
    h.pads[..pad_cap(h.upgrades[2])].iter().filter(|p| p.creature != 0 && p.lifted == 0).map(|p| rate(p.creature)).sum()
}

/// Whether `victim` is the Bounty target: the top producer (ties count), with something to produce.
pub fn bounty_on(r: &Room, victim: usize) -> bool {
    let top = r.prod.iter().copied().max().unwrap_or(0);
    top > 0 && r.prod[victim] == top
}

/// Whether thief `a` (carry level `carry_lvl`) may hold, or keep holding, a yoink on `victim`'s pad `pad` at `now`.
pub fn check_yoink(a: &Avatar, carry_lvl: u8, victim: usize, v: &Home, pad: usize, now: i64, starting: bool) -> Result<()> {
    require!(victim < SEATS && pad < MAX_PADS, CrashoError::Empty);
    require!(victim != a.seat as usize, CrashoError::SelfRob);
    require!(v.shield_ms == 0, CrashoError::Shielded);
    require!(now >= gate_until(v), CrashoError::Locked);
    require!(at_base((a.x, a.z), victim), CrashoError::TooFar);
    require!(a.level as usize == floor_of(pad) + 1, CrashoError::WrongFloor);
    require!(pad < pad_cap(v.upgrades[2]), CrashoError::Empty);
    let p = v.pads[pad];
    require!(p.creature != 0 && p.lifted == 0, CrashoError::Empty);
    require!(p.owned == 0, CrashoError::OwnedForGood);
    let me = a.seat + 1;
    require!(p.claim == 0 || p.claim == me, CrashoError::Claimed);
    if starting {
        require!(now >= p.placed_at + FRESH_SAFE, CrashoError::Shielded);
    }
    require!((a.carrying as usize) < carry_cap(carry_lvl), CrashoError::HandsFull);
    Ok(())
}

/// Starts a hold: reserves the pad for this thief. Returns whether the Bounty was on (frozen now).
pub fn start_hold(r: &Room, a: &mut Avatar, carry_lvl: u8, victim: usize, v: &mut Home, pad: usize, now: i64, slot: u64) -> Result<bool> {
    require!(a.yoink_seat == 0, CrashoError::AlreadyHolding);
    check_yoink(a, carry_lvl, victim, v, pad, now, true)?;
    v.pads[pad].claim = a.seat + 1;
    a.yoink_seat = victim as u8 + 1;
    a.yoink_pad = pad as u8;
    a.yoink_slot = slot;
    let bounty = bounty_on(r, victim);
    a.yoink_bounty = bounty as u8;
    Ok(bounty)
}

/// Ends a hold without lifting (cancelled, broken, swept, the bell): frees the pad's reservation.
pub fn drop_hold(a: &mut Avatar, v: &mut Home) {
    if a.yoink_seat != 0 {
        let p = &mut v.pads[a.yoink_pad as usize];
        if p.claim == a.seat + 1 {
            p.claim = 0;
        }
    }
    a.yoink_seat = 0;
    a.yoink_bounty = 0;
}

/// Finishes a hold: the brainrot goes on the thief's head and its pad stays reserved (`lifted`) until it is
/// delivered or returned.
pub fn lift(a: &mut Avatar, carry_lvl: u8, v: &mut Home, now: i64) -> Result<u8> {
    require!(a.yoink_seat != 0, CrashoError::NoYoink);
    let (victim, pad) = (a.yoink_seat as usize - 1, a.yoink_pad as usize);
    check_yoink(a, carry_lvl, victim, v, pad, now, false)?;
    let p = &mut v.pads[pad];
    let id = p.creature;
    p.claim = 0;
    p.lifted = a.seat + 1;
    let k = a.carrying as usize;
    a.carry[k] = id;
    a.carry_from[k] = victim as u8 + 1;
    a.carry_pad[k] = pad as u8;
    a.carry_flags[k] = if a.yoink_bounty != 0 { FLAG_BOUNTY } else { 0 };
    a.carrying += 1;
    a.yoink_seat = 0;
    a.yoink_bounty = 0;
    Ok(id)
}

/// Takes carried item `k` off an avatar: (creature, from seat + 1, source pad, flags).
pub fn take_carry(a: &mut Avatar, k: usize) -> (u8, u8, u8, u8) {
    let out = (a.carry[k], a.carry_from[k], a.carry_pad[k], a.carry_flags[k]);
    let n = a.carrying as usize;
    for j in k..n - 1 {
        a.carry[j] = a.carry[j + 1];
        a.carry_from[j] = a.carry_from[j + 1];
        a.carry_pad[j] = a.carry_pad[j + 1];
        a.carry_flags[j] = a.carry_flags[j + 1];
    }
    a.carry[n - 1] = 0;
    a.carry_from[n - 1] = 0;
    a.carry_pad[n - 1] = 0;
    a.carry_flags[n - 1] = 0;
    a.carrying -= 1;
    out
}

/// A yoinked brainrot flies back to its reserved pad (a forced return: a fresh 30 s of protection).
pub fn give_back(owner: &mut Home, pad: u8, thief_seat: u8, now: i64) {
    let p = &mut owner.pads[pad as usize];
    if p.lifted == thief_seat + 1 {
        p.lifted = 0;
        p.claim = 0;
        p.placed_at = now;
    }
}

/// The spot a brainrot goes on at your own Home: `spot` (255 = first free on your current floor). You must stand on
/// that floor (level = floor + 1) inside your base.
pub fn pick_spot(h: &Home, level: u8, spot: u8) -> Result<usize> {
    require!((1..=3).contains(&level), CrashoError::WrongFloor);
    let floor = level as usize - 1;
    let cap = pad_cap(h.upgrades[2]);
    if spot == u8::MAX {
        let lo = floor * PADS_PER_FLOOR;
        require!(lo < cap, CrashoError::NotBuilt);
        return (lo..(lo + PADS_PER_FLOOR).min(cap)).find(|&p| h.pads[p].creature == 0).ok_or(error!(CrashoError::BaseFull));
    }
    let p = spot as usize;
    require!(p < cap, CrashoError::NotBuilt);
    require!(floor_of(p) == floor, CrashoError::WrongFloor);
    require!(h.pads[p].creature == 0, CrashoError::BaseFull);
    Ok(p)
}

/// Puts a brainrot on your pad `p` (a new tenure: fresh protection, hold-to-own starts now) and logs the discovery.
pub fn set_pad(h: &mut Home, p: usize, id: u8, now: i64) {
    h.pads[p] = Pad { creature: id, placed_at: now, held_since: now, ..Default::default() };
    if (1..=64).contains(&id) {
        h.discovered |= 1u64 << (id - 1);
    }
}

/// Confirmed loss: a yoinked brainrot is placed at the thief's Home. The victim's pad is cleared, its gate auto-locks
/// for 20 s, and the thief gets revenge (+2x sell value) and Bounty (+25%) bonuses. Returns the bonus.
#[allow(clippy::too_many_arguments)]
pub fn deliver(
    r: &mut Room,
    thief: &mut Home,
    thief_seat: usize,
    victim: &mut Home,
    victim_seat: usize,
    from_pad: u8,
    id: u8,
    flags: u8,
    spot: usize,
    now: i64,
) -> Result<u64> {
    let vp = victim.pads[from_pad as usize];
    require!(vp.lifted == thief_seat as u8 + 1 && vp.creature == id, CrashoError::NotYours);
    victim.pads[from_pad as usize] = Pad::default();
    victim.robbed_at = now;
    victim.robbed_by = thief_seat as u8 + 1;
    let slot = id.saturating_sub(1) as usize;
    if slot < 64 {
        victim.times_yoinked[slot] = victim.times_yoinked[slot].saturating_add(1);
    }
    r.gate_until[victim_seat] = gate_until(victim);
    set_pad(thief, spot, id, now);
    let mut bonus = 0;
    if thief.robbed_by == victim_seat as u8 + 1 && now - thief.robbed_at <= REVENGE_WINDOW {
        bonus += sell_value(id) * 2;
    }
    if flags & FLAG_BOUNTY != 0 {
        bonus += sell_value(id) / 4;
    }
    thief.cash += bonus;
    thief.earned += bonus;
    r.score[thief_seat] += bonus;
    r.yoinks[thief_seat] += 1;
    r.rugged[victim_seat] += 1;
    Ok(bonus)
}

/// Puts a brainrot back on the street: a free pad of its own tier, else the lowest free one (never the vault).
pub fn relist(r: &mut Room, id: u8, now: i64) -> bool {
    let t = tier(id);
    let free = (0..STREET_SLOTS - 1)
        .find(|&s| SLOT_TIER[s] == t && r.street[s].creature == 0)
        .or_else(|| (0..STREET_SLOTS - 1).rev().find(|&s| r.street[s].creature == 0));
    match free {
        Some(s) => {
            r.street[s] = Listing { creature: id, listed_at: now, ..Default::default() };
            true
        }
        None => false,
    }
}

/// Empties an avatar's hands: yoinked brainrots fly back to their reserved pads, street finds go back on the street.
pub fn drop_all(r: &mut Room, a: &mut Avatar, homes: &mut [&mut Home], now: i64) -> u8 {
    let lost = a.carrying;
    while a.carrying > 0 {
        let last = a.carrying as usize - 1;
        let (id, from, pad, _) = take_carry(a, last);
        if from != 0 {
            give_back(homes[from as usize - 1], pad, a.seat, now);
        } else {
            relist(r, id, now);
        }
    }
    if a.yoink_seat != 0 {
        let v = a.yoink_seat as usize - 1;
        drop_hold(a, homes[v]);
    }
    lost
}

/// One crank tick on a live room. Returns true when the bell rang (the room is finished).
pub fn run_tick(
    r: &mut Room,
    room: Pubkey,
    avatars: &mut [Avatar],
    homes: &mut [&mut Home],
    sol: Option<(u64, i64)>,
    now: i64,
    dev_hour: bool,
) -> bool {
    r.ticks += 1;
    if let Some(new) = sol {
        let (l, r1) = price::roll(r.sol.t(), r.sol_1m.t(), new, 60);
        let (_, r5) = price::roll(r.sol.t(), r.sol_5m.t(), new, 300);
        r.sol = l.into();
        r.sol_1m = r1.into();
        r.sol_5m = r5.into();
        r.coin_price[0] = l.0;
        r.coin_ts[0] = l.1;
        r.coin_ref[0] = r1.0;
        r.coin_ref_ts[0] = r1.1;
    }
    let move_1m = price::move_bps(r.sol.price, r.sol_1m.price);
    let move_5m = price::move_bps(r.sol.price, r.sol_5m.price);

    // income lands on each Home's pile (collect banks it), with each coin's mood and any live Send It
    let dt = now - r.last_income;
    if dt > 0 {
        let rain = now < r.rain_until;
        for i in 0..SEATS {
            let h = &mut *homes[i];
            let mut add = 0u64;
            for p in h.pads[..pad_cap(h.upgrades[2])].iter() {
                if p.creature == 0 || p.lifted != 0 {
                    continue;
                }
                let c = (coin(p.creature) as usize).min(COIN_COUNT - 1);
                let mood = if now - r.coin_ts[c] <= MARKET_CLOSED_AFTER { mood_bps(r.coin_price[c], r.coin_ref[c]) } else { 10_000 };
                add += pad_income(p.creature, dt, mood, p.lev, now < p.lev_until);
            }
            if rain {
                add *= 2;
            }
            h.pile += add;
            h.earned += add;
            r.score[i] += add;
            // the new-player shield runs down only while its owner is in a live match
            h.shield_ms = h.shield_ms.saturating_sub((dt * 1000).min(u32::MAX as i64) as u32);
        }
        r.last_income = now;
    }
    for i in 0..SEATS {
        r.prod[i] = production(homes[i]);
        r.gate_until[i] = gate_until(homes[i]);
    }

    // shut gates admit nobody: visitors inside are put on the apron, keeping what they carry
    for a in avatars.iter_mut() {
        if let Some(s) = base_at((a.x, a.z)) {
            if s != a.seat as usize && now < r.gate_until[s] {
                (a.x, a.z) = eject_point((a.x, a.z), s);
                a.level = 0;
                a.respawns += 1;
            }
        }
    }

    // holds break when the thief leaves the pad's floor, the gate shuts or the pad stops being takeable
    for a in avatars.iter_mut() {
        if a.yoink_seat == 0 {
            continue;
        }
        let v = a.yoink_seat as usize - 1;
        let pad = a.yoink_pad as usize;
        if check_yoink(a, 2, v, homes[v], pad, now, false).is_err() && !hands_full_only(a, v, homes[v], pad, now) {
            emit!(YoinkBroken { room, thief: a.seat, victim: v as u8, pad: pad as u8 });
            drop_hold(a, homes[v]);
        }
    }

    // auto-tag: an owner within 3.5 m of a thief carrying their brainrot takes it straight back
    let pos: Vec<(i32, i32)> = avatars.iter().map(|a| (a.x, a.z)).collect();
    for t in avatars.iter_mut() {
        let mut k = 0;
        while k < t.carrying as usize {
            let from = t.carry_from[k];
            if from != 0 && from != t.seat + 1 && within((t.x, t.z), pos[from as usize - 1], TAG_RADIUS) {
                let (id, _, pad, _) = take_carry(t, k);
                give_back(homes[from as usize - 1], pad, t.seat, now);
                emit!(Tagged { room, owner: from - 1, thief: t.seat, creature: id });
            } else {
                k += 1;
            }
        }
    }

    // Green Candle Rain: SOL up > 1% in ~5 minutes doubles income for 20 s (at most every 5 minutes)
    if move_5m >= 100 && now - r.last_rain >= 300 {
        r.rain_until = now + 20;
        r.last_rain = now;
        emit!(GreenCandleRain { room, until: r.rain_until, sol_move_bps: move_5m });
    }

    // the Crash: siren, surge, sweep; a Mega Crash (SOL down > 1% in ~5 minutes) reaches higher and lists a Whale
    if now >= r.crash_at && r.crash_top == 0 {
        let mega = move_5m <= -100;
        r.mega = mega as u8;
        r.crash_top = wave_top(move_1m, mega);
        r.crashes += 1;
        if mega {
            let rand = spawn_rand(r, VAULT_SLOT);
            r.street[VAULT_SLOT] = Listing { creature: roll_creature(&rand, VAULT_SLOT, true, dev_hour), listed_at: now, ..Default::default() };
        }
        emit!(CrashSiren { room, at: r.crash_at, top: r.crash_top, mega, sol_move_bps: move_1m });
    }
    if r.crash_top != 0 {
        if let Some(front) = wave_front(r.crash_at, now, r.crash_top) {
            for a in avatars.iter_mut() {
                if swept((a.x, a.z), a.level, front) {
                    let lost = drop_all(r, a, homes, now);
                    let seat = a.seat as usize;
                    a.x = BASES[seat].0;
                    a.z = BASES[seat].1;
                    a.level = 0;
                    a.respawns += 1;
                    r.swept[seat] += 1;
                    emit!(Swept { room, seat: a.seat, lost });
                }
            }
        } else if now > r.crash_at + CRASH_WARN + CRASH_RISE + CRASH_HOLD {
            r.crash_at += CRASH_EVERY;
            r.crash_top = 0;
            r.mega = 0;
        }
    }

    // the Rug Vault door opens while anyone stands on its plate
    if avatars.iter().any(|a| a.level == 0 && within((a.x, a.z), (VAULT_PLATE.0, VAULT_PLATE.1), VAULT_PLATE.2)) {
        r.vault_open_until = now + VAULT_OPEN_SECS;
    }

    // listings: every minute, empty and stale pads get a fresh brainrot
    if now >= r.next_listing {
        for s in 0..STREET_SLOTS {
            let l = r.street[s];
            if l.creature == 0 || now - l.listed_at >= LISTING_EVERY {
                let rand = spawn_rand(r, s);
                r.street[s] = Listing { creature: roll_creature(&rand, s, r.mega != 0, dev_hour), listed_at: now, ..Default::default() };
            }
        }
        r.next_listing = now + LISTING_EVERY;
        emit!(Listed { room, creatures: r.street.map(|l| l.creature) });
    }

    if now >= r.ends_at {
        finish(r, room, avatars, homes, now);
        return true;
    }
    false
}

/// A hold that only fails because the thief's hands are full stays (they can't lift until they drop something).
fn hands_full_only(a: &Avatar, v: usize, h: &Home, pad: usize, now: i64) -> bool {
    let mut free = a.clone();
    free.carrying = 0;
    check_yoink(&free, 2, v, h, pad, now, false).is_ok()
}

/// Spawn randomness: the VRF seed, a counter and the live SOL price (so nobody can precompute the next listing).
pub fn spawn_rand(r: &mut Room, slot: usize) -> [u8; 32] {
    r.nonce += 1;
    solana_sha256_hasher::hashv(&[&r.seed, &r.nonce.to_le_bytes(), &[slot as u8], &r.sol.price.to_le_bytes(), &r.sol.ts.to_le_bytes()])
        .to_bytes()
}

/// The bell: carried and held brainrots go back to their pads, the top match score wins.
pub fn finish(r: &mut Room, room: Pubkey, avatars: &mut [Avatar], homes: &mut [&mut Home], now: i64) {
    for a in avatars.iter_mut() {
        drop_all(r, a, homes, now);
    }
    let worth = r.score;
    r.winner = (0..SEATS).max_by_key(|&i| (worth[i], core::cmp::Reverse(i))).unwrap_or(0) as u8;
    r.status = room_status::ENDED;
    emit!(GameOver { room, winner: r.winner, worth });
}

/// Whether a Home may be sent home from `room` (status, bell time) at `now`: after the bell, or the recovery path
/// RECOVER_AFTER seconds past it for a room whose crank died.
pub fn can_release(status: u8, ends_at: i64, now: i64) -> bool {
    status >= room_status::ENDED || now >= ends_at + RECOVER_AFTER
}

#[cfg(test)]
mod tests {
    use super::*;

    fn room() -> Room {
        let mut r: Room = bytemuck::Zeroable::zeroed();
        r.status = room_status::LIVE;
        r.started = 1_000;
        r.ends_at = 10_000;
        r.crash_at = 9_999;
        r.next_listing = 99_999;
        r.last_income = 1_000;
        r
    }

    fn home(seat: u8) -> Home {
        let mut h: Home = bytemuck::Zeroable::zeroed();
        h.seat = seat;
        h
    }

    fn avatar(seat: u8, at: (i32, i32), level: u8) -> Avatar {
        Avatar {
            room: Pubkey::default(),
            seat,
            authority: Pubkey::default(),
            bot: false,
            x: at.0,
            z: at.1,
            level,
            last_slot: 0,
            respawns: 0,
            carry: [0; 3],
            carry_from: [0; 3],
            carry_pad: [0; 3],
            carry_flags: [0; 3],
            carrying: 0,
            yoink_seat: 0,
            yoink_pad: 0,
            yoink_slot: 0,
            yoink_bounty: 0,
            steps: 0,
            bump: 0,
            stride: 0,
        }
    }

    fn eight() -> Vec<Home> {
        (0..8).map(home).collect()
    }

    fn refs(h: &mut [Home]) -> Vec<&mut Home> {
        h.iter_mut().collect()
    }

    #[test]
    fn yoink_lift_and_return_never_destroys() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 5, 0);
        let mut thief = avatar(0, BASES[1], 1);
        start_hold(&r, &mut thief, 0, 1, &mut hs[1], 0, 2_000, 10).unwrap();
        assert_eq!(hs[1].pads[0].claim, 1, "reserved for seat 0");
        let id = lift(&mut thief, 0, &mut hs[1], 2_002).unwrap();
        assert_eq!(id, 5);
        assert_eq!(hs[1].pads[0].lifted, 1, "source pad stays reserved");
        assert_eq!(hs[1].pads[0].creature, 5);
        // a lifted pad earns nothing and can't take a new brainrot
        assert_eq!(production(&hs[1]), 0);
        assert!(pick_spot(&hs[1], 1, 0).is_err());
        // swept: it flies back
        let mut h = refs(&mut hs);
        drop_all(&mut r, &mut thief, &mut h, 2_010);
        assert_eq!(hs[1].pads[0].lifted, 0);
        assert_eq!(hs[1].pads[0].creature, 5);
        assert_eq!(hs[1].pads[0].placed_at, 2_010, "a forced return grants fresh protection");
    }

    #[test]
    fn delivery_moves_it_and_locks_the_victim() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 4, 30, 0);
        hs[1].upgrades[2] = 1;
        let mut thief = avatar(0, BASES[1], 2);
        start_hold(&r, &mut thief, 0, 1, &mut hs[1], 4, 2_000, 10).unwrap();
        lift(&mut thief, 0, &mut hs[1], 2_003).unwrap();
        let (id, from, pad, flags) = take_carry(&mut thief, 0);
        let (a, b) = hs.split_at_mut(1);
        deliver(&mut r, &mut a[0], 0, &mut b[0], 1, pad, id, flags, 0, 2_050).unwrap();
        assert_eq!(from, 2);
        assert_eq!(hs[1].pads[4].creature, 0);
        assert_eq!(hs[0].pads[0].creature, 30);
        assert_eq!(gate_until(&hs[1]), 2_050 + ROBBED_LOCK, "the robbed lock starts at delivery");
        assert_eq!(hs[1].times_yoinked[29], 1);
        assert_eq!(r.yoinks[0], 1);
        assert_eq!(r.rugged[1], 1);
    }

    #[test]
    fn attacks_are_refused() {
        let r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 5, 0);
        set_pad(&mut hs[1], 4, 6, 0);
        hs[1].upgrades[2] = 1;
        // from the street, not inside the base
        let mut far = avatar(0, (0, 0), 0);
        assert!(start_hold(&r, &mut far, 0, 1, &mut hs[1], 0, 2_000, 1).is_err());
        // inside, but on the wrong floor for an upstairs pad
        let mut ground = avatar(0, BASES[1], 1);
        assert!(start_hold(&r, &mut ground, 0, 1, &mut hs[1], 4, 2_000, 1).is_err());
        // self-robbery
        let mut me = avatar(1, BASES[1], 1);
        assert!(start_hold(&r, &mut me, 0, 1, &mut hs[1], 0, 2_000, 1).is_err());
        // a shielded new player
        hs[1].shield_ms = 5_000;
        let mut t = avatar(0, BASES[1], 1);
        assert!(start_hold(&r, &mut t, 0, 1, &mut hs[1], 0, 2_000, 1).is_err());
        hs[1].shield_ms = 0;
        // a locked gate
        hs[1].lock_until = 3_000;
        assert!(start_hold(&r, &mut t, 0, 1, &mut hs[1], 0, 2_000, 1).is_err());
        hs[1].lock_until = 0;
        // fresh placement protection
        set_pad(&mut hs[1], 1, 7, 1_990);
        assert!(start_hold(&r, &mut t, 0, 1, &mut hs[1], 1, 2_000, 1).is_err());
        // Owned (hold-to-own done) is steal-proof
        hs[1].pads[0].owned = 1;
        assert!(start_hold(&r, &mut t, 0, 1, &mut hs[1], 0, 2_000, 1).is_err());
        hs[1].pads[0].owned = 0;
        // someone else's reservation
        hs[1].pads[0].claim = 3;
        assert!(start_hold(&r, &mut t, 0, 1, &mut hs[1], 0, 2_000, 1).is_err());
        hs[1].pads[0].claim = 0;
        // works when everything is right; a second hold at once is refused
        start_hold(&r, &mut t, 0, 1, &mut hs[1], 0, 2_000, 1).unwrap();
        assert!(start_hold(&r, &mut t, 0, 1, &mut hs[1], 4, 2_000, 1).is_err());
        // a delivery to the wrong seat or of another brainrot is refused
        let mut r2 = room();
        let (a, b) = hs.split_at_mut(1);
        assert!(deliver(&mut r2, &mut a[0], 0, &mut b[0], 1, 0, 5, 0, 0, 2_100).is_err(), "never lifted");
    }

    #[test]
    fn the_crank_breaks_holds_tags_and_ejects() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 5, 0);
        set_pad(&mut hs[2], 0, 9, 0);
        let mut av: Vec<Avatar> = (0..8).map(|i| avatar(i, (BASES[i as usize].0, BASES[i as usize].1 - 200), 0)).collect();
        // seat 0 holds on seat 1's pad, then walks out: the crank breaks the hold and frees the pad
        av[0] = avatar(0, BASES[1], 1);
        start_hold(&r, &mut av[0], 0, 1, &mut hs[1], 0, 2_000, 1).unwrap();
        av[0].x += 200;
        av[0].level = 0;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), None, 2_001, false);
        assert_eq!(av[0].yoink_seat, 0);
        assert_eq!(hs[1].pads[0].claim, 0);
        // seat 3 lifts seat 2's brainrot; seat 2 catches up: auto-tag puts it back on its pad
        av[3] = avatar(3, BASES[2], 1);
        start_hold(&r, &mut av[3], 0, 2, &mut hs[2], 0, 2_010, 1).unwrap();
        lift(&mut av[3], 0, &mut hs[2], 2_012).unwrap();
        av[3].level = 0;
        av[3].x = BASES[2].0;
        av[3].z = BASES[2].1 - 150;
        av[2].x = av[3].x + 10;
        av[2].z = av[3].z;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), None, 2_013, false);
        assert_eq!(av[3].carrying, 0);
        assert_eq!(hs[2].pads[0].lifted, 0);
        assert_eq!(hs[2].pads[0].creature, 9);
        // seat 4 inside seat 5's base when seat 5 locks: put outside on the apron
        av[4] = avatar(4, BASES[5], 1);
        hs[5].lock_until = 3_000;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), None, 2_014, false);
        assert!(!at_base((av[4].x, av[4].z), 5));
        assert_eq!(av[4].level, 0);
    }

    #[test]
    fn income_goes_to_the_pile_and_the_shield_runs_down() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[0], 0, 1, 0);
        hs[0].shield_ms = PLAYER_SHIELD_MS;
        let mut av: Vec<Avatar> = (0..8).map(|i| avatar(i, (0, 900), 0)).collect();
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), None, 1_010, false);
        assert_eq!(hs[0].pile, rate(1) * 10);
        assert_eq!(hs[0].cash, 0, "the pile is banked only by collect");
        assert_eq!(r.score[0], rate(1) * 10);
        assert_eq!(hs[0].shield_ms, PLAYER_SHIELD_MS - 10_000);
        assert_eq!(r.prod[0], rate(1));
    }

    #[test]
    fn spots_and_floors() {
        let mut h = home(0);
        assert_eq!(pick_spot(&h, 1, u8::MAX).unwrap(), 0);
        assert!(pick_spot(&h, 2, u8::MAX).is_err(), "floor 2 not built");
        assert!(pick_spot(&h, 1, 4).is_err(), "spot 4 is on floor 2");
        h.upgrades[2] = 2;
        assert_eq!(pick_spot(&h, 3, u8::MAX).unwrap(), 8);
        assert!(pick_spot(&h, 2, 9).is_err(), "spot 9 is on the top floor");
        assert!(pick_spot(&h, 0, u8::MAX).is_err(), "not standing on a floor");
        for p in 8..12 {
            set_pad(&mut h, p, 1, 0);
        }
        assert!(pick_spot(&h, 3, u8::MAX).is_err(), "top floor full");
    }

    #[test]
    fn release_guard() {
        assert!(can_release(room_status::ENDED, 5_000, 100));
        assert!(!can_release(room_status::LIVE, 5_000, 5_100));
        assert!(can_release(room_status::LIVE, 5_000, 5_000 + RECOVER_AFTER));
    }

    #[test]
    fn levels() {
        assert!(level_ok(BASES[0], 0, 1));
        assert!(!level_ok(BASES[0], 0, 2), "one level per step");
        assert!(!level_ok((0, 0), 0, 1), "floors only inside a base");
        assert!(level_ok((HIGH_GROUND[0].0, HIGH_GROUND[0].1), 0, 4));
        assert!(!level_ok((0, 300), 0, 4), "no candle there");
        assert!(!level_ok(BASES[0], 1, 4) && !level_ok((HIGH_GROUND[0].0, HIGH_GROUND[0].1), 4, 1), "candle only from the street");
        assert!(swept((HIGH_GROUND[3].0, HIGH_GROUND[3].1), 0, 500));
        assert!(!swept((HIGH_GROUND[3].0, HIGH_GROUND[3].1), 4, 500));
    }
}
