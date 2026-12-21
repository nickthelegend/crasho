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
use crate::economy;
use crate::market;
use crate::state::*;
use crate::{
    BloodInTheStreets, CrashClear, CrashSiren, GameOver, GreenCandleRain, InsiderFound, Listed, Liquidated, Owned, RainCoin,
    SendItDone, Swept, Tagged, VaultOpened, VaultRevealed, YoinkBroken,
};

/// carry_flags bit: the Bounty was on the victim when the hold started.
pub const FLAG_BOUNTY: u8 = 1;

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

/// The Award: once a match The Tolyscar falls from the sky. Any runner can carry it, and any rival can steal it.
pub const AWARD: u8 = 64;

pub fn can_carry_tier(h: &Home, id: u8) -> bool {
    id == AWARD || tier(id) as u16 <= 1 + h.cycle.min(7) + h.upgrades[0] as u16 + h.upgrades[1] as u16
}

/// Whether thief `a` (carry level `carry_lvl`) may hold, or keep holding, a yoink on `victim`'s pad `pad` at `now`.
pub fn check_yoink(a: &Avatar, carry_lvl: u8, victim: usize, v: &Home, pad: usize, now: i64, starting: bool) -> Result<()> {
    require!(victim < SEATS && pad < MAX_PADS, CrashoError::Empty);
    require!(victim != a.seat as usize, CrashoError::SelfRob);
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
    // A shield can only count down during a room. Check at reservation time.
    // Solo never overwrites the persistent PvP protection clock.
    require!(v.shield_ms == 0 || (r.mode == 1 && now >= r.started + SOLO_SHIELD), CrashoError::Shielded);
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
    // A second stolen bag shares the current dash, never grants another one.
    let shared = juke_state(a);
    a.carry_flags[k] = shared | (a.yoink_bounty & FLAG_BOUNTY);
    a.carrying += 1;
    a.yoink_seat = 0;
    a.yoink_bounty = 0;
    Ok(id)
}

// carry_flags bit 0 is the immutable Bounty. Bits 1..7 are shared across
// overlapping thefts: 0 unused, 1 spent, 2..121 remaining centiseconds + 1.
fn juke_state(a: &Avatar) -> u8 {
    (0..a.carrying as usize).find(|&k| a.carry_from[k] != 0)
        .map_or(0, |k| a.carry_flags[k] & !FLAG_BOUNTY)
}

/// Additional running time earned in this step. The activation flag is idempotent
/// so a lost packet can be retried. Idle time before activation earns no boost.
pub fn juke_ms(a: &mut Avatar, activate: bool, dt: i64) -> i64 {
    let state = juke_state(a) >> 1;
    let remaining = if state == 0 && activate { 120 } else { state.saturating_sub(1) };
    if remaining == 0 { return 0; }
    let used = dt.clamp(0, if state == 0 { 130 } else { 1200 }).min(remaining as i64 * 10);
    let next = (remaining - ((used + 9) / 10) as u8 + 1) << 1;
    let mut loot = false;
    for k in 0..a.carrying as usize {
        if a.carry_from[k] != 0 {
            loot = true;
            a.carry_flags[k] = next | (a.carry_flags[k] & FLAG_BOUNTY);
        }
    }
    if loot { used } else { 0 }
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
        if let Some(p) = (lo..(lo + PADS_PER_FLOOR).min(cap)).find(|&p| h.pads[p].creature == 0) {
            return Ok(p);
        }
        // GD: a full base overflows to the Bench
        require!((0..cap).all(|p| h.pads[p].creature != 0), CrashoError::BaseFull);
        return h.bench.iter().position(|&b| b == 0).map(|b| MAX_PADS + b).ok_or(error!(CrashoError::BaseFull));
    }
    let p = spot as usize;
    require!(p < cap, CrashoError::NotBuilt);
    require!(floor_of(p) == floor, CrashoError::WrongFloor);
    require!(h.pads[p].creature == 0, CrashoError::BaseFull);
    Ok(p)
}

/// Puts a brainrot on your pad `p` (a new tenure: fresh protection, hold-to-own starts now) and logs the discovery.
/// `p` >= MAX_PADS puts it on the Bench (slot p - MAX_PADS) instead. Returns the Collection score it earned.
pub fn set_pad(h: &mut Home, p: usize, id: u8, now: i64) -> u32 {
    if p >= MAX_PADS {
        economy::overflow(h, p - MAX_PADS, id, now);
    } else {
        h.replace(p, Pad { creature: id, placed_at: now, held_since: now, ..Default::default() });
    }
    economy::discover(h, id)
}

// Bot loot beyond the daily Home allowance is settled in Room only.
// Pay one minute of base production immediately, without creating an item.
pub fn room_only(h: &Home, bots: u8, from: u8, now: i64) -> bool {
    from > 0 && bots & (1 << (from - 1)) != 0 && h.bot == 0 && h.bot_count(now) >= crate::ownership::BOT_LIMIT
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
    prior: &mut Loss,
    loss: &mut Loss,
) -> Result<u64> {
    let leader = (0..SEATS).max_by_key(|&i| (r.points[i], r.deliveries[i], core::cmp::Reverse(i)));
    let vp = victim.pads[from_pad as usize];
    require!(vp.lifted == thief_seat as u8 + 1 && vp.creature == id, CrashoError::NotYours);
    if vp.lev != 0 {
        // completed theft ends the contract (it never passes to the thief)
        victim.send_ready = now + SEND_IT_COOLDOWN;
    }
    let insured = vp.insured_until > now;
    let reverse = prior.at > 0 && now - prior.at <= economy::INSURE_SECS;
    let revenge =
        reverse && !prior.revenge_used && !prior.insured && !insured && now - prior.at <= REVENGE_WINDOW && prior.tier >= tier(id);
    // A 32r payout less two 8r premiums still mints 16r on the first round trip.
    // Keep the claim non-spendable until the bell. A counterraid voids it.
    if reverse {
        prior.pending = 0;
        prior.revenge_used = true;
    }
    if insured && !reverse && !thief.reverse(victim.owner, now) {
        loss.pending += sell_value(id).min(economy::premium(id) * 4);
    }
    let temporary = room_only(thief, r.bots, victim_seat as u8 + 1, now);
    if thief.bot == 0 && !temporary {
        if victim.bot != 0 {
            thief.bank_bot(now)?;
        } else {
            victim.record_loss(thief.owner, now);
        }
    }
    loss.insured = insured;
    loss.at = now;
    loss.tier = tier(id);
    // Never chain revenge tickets from a counterraid.
    loss.revenge_used = reverse;
    victim.replace(from_pad as usize, Pad::default());
    victim.robbed_at = now;
    victim.robbed_by = thief_seat as u8 + 1;
    let slot = id.saturating_sub(1) as usize;
    if slot < 64 {
        victim.times_yoinked[slot] = victim.times_yoinked[slot].saturating_add(1);
    }
    r.gate_until[victim_seat] = gate_until(victim);
    if temporary {
        r.score[thief_seat] += 60 * rate(id);
    } else {
        if victim.bot == 0 { r.runaways[thief_seat]._pad[1] |= 1 << victim_seat; }
        r.runaways[thief_seat]._pad[0] |= 8; // permanent bank, excluding room-only bot loot
        let discovery = set_pad(thief, spot, id, now);
        award(r, thief_seat, discovery, Source::Discovery);
    }
    if !reverse || revenge {
        let value = (rate(id) / 10).min(300) as u32;
        award(r, thief_seat, tier_pts(&YOINK_PTS, id) + value, Source::Heist);
        if leader == Some(victim_seat) {
            award(r, thief_seat, 100, Source::Leader);
        }
    }
    let mut bonus = 0;
    if revenge {
        bonus += sell_value(id) * 2;
        award(r, thief_seat, REVENGE_PTS, Source::Revenge);
        // the revenge ticket is consumed
        thief.robbed_by = 0;
    }
    if flags & FLAG_BOUNTY != 0 && !insured && (!reverse || revenge) {
        bonus += sell_value(id) / 4;
        award(r, thief_seat, BOUNTY_PTS, Source::Bounty);
    }
    award(r, thief_seat, 25, Source::Bank);
    if !temporary {
        thief.cash += bonus;
        thief.earned += bonus;
    }
    r.score[thief_seat] += bonus;
    r.yoinks[thief_seat] += 1;
    r.rugged[victim_seat] += 1;
    Ok(bonus)
}

/// Relist in the original block. Scan the street only once even if a whole
/// squad gets swept. A reroll during the trip may have filled the last slot:
/// rotate the oldest listing in that block rather than silently eating the bag.
pub fn relist(r: &mut Room, id: u8, now: i64) -> bool {
    let b = tier_block(tier(id)) as usize;
    let (lo, hi) = (BLOCK_START[b], BLOCK_START[b + 1]);
    let mut free = None;
    let mut oldest = None;
    let mut earliest = i64::MAX;
    let mut taken = 0u32; // no block has more than 24 sockets
    for (k, listing) in r.street.iter().enumerate() {
        let sock = listing.socket as usize;
        if listing.creature == 0 {
            if free.is_none() { free = Some(k); }
        } else if (lo..hi).contains(&sock) {
            taken |= 1 << (sock - lo);
            if listing._pad[0] == 0 && listing.listed_at < earliest {
                earliest = listing.listed_at;
                oldest = Some(k);
            }
        }
    }
    let open = lo + taken.trailing_ones() as usize;
    let (k, socket) = match (free, oldest) {
        (Some(k), _) if open < hi => (k, open as u8),
        (_, Some(k)) => (k, r.street[k].socket),
        _ => return false,
    };
    replace_listing(r, k, Listing { listed_at: now, creature: id, socket, _pad: [0; 6] });
    true
}

/// Empties an avatar's hands: yoinked brainrots fly back to their reserved pads, street finds go back on the street.
/// A human caught in a Crash loses street riders instead (`erase_street`).
pub fn drop_all(r: &mut Room, a: &mut Avatar, homes: &mut [&mut Home], now: i64, erase_street: bool) -> u8 {
    let lost = a.carrying;
    while a.carrying > 0 {
        let last = a.carrying as usize - 1;
        let (id, from, pad, _) = take_carry(a, last);
        if from != 0 {
            give_back(homes[from as usize - 1], pad, a.seat, now);
        } else if !erase_street {
            relist(r, id, now);
        }
    }
    if a.yoink_seat != 0 {
        let v = a.yoink_seat as usize - 1;
        drop_hold(a, homes[v]);
    }
    lost
}

/// GD §11 session points.
pub const YOINK_PTS: [u32; 5] = [220, 255, 300, 350, 400];
pub const STREET_PTS: [u32; 5] = [20, 45, 80, 115, 150];
pub const PICKUP_PTS: u32 = 5;
pub const TAG_PTS: u32 = 80;
pub const LOCK_PTS: u32 = 20;
pub const SALE_PTS: u32 = 10;
pub const BOUNTY_PTS: u32 = 40;
pub const REVENGE_PTS: u32 = 60;
pub const SEND_IT_PTS: u32 = 40;
pub const RUNAWAY_PTS: u32 = 25;
pub const RAIN_PTS: u32 = 1;
pub const VAULT_PTS: u32 = 20;
pub const SURVIVE_PTS: u32 = 35;
pub const RIDER_PTS: u32 = 15;
pub const MEGA_SURVIVE_PTS: u32 = 50;
pub const WEN_PER_COLLECT_PT: u64 = 5_000;
/// After any Send It ends, its owner waits this long before the next one.
pub const SEND_IT_COOLDOWN: i64 = 120;

// Five most recent credits per seat, newest first. Each uses the remaining
// five reserved Listing bytes, independent of the street's contents. This
// makes the breakdown available on rollups that omit transaction logs.
#[repr(u8)]
pub enum Source {
    Grab = 1, Place, Heist, Bank, Tag, Lock, Collect, Sale, Swap, Discovery,
    Welcome, Insure, Cold, Cycle, Rescue, Upgrade, Send, Ride, Income, Rain, Vault, Revenge, Bounty, Leader,
}

pub fn replace_listing(r: &mut Room, k: usize, mut listing: Listing) {
    listing._pad[1..].copy_from_slice(&r.street[k]._pad[1..]);
    r.street[k] = listing;
}

pub fn award(r: &mut Room, seat: usize, pts: u32, source: Source) {
    if seat < SEATS && pts > 0 {
        r.runaways[seat]._pad[0] |= match source {
            Source::Ride => 1,
            Source::Tag => 2,
            _ => 0,
        };
        r.points[seat] = r.points[seat].saturating_add(pts);
        let k = 5 * seat;
        for j in (1..5).rev() {
            let prev = r.street[k+j-1]._pad;
            r.street[k+j]._pad[1..].copy_from_slice(&prev[1..]);
        }
        r.street[k]._pad[1] = source as u8;
        r.street[k]._pad[2..].copy_from_slice(&pts.to_le_bytes());
    }
}

pub fn collect_pile(r: &mut Room, h: &mut Home, seat: usize) {
    let total = h.collect_rem + h.pile;
    h.cash += h.pile;
    h.pile = 0;
    h.collect_rem = total % WEN_PER_COLLECT_PT;
    award(r, seat, (total / WEN_PER_COLLECT_PT).min(u32::MAX as u64) as u32, Source::Collect);
}

pub fn tier_pts(table: &[u32; 5], id: u8) -> u32 {
    table[(tier(id) as usize).min(4)]
}

/// LIQUIDATED: the pad is cleared and the brainrot leaps its gate and runs (a runaway anyone can grab).
pub fn liquidate_pad(r: &mut Room, h: &mut Home, seat: usize, pad: usize, now: i64, room: Pubkey, price: u64) {
    let p = h.pads[pad];
    h.replace(pad, Pad::default());
    h.send_ready = now + SEND_IT_COOLDOWN;
    r.liquidated[seat] += 1;
    r.runaway_ids += 1;
    let land = eject_point(BASES[seat], seat);
    let slot = (0..r.runaways.len()).find(|&i| r.runaways[i].creature == 0).unwrap_or_else(|| {
        // all 8 running: the oldest one gives up
        (0..r.runaways.len()).min_by_key(|&i| r.runaways[i].start).unwrap_or(0)
    });
    r.replace_runaway(slot, Runaway { start: now, x: land.0, z: land.1, id: r.runaway_ids, creature: p.creature, from: seat as u8 + 1, _pad: [0; 2] });
    emit!(Liquidated { room, seat: seat as u8, creature: p.creature, lev: p.lev, entry: p.lev_entry, price, runaway: r.runaway_ids });
}

/// Where rain coin `i` of a shower that started at `start` lands.
pub fn rain_pos(room: &Pubkey, start: i64, i: usize) -> (i32, i32) {
    let burst = i / 5;
    let block = (i % 5) as u8;
    let h = solana_sha256_hasher::hashv(&[room.as_ref(), &start.to_le_bytes(), &[i as u8]]).to_bytes();
    let b = block as usize;
    let s = BLOCK_START[b] + h[0] as usize % (BLOCK_START[b + 1] - BLOCK_START[b]);
    let lane = m_to_dm(15);
    (if burst % 2 == 0 { lane } else { -lane }, socket_pos(s).1)
}

// ---------------------------------------------------------------- the street (secret draws)

/// Draws from a room's private seed stream: sha256(seed, nonce) blocks, 8 bytes at a time.
pub struct SecretRng<'a> {
    s: &'a mut RoomSecret,
    buf: [u8; 32],
    used: usize,
}

impl<'a> SecretRng<'a> {
    pub fn new(s: &'a mut RoomSecret) -> Self {
        SecretRng { s, buf: [0; 32], used: 32 }
    }

    pub fn next(&mut self) -> u64 {
        if self.used + 8 > 32 {
            self.s.nonce += 1;
            self.buf = solana_sha256_hasher::hashv(&[&self.s.seed, &self.s.nonce.to_le_bytes()]).to_bytes();
            self.used = 0;
        }
        let v = u64::from_le_bytes(self.buf[self.used..self.used + 8].try_into().unwrap());
        self.used += 8;
        v
    }

    /// Uniform in 0..n (n > 0).
    pub fn below(&mut self, n: u64) -> u64 {
        self.next() % n.max(1)
    }

    /// The next row of a mode's five-row bag (rows shuffled without replacement).
    pub fn row(&mut self, mode: usize) -> [u8; BLOCKS] {
        if self.s.bag_pos[mode] == 0 {
            let mut order = [0u8, 1, 2, 3, 4];
            for i in (1..5).rev() {
                let j = self.below(i as u64 + 1) as usize;
                order.swap(i, j);
            }
            self.s.bag[mode] = order;
        }
        let pos = self.s.bag_pos[mode] as usize;
        self.s.bag_pos[mode] = ((pos + 1) % 5) as u8;
        BAG_ROWS[mode][self.s.bag[mode][pos] as usize]
    }

    /// Draw independently with replacement, in roster order.
    pub fn species(&mut self, t: u8) -> u8 {
        let n = tier_size(t);
        if n == 0 {
            return 1;
        }
        tier_members(t).nth(self.below(n as u64) as usize).unwrap_or(1)
    }
}

fn listing_mode(r: &Room, dev_hour: bool) -> usize {
    if dev_hour {
        MODE_DEV
    } else if r.dump_bonus != 0 {
        MODE_DUMP
    } else {
        MODE_NORMAL
    }
}

/// The minute's refresh (GD §3 Stock): every unclaimed listing and the hidden vault/Insider are replaced by the next
/// bag row; sockets shuffled within each block; one of the first two Green pairs always active; the Rug Vault's draw
/// stays hidden until its door opens; maybe an Insider hides; in the Dev hour maybe a Genesis takes the vault.
pub fn refresh_listings(r: &mut Room, s: &mut RoomSecret, room: Pubkey, now: i64, dev_hour: bool) -> Option<[u8;3]> {
    let mode = listing_mode(r, dev_hour);
    // Dev odds already include the Rare boost: a pending dump bonus is consumed without stacking
    r.dump_bonus = 0;
    r.dev_hour = dev_hour as u8;
    let mega = r.crash_mega != 0 || r.mega_pending != 0;
    let mut g = SecretRng::new(s);
    let row = g.row(mode);
    let mut street = [Listing::default(); STREET_SLOTS];
    let mut k = 0;
    for b in 0..BLOCKS - 1 {
        let (lo, hi) = (BLOCK_START[b], BLOCK_START[b + 1]);
        let mut idx = [0u8; 24];
        let n = hi - lo;
        for i in 0..n {
            idx[i] = (lo + i) as u8;
        }
        let c = (row[b] as usize).min(n);
        for i in 0..c {
            let j = i + g.below((n - i) as u64) as usize;
            idx.swap(i, j);
        }
        if b == 0 && c > 0 && !idx[..c].iter().any(|&x| x < 4) {
            // keep at least one of the first two Green pairs active
            idx[c - 1] = g.below(2) as u8;
        }
        for &sock in idx[..c].iter() {
            let id = g.species(block_tier(b as u8));
            street[k] = Listing { listed_at: now, creature: id, socket: sock, _pad: [0; 6] };
            k += 1;
        }
    }
    let mut vault = if row[BLOCKS - 1] > 0 { g.species(TIER_MYTHIC) } else { 0 };
    if dev_hour && g.below(1_000) < GENESIS_PER_MILLE {
        vault = g.species(TIER_GENESIS);
    }
    let vault_socket = (BLOCK_START[BLOCKS - 1] as u64 + g.below(2)) as u8;
    let insider = if g.below(1_000) < INSIDER_PER_MILLE * if mega { 2 } else { 1 } {
        let id = g.species(TIER_INSIDER);
        let d = 50 + g.below(2_300) as i32;
        let w = (STREET_HALF_W - 10) as u64;
        let x = g.below(2 * w + 1) as i32 - w as i32;
        Some((id, x, d_to_z(d)))
    } else {
        None
    };
    s.vault = vault;
    s.vault_socket = vault_socket;
    match insider {
        Some((id, x, z)) => {
            s.insider = id;
            s.insider_x = x;
            s.insider_z = z;
        }
        None => s.insider = 0,
    }
    // A delayed crank can bring the minute refresh into the countdown.
    // Keep the contest on its original socket through 20 s after landing.
    let mut displaced=None;
    if let Some(drop) = r.street.iter().find(|l| l._pad[0] == 1 && now < l.listed_at + 20) {
        let slot = prize_slot(&street, drop.socket);
        displaced=Some([slot as u8,street[slot].creature,street[slot].socket]);
        street[slot] = *drop;
    }
    for (new, old) in street.iter_mut().zip(r.street.iter()) {
        new._pad[1..].copy_from_slice(&old._pad[1..]);
    }
    r.street = street;
    r.insider = Listing::default();
    r.vault_stocked = (vault != 0) as u8;
    emit!(Listed {
        room,
        creatures: r.street.map(|l| l.creature),
        sockets: r.street.map(|l| l.socket),
        vault_stocked: vault != 0,
        dev_hour,
    });
    displaced
}

/// A Mega Crash puts a Whale behind the Rug Vault door (hidden until it opens).
pub fn stock_whale(r: &mut Room, s: &mut RoomSecret) {
    let mut g = SecretRng::new(s);
    let id = g.species(TIER_WHALE);
    let sock = (BLOCK_START[BLOCKS - 1] as u64 + g.below(2)) as u8;
    s.vault = id;
    s.vault_socket = sock;
    r.vault_stocked = 1;
}

/// Every tick: an open door shows the vault's listing; a runner on foot near the hidden Insider finds it.
pub fn reveal(r: &mut Room, s: &mut RoomSecret, avatars: &[Avatar], room: Pubkey, now: i64) {
    if s.vault != 0 && now < r.vault_open_until {
        if let Some(k) = r.street.iter().position(|l| l.creature == 0) {
            replace_listing(r, k, Listing { listed_at: now, creature: s.vault, socket: s.vault_socket, _pad: [0; 6] });
            s.vault = 0;
            r.vault_stocked = 0;
            emit!(VaultRevealed { room, creature: r.street[k].creature, slot: k as u8 });
        }
    }
    if s.insider != 0 {
        let at = (s.insider_x, s.insider_z);
        if let Some(a) = avatars.iter().find(|a| a.level == 0 && within((a.x, a.z), at, INSIDER_REVEAL)) {
            r.insider = Listing { listed_at: now, creature: s.insider, socket: u8::MAX, _pad: [0; 6] };
            r.insider_x = at.0;
            r.insider_z = at.1;
            s.insider = 0;
            emit!(InsiderFound { room, seat: a.seat, creature: r.insider.creature, x: at.0, z: at.1 });
        }
    }
}

// Listing byte 10 is reserved in the deployed IDL. A marked listing uses
// listed_at as its landing time. It is visible, but ungrabbable until then.
pub fn grabbable(r: &Room, slot: usize, now: i64) -> Option<(u8, (i32, i32))> {
    if let Some(l) = r.street.get(slot) {
        if l._pad[0] == 1 && now < l.listed_at { return None; }
    }
    listing_at(r, slot)
}

fn prize_slot(street: &[Listing], socket: u8) -> usize {
    street.iter().position(|l| l.creature != 0 && l.socket == socket)
        .or_else(|| street.iter().position(|l| l.creature == 0))
        .unwrap_or(0)
}

fn street_drop(r: &mut Room, homes: &[&mut Home], s: &mut RoomSecret, now: i64) -> [u8;5] {
    // A five-minute room gets a contest before its bell. Cross the deadline
    // once even with missed cranks. Use the lowest human Cycle for a shared prize.
    let cycle = homes.iter().take(r.humans as usize).map(|h| h.cycle).min().unwrap_or(0);
    // A separate draw leaves the audited listing stream and replay nonce untouched.
    let dice = solana_sha256_hasher::hashv(&[b"street drop", &s.seed, &now.to_le_bytes()]).to_bytes();
    let weakest = homes.iter().take(r.humans as usize).flat_map(|h| h.pads.iter())
        .filter(|p| p.creature != 0 && p.lifted == 0).map(|p| tier(p.creature)).min().unwrap_or(0);
    let socket = 6 + dice[8] % 2;
    let slot = prize_slot(&r.street, socket);
    replace_listing(r, slot, Listing { listed_at: now + 10, creature: AWARD, socket, _pad: [1,0,0,0,0,0] });
    [weakest,cycle.min(4) as u8,tier(AWARD),socket,AWARD]
}

// A market-triggered Mega can move the siren during the countdown.
fn space_drop(r: &mut Room, now: i64) {
    let launch = r.crash_at + CRASH_WARN;
    for l in &mut r.street {
        if l._pad[0] != 1 || l.listed_at < now { continue; }
        // Slow Solo waves can take 32 s to clear. Leave time for the
        // runners to reach the beam, and 20 s before the next launch.
        let interval = crash_interval(r.mode, r.crash_mega != 0, r.crash_v);
        let clear = if r.crash_end > 0 { r.crash_end - launch } else { 0 };
        let gap = (clear + 6).max(25).min(interval - 20);
        if l.listed_at > launch - 20 && l.listed_at < launch + gap {
            l.listed_at = launch + gap;
        }
    }
}

pub const AIR_BAG: u8 = 255; // carry_pad is otherwise unused for street grabs.
// Up to twelve contests in the longest supported hour. The carry marker
// preserves identity through inventory reordering and interception.
pub fn drop_action(r:&mut Room,room:Pubkey,id:u8,creature:u8,action:u8,seat:u8,from:u8,slot:u8,at:i64){
    r.seed[21]+=1;
    emit!(crate::DropAction{room,id,listing:r.seed[8+id as usize],creature,action,seat,from,slot,at});
}
fn intercept_drop(room:Pubkey,now:i64,r: &mut Room, avatars: &mut [Avatar], homes: &[&mut Home], changes: &mut crate::replay::Changes) {
    let (humans, bots) = avatars.split_at_mut(r.humans as usize);
    for bot in bots {
        let Some(k) = (0..bot.carrying as usize).find(|&k| bot.carry_from[k] == 0 && bot.carry_pad[k] >= 243) else { continue };
        if let Some(a) = humans.iter_mut().find(|a| a.level == bot.level && a.level == 0 &&
            (a.carrying as usize) < carry_cap(homes[a.seat as usize].upgrades[1]) &&
            within((a.x,a.z),(bot.x,bot.z), GRAB_RADIUS)) {
            changes.touch(bot);
            changes.touch(a);
            let j = a.carrying as usize;
            let (id,_,marker,_)=take_carry(bot,k);
            a.carry[j]=id;
            a.carry_pad[j]=marker;
            if r.nonce&TIE_V5!=0 {
                drop_action(r,room,AIR_BAG-marker,id,2,a.seat,bot.seat,255,now);
            }
            a.carry_from[j] = 0;
            a.carry_flags[j] = 0;
            a.carrying += 1;
        }
    }
}

/// Where street listing `slot` (or the revealed Insider, slot STREET_SLOTS) stands.
pub fn listing_at(r: &Room, slot: usize) -> Option<(u8, (i32, i32))> {
    if slot == STREET_SLOTS {
        return (r.insider.creature != 0).then_some((r.insider.creature, (r.insider_x, r.insider_z)));
    }
    let l = r.street.get(slot)?;
    (l.creature != 0).then(|| (l.creature, socket_pos(l.socket as usize)))
}

/// Stolen copies always fly home. Swept bots drop their street finds back into
/// street listings. Human losses cannot be farmed for repeat delivery points.
pub fn sweep(r: &mut Room, a: &mut Avatar, homes: &mut [&mut Home], room: Pubkey, now: i64) {
    let lost = drop_all(r, a, homes, now, !a.bot);
    let seat = a.seat as usize;
    a.x = BASES[seat].0;
    a.z = BASES[seat].1;
    a.level = 0;
    a.swept_slot = crate::safety::last_slot(r);
    a.respawns += 1;
    r.swept[seat] += 1;
    emit!(Swept { room, seat: a.seat, lost });
}

/// One crank tick on a live room. Returns true when the bell rang (the room is finished).
pub fn run_tick(
    r: &mut Room,
    room: Pubkey,
    avatars: &mut [Avatar],
    homes: &mut [&mut Home],
    s: &mut RoomSecret,
    m: &Market,
    now: i64,
    dev_hour: bool,
    changes: &mut crate::replay::Changes,
) -> bool {
    r.ticks += 1;
    // The public bot draw nonce is finished at seating. Its high byte
    // carries a winning seat from Grab (which cannot read RoomSecret).
    if r.nonce >> 24 != 0 {
        changes.draws.extend([6,(r.nonce>>24) as u8-1]);
        r.nonce &= 0x00ff_ffff;
    }
    if let Some(p) = market::live(m, 0, now) {
        r.sol = Px { price: p, ts: m.ts[0] };
    }
    // The bell tick only rings the bell: it also carries the settle commit, and a full tick on top of that ran past
    // the rollup's 400k CU budget in busy rooms (round 10 room 46, round 11 room 56). The last <= 0.5 s of income and
    // street events before the bell are not played; finish() returns everything carried and held.
    if now >= r.ends_at {
        changes.dirty = u8::MAX;
        finish(r, room, avatars, homes, now);
        return true;
    }
    // Each coin's live price and mood, worked out once per tick (they were recomputed for every pad of every Home).
    let mut quotes: [Option<(Option<u64>, u64)>; COIN_COUNT] = [None; COIN_COUNT];
    let mut quote = |c: usize| -> (Option<u64>, u64) {
        *quotes[c].get_or_insert_with(|| (market::live(m, c, now), market::mood(m, c, now)))
    };

    for h in homes.iter_mut() { crate::safety::observe(h, now); }
    // income onto each Home's pile: coin mood x any live Send It (paused while carried away or the coin isn't live)
    let elapsed = (now - r.last_income).max(0);
    let refresh = r.ticks & 1 == 1 && now >= r.next_listing;
    let due = r.started + 90 + (now - r.started - 90).max(0) / economy::AIRDROP_EVERY * economy::AIRDROP_EVERY;
    let drop_due = !refresh && r.last_income < due && now >= due && now + 10 < r.ends_at;
    let dt = if refresh { 0 } else { elapsed };
    if dt > 0 {
        for i in 0..SEATS {
            let h = &mut *homes[i];
            let mut add = 0u64;
            for p in h.pads[..pad_cap(h.upgrades[2])].iter() {
                if p.creature == 0 || p.lifted != 0 {
                    continue;
                }
                let c = (coin(p.creature) as usize).min(COIN_COUNT - 1);
                let (live, mood) = quote(c);
                let boost = crate::safety::can_liquidate(p,now) && live.is_some();
                let w = economy::apply_cycle(pad_income(p.creature, dt, mood, p.lev, boost), h.cycle);
                r.coin_wen[c] += w;
                add += w;
            }
            // Cold Wallet copies earn half rate, can't be raided or Sent
            for &raw in h.cold.iter() {
                let id = raw & !economy::OWNED_BIT;
                if id == 0 {
                    continue;
                }
                let c = (coin(id) as usize).min(COIN_COUNT - 1);
                let w = economy::apply_cycle(pad_income(id, dt, quote(c).1, 0, false) / 2, h.cycle);
                r.coin_wen[c] += w;
                add += w;
            }
            h.pile += add;
            let pos = (avatars[i].x, avatars[i].z);
            if within(pos, BASES[i], BASE_RADIUS) && !within(pos, BASES[i], BASE_RADIUS - 8) {
                collect_pile(r, h, i);
            }
            h.earned += add;
            r.score[i] += add;
            // the new-player shield runs down and the Airdrop clock runs only while its owner is in a live match
            h.shield_ms = h.shield_ms.saturating_sub((dt * 1000).min(u32::MAX as i64) as u32);
            h.active_s = h.active_s.saturating_add(dt.min(u32::MAX as i64) as u32);
        }
        r.last_income = now;
    }
    // Bound simultaneous Owned logs. One new badge per Home on even ticks.
    // Keep the listing refresh separate from maturity and, at 2 Hz, from income.
    if r.ticks & 1 == 0 {
        for (i, h) in homes.iter_mut().enumerate() {
            if let Some(id) = economy::mature(h, now).next() {
                r.runaways[i]._pad[0] |= 4;
                emit!(Owned { room, seat: i as u8, creature: id });
            }
        }
    }

    // Send It: every contract is checked against its fixed entry each tick
    for i in 0..SEATS {
        for pad in 0..pad_cap(homes[i].upgrades[2]) {
            if homes[i].pads[pad].lev == 0 { continue; }
            let p = homes[i].pads[pad];
            if p.creature == 0 {
                continue;
            }
            let c = (coin(p.creature) as usize).min(COIN_COUNT - 1);
            let live = quote(c).0;
            if p.lev_entry == 0 {
                // No live fill within 120 s cancels without points or a leverage boost.
                crate::safety::fill(&mut homes[i].pads[pad], live.unwrap_or(0), m.ts[c], now);
                continue;
            }
            if p.lifted != 0 || live.is_none() {
                // paused: carried away or no live price; the clock stops
                let h = &mut homes[i];
                // Refund only an interval actually counted by observe.
                if h._pad[4] == 2 { h.pads[pad].lev_until += 1; }
                h._pad[4] = 1;
                continue;
            }
            let px = live.unwrap_or(0);
            if liquidated(p.lev_entry, px, p.lev) {
                liquidate_pad(r, homes[i], i, pad, now, room, px);
            } else if now >= p.lev_until {
                homes[i].pads[pad].lev = 0;
                homes[i].send_ready = now + SEND_IT_COOLDOWN;
                award(r, i, SEND_IT_PTS, Source::Send);
                emit!(SendItDone { room, seat: i as u8, pad: pad as u8 });
            }
        }
    }
    for i in 0..SEATS {
        r.prod[i] = production(homes[i]);
        r.gate_until[i] = gate_until(homes[i]);
    }

    // shut gates admit nobody: visitors inside are put on the apron, keeping what they carry
    for a in avatars.iter_mut() {
        if let Some(s) = base_at((a.x, a.z)) {
            if s != a.seat as usize && now < r.gate_until[s] {
                changes.touch(a);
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
            changes.touch(a);
            drop_hold(a, homes[v]);
        }
    }

    intercept_drop(room,now,r, avatars, homes, changes);
    // auto-tag: an owner within 3.5 m of a thief carrying their brainrot takes it straight back
    let pos: [(i32, i32); SEATS] = core::array::from_fn(|i| (avatars[i].x, avatars[i].z));
    for t in avatars.iter_mut() {
        let mut k = 0;
        while k < t.carrying as usize {
            let from = t.carry_from[k];
            if from != 0 && from != t.seat + 1 && within((t.x, t.z), pos[from as usize - 1], TAG_RADIUS) {
                changes.touch(t);
                let (id, _, pad, _) = take_carry(t, k);
                t.tag_slots[from as usize - 1] = crate::safety::last_slot(r);
                give_back(homes[from as usize - 1], pad, t.seat, now);
                award(r, from as usize - 1, TAG_PTS, Source::Tag);
                emit!(Tagged { room, owner: from - 1, thief: t.seat, creature: id });
            } else {
                k += 1;
            }
        }
    }

    // five-minute SOL events, latched: a Mega Crash strictly below -1%, Green Candle Rain strictly above +1%; another
    // needs 300 s and a reading back inside the band first
    if let Some(class) = market::sol_5m(m, now) {
        if class == 0 {
            r.ev_back = 1;
        } else if r.ev_back != 0 && now >= r.ev_ready_at {
            r.ev_back = 0;
            r.ev_ready_at = now + 300;
            if class < 0 {
                r.dump_bonus = 1;
                r.mega_pending = 1;
                changes.draws.push(7);
                changes.sample(m,now,300);
                if r.crash_end == 0 {
                    r.crash_at = now;
                }
                emit!(BloodInTheStreets { room, at: now });
            } else {
                r.rain_start = now;
                r.rain_taken = [0; 2];
                emit!(GreenCandleRain { room, start: now });
            }
        }
    }

    // the Crash: siren (v frozen now), launch 5 s later, the band runs the street; saves pay when it clears
    let siren = r.crash_end == 0 && now >= r.crash_at;
    if siren {
        let measured = market::sol_v_bp(m, now);
        let v = measured.unwrap_or(0);
        let mega = r.mega_pending != 0;
        r.mega_pending = 0;
        let roll = SecretRng::new(s).below(100);
        let kind = wave_kind_for(v, mega, roll);
        r.crash_v = v;
        r.crash_kind = kind;
        r.crash_mega = mega as u8;
        r.crashes += 1;
        r.reseed_due = 1;
        r.crash_end = r.crash_at + CRASH_WARN + (crash_len_ms(kind) + 999) / 1_000;
        if mega {
            stock_whale(r, s);
        }
        changes.siren(mega, s);
        changes.draws.push(3);
        changes.sample(m,now,30);
        changes.draws.extend(measured.unwrap_or(u16::MAX).to_le_bytes());
        changes.draws.extend([roll as u8,kind,r.mode]);
        emit!(CrashSiren {
            room,
            n: r.crashes,
            launch: r.crash_at + CRASH_WARN,
            v_bp: v,
            height_cm: wave_height_cm(v, mega) as u32,
            speed_mmps: wave_speed_mmps(kind) as u32,
            kind,
            mega,
        });
    }
    if r.crash_end != 0 {
        let t_ms = (now - r.crash_at - CRASH_WARN) * 1_000;
        if t_ms >= 0 {
            let (n, kind) = (r.crashes, r.crash_kind);
            for a in avatars.iter_mut() {
                if !in_band(a.z, kind, t_ms) {
                    continue;
                }
                if sheltered((a.x, a.z), a.level) {
                    if a.crash_n != n {
                        changes.touch(a);
                        a.crash_n = n;
                        a.crash_state = 1;
                        a.saved_riders = a.carrying;
                    }
                } else if !(a.crash_n == n && a.crash_state == 2) {
                    changes.touch(a);
                    a.crash_n = n;
                    a.crash_state = 2;
                    sweep(r, a, homes, room, now);
                }
            }
            for i in 0..r.runaways.len() {
                let rw = r.runaways[i];
                if rw.creature != 0 && in_band(runaway_pos((rw.x, rw.z), now - rw.start).0 .1, kind, t_ms) {
                    r.replace_runaway(i, Runaway::default());
                }
            }
        }
        if now >= r.crash_end {
            let n = r.crashes;
            let mega = r.crash_mega != 0;
            let mut saved = 0u8;
            for a in avatars.iter_mut() {
                if a.crash_n == n && a.crash_state == 1 {
                    changes.touch(a);
                    a.crash_state = 3;
                    saved += 1;
                    let pts = SURVIVE_PTS + RIDER_PTS * a.saved_riders as u32 + if mega { MEGA_SURVIVE_PTS } else { 0 };
                    award(r, a.seat as usize, pts, Source::Ride);
                }
            }
            for i in 0..SEATS {
                award(r, i, (r.prod[i] / 100).min(100) as u32, Source::Income);
            }
            let mask = |state| avatars.iter().filter(|a| a.crash_n == n && a.crash_state == state)
                .fold(0u8, |bits, a| bits | (1 << a.seat));
            emit!(CrashClear { room, n, saved, safe_mask: mask(3), swept_mask: mask(2) });
            r.crash_end = 0;
            r.crash_mega = 0;
            r.crash_at = if r.mega_pending != 0 { now + MEGA_GAP } else { r.crash_at + crash_interval(r.mode, mega, r.crash_v) };
        }
    }

    // Green Candle Rain coins: the first runner on foot within 1.4 m takes each, straight to the bank
    if r.rain_start != 0 && now < r.rain_start + RAIN_SECS {
        let first = (now - r.rain_start - RAIN_LIFE + 1).max(0) as usize;
        let last = (now - r.rain_start) as usize;
        for burst in first..=last.min(RAIN_COINS / 5 - 1) {
            for i in burst * 5..burst * 5 + 5 {
                if r.rain_taken[i / 64] & (1u64 << (i % 64)) != 0 {
                    continue;
                }
                let at = rain_pos(&room, r.rain_start, i);
                if let Some(a) = avatars.iter().find(|a| a.level == 0 && within((a.x, a.z), at, RAIN_RADIUS)) {
                    let seat = a.seat as usize;
                    let value = RAIN_VALUES[i % 5];
                    r.rain_taken[i / 64] |= 1u64 << (i % 64);
                    homes[seat].cash += value;
                    award(r, seat, RAIN_PTS, Source::Rain);
                    emit!(RainCoin { room, seat: seat as u8, coin: i as u8, value });
                }
            }
        }
    }

    // runaways give up after 60 s on the run
    for i in 0..r.runaways.len() {
        if r.runaways[i].creature != 0 && now - r.runaways[i].start > RUNAWAY_LIFE {
            r.replace_runaway(i, Runaway::default());
        }
    }

    // the Rug Vault door: hold a plate, it opens for 8 s; vacate it to re-arm
    match avatars.iter().find(|a| a.level == 0 && on_plate((a.x, a.z))).map(|a| a.seat as usize) {
        Some(seat) => {
            if r.plate_since == 0 {
                r.plate_since = now;
            }
            let shut = now >= r.vault_open_until;
            if r.plate_armed != 0 && shut && now >= r.vault_open_until + VAULT_REARM_SECS && now - r.plate_since >= VAULT_HOLD_SECS {
                r.vault_open_until = now + VAULT_OPEN_SECS;
                r.vault_closed_at = r.vault_open_until;
                r.plate_armed = 0;
                if r.vault_paid != r.next_listing {
                    r.vault_paid = r.next_listing;
                    award(r, seat, VAULT_PTS, Source::Vault);
                }
                emit!(VaultOpened { room, seat: seat as u8, until: r.vault_open_until });
            }
        }
        None => {
            r.plate_since = 0;
            r.plate_armed = 1;
        }
    }

    // listings: every minute, the next bag row (GD §3)
    if refresh {
        let mode = listing_mode(r, dev_hour);
        let displaced=refresh_listings(r, s, room, now, dev_hour);
        changes.listing(mode as u8, r.crash_mega != 0 || r.mega_pending != 0, r, s);
        if let Some(record)=displaced {
            changes.draws.push(15);
            changes.draws.extend(record);
        }
        r.next_listing = now + LISTING_EVERY;
    }
    if drop_due {
        // Record 5 was the older tiered drop. 16 is the Award.
        changes.draws.push(16);
        changes.draws.extend((now as u32).to_le_bytes());
        changes.draws.extend(street_drop(r, homes, s, now));
        if r.nonce&TIE_V5!=0 {
            let slot=r.street.iter().position(|l|l._pad[0]==1).unwrap();
            let id=r.seed[8]+1;
            r.seed[8]=id;
            r.seed[8+id as usize]=slot as u8;
            let creature=r.street[slot].creature;
            changes.draws.extend([id,slot as u8]);
            drop_action(r,room,id,creature,0,255,255,slot as u8,now);
        }
    }
    if drop_due || siren {
        space_drop(r, now);
    }
    reveal(r, s, avatars, room, now);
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

// Once bot draws have been archived, Room.seed holds per-seat ranks. The
// marker is in the unused middle of nonce, below the drop acknowledgement.
pub const TIE_V5: u32 = 1 << 23;
pub fn tie_ranks(room: Pubkey, seed: &[u8;32]) -> [u8;8] {
    let mut ranks = [0,1,2,3,4,5,6,7];
    let mut n = 8usize;
    for counter in 0..=u8::MAX {
        let block=solana_sha256_hasher::hashv(&[b"crasho/tie/v5",room.as_ref(),seed,&[counter]]).to_bytes();
        for byte in block {
            let v=byte as usize;
            if v >= 256 - 256 % n { continue; }
            ranks.swap(n-1,v%n);
            n-=1;
            if n==1 { return ranks; }
        }
    }
    unreachable!()
}
pub fn rank(r: &Room,i:usize)->(u32,u16,core::cmp::Reverse<u8>){
    (r.points[i],r.deliveries[i],core::cmp::Reverse(if r.nonce&TIE_V5!=0 {r.seed[i]} else {i as u8}))
}

/// The bell: carried and held brainrots go back where they came from; most session points wins (then street
/// deliveries, then the opening VRF permutation).
pub fn finish(r: &mut Room, room: Pubkey, avatars: &mut [Avatar], homes: &mut [&mut Home], now: i64) {
    if r.nonce&TIE_V5!=0 {
        emit!(crate::DropSummary{room,count:r.seed[21]});
        if r.crash_end!=0 {
            let mask=|state|avatars.iter().filter(|a|a.crash_n==r.crashes && a.crash_state==state).fold(0u8,|bits,a|bits|(1<<a.seat));
            let (swept,sheltered)=(mask(2),mask(1));
            emit!(crate::WaveAtBell{room,wave:r.crashes,swept,sheltered,outside:!(swept|sheltered),end:r.ends_at,points:r.points});
        }
    }
    for a in avatars.iter_mut() {
        drop_all(r, a, homes, now, false);
        for loss in &mut a.losses {
            homes[a.seat as usize].cash += core::mem::take(&mut loss.pending);
        }
    }
    for (i, h) in homes.iter_mut().enumerate() {
        crate::safety::pause_send(h);
        h.season_points += r.points[i] as u64;
    }
    let (pts, del) = (r.points, r.deliveries);
    r.winner = (0..SEATS).max_by_key(|&i| rank(r,i)).unwrap_or(0) as u8;
    r.status = room_status::ENDED;
    if r.nonce&TIE_V5!=0 {
        emit!(crate::TieOrder {room,ranks:r.seed[..8].try_into().unwrap()});
    }
    emit!(GameOver {
        room,
        winner: r.winner,
        points: pts,
        wen: r.score, deliveries: del
    });
}

/// Whether a Home may be sent home from `room` (status, bell time) at `now`: after the bell, or the recovery path
/// RECOVER_AFTER seconds past it for a room whose crank died.
pub fn can_release(status: u8, ends_at: i64, now: i64) -> bool {
    status >= room_status::ENDED || now >= ends_at + RECOVER_AFTER
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run_tick(
        r: &mut Room,
        room: Pubkey,
        avatars: &mut [Avatar],
        homes: &mut [&mut Home],
        s: &mut RoomSecret,
        m: &Market,
        now: i64,
        dev_hour: bool,
    ) -> bool {
        super::run_tick(r, room, avatars, homes, s, m, now, dev_hour, &mut Default::default())
    }

    #[test]
    fn deployed_room_listing_offsets_and_contested_drop() {
        use std::mem::{size_of, offset_of};
        assert_eq!(size_of::<Room>(), 2152);
        assert_eq!((offset_of!(Room, street), offset_of!(Room, insider), offset_of!(Room, points)), (1048, 1688, 1992));
        assert_eq!(size_of::<Listing>(), 16);
        assert_eq!((offset_of!(Listing, listed_at),offset_of!(Listing, creature),offset_of!(Listing,socket),offset_of!(Listing,_pad)), (0,8,9,10));
        let mut r = room();
        r.humans = 1;
        let mut h = home(0);
        let mut secret: RoomSecret = bytemuck::Zeroable::zeroed();
        for n in 0..100 {
            h.cycle = n % 2;
            secret.seed[0] = n as u8;
            street_drop(&mut r, &[&mut h], &mut secret, 1090);
            let i = r.street.iter().position(|l| l._pad[0] == 1).unwrap();
            assert!(grabbable(&r,i,1099).is_none());
            let (id, _) = grabbable(&r,i,1100).unwrap();
            assert_eq!(id, AWARD);
            assert!(matches!(r.street[i].socket, 6 | 7));
            r.street[i] = Listing::default();
            assert!(grabbable(&r,i,1100).is_none());
            assert!(h.pads.iter().all(|p| p.creature == 0));
        }
    }

    fn room() -> Room {
        let mut r: Room = bytemuck::Zeroable::zeroed();
        r.status = room_status::LIVE;
        r.started = 1_000;
        r.ends_at = 1_000_000; // far past every tick these tests play (the bell tick does nothing else)
        r.crash_at = 9_999;
        r.ev_back = 1;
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
            crash_n: 0,
            crash_state: 0,
            saved_riders: 0,
            steps: 0,
            bump: 0,
            stride: 0,
            losses: [Loss::default(); SEATS],
            swept_slot: 0,
            grabbed_slot: 0,
            tag_slots: [0; SEATS],
        }
    }

    fn sec() -> Box<RoomSecret> {
        let mut s: Box<RoomSecret> = Box::new(bytemuck::Zeroable::zeroed());
        s.seed = [7; 32];
        s
    }

    fn mk() -> Box<Market> {
        Box::new(bytemuck::Zeroable::zeroed())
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
        drop_all(&mut r, &mut thief, &mut h, 2_010, false);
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
        deliver(
            &mut r,
            &mut a[0],
            0,
            &mut b[0],
            1,
            pad,
            id,
            flags,
            0,
            2_050,
            &mut Loss::default(),
            &mut Loss::default(),
        )
        .unwrap();
        assert_eq!(from, 2);
        assert_eq!(hs[1].pads[4].creature, 0);
        assert_eq!(hs[0].pads[0].creature, 30);
        assert_eq!(gate_until(&hs[1]), 2_050 + ROBBED_LOCK, "the robbed lock starts at delivery");
        assert_eq!(hs[1].times_yoinked[29], 1);
        assert_eq!(r.yoinks[0], 1);
        assert_eq!(r.runaways[0]._pad[0] & 8, 8);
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
        assert!(deliver(&mut r2, &mut a[0], 0, &mut b[0], 1, 0, 5, 0, 0, 2_100, &mut Loss::default(), &mut Loss::default()).is_err(), "never lifted");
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
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 2_001, false);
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
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 2_013, false);
        assert_eq!(av[3].carrying, 0);
        assert_eq!(hs[2].pads[0].lifted, 0);
        assert_eq!(hs[2].pads[0].creature, 9);
        assert_eq!(r.runaways[2]._pad[0] & 2, 2);
        // seat 4 inside seat 5's base when seat 5 locks: put outside on the apron
        av[4] = avatar(4, BASES[5], 1);
        hs[5].lock_until = 3_000;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 2_014, false);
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
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 1_010, false);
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
        assert!(level_ok(refuge_point(0, -1), 0, 4));
        assert!(!level_ok((0, 300), 0, 4), "no candle there");
        assert!(!level_ok(BASES[0], 1, 4) && !level_ok(refuge_point(0, -1), 4, 1), "candle only from the street");
        assert!(!sheltered(refuge_point(3, 1), 0));
        assert!(sheltered(refuge_point(3, 1), 4));
    }

    /// A market with SOL (coin 0) and coin `c` sampled every second for `secs` seconds up to `end`, at `px(s)`.
    fn market_with(c: usize, end: i64, secs: i64, px: impl Fn(i64) -> u64) -> Box<Market> {
        let mut m = mk();
        for s in (end - secs)..=end {
            market::record(&mut m, 0, px(s), s, s);
            if c != 0 {
                market::record(&mut m, c, px(s), s, s);
            }
        }
        m
    }

    fn crowd() -> Vec<Avatar> {
        (0..8).map(|i| avatar(i, BASES[i as usize], 0)).collect()
    }

    #[test]
    fn round25_ladder_and_insider_yield() {
        let mut h = home(0);
        assert!(can_carry_tier(&h, 19));
        assert!(!can_carry_tier(&h, 48));
        assert!(can_carry_tier(&h, AWARD));
        assert!(!can_carry_tier(&h, 63));
        h.upgrades[0] = 1;
        h.upgrades[1] = 1;
        assert!(!can_carry_tier(&h, 48));
        h.cycle = 1;
        assert!(can_carry_tier(&h, 48));
        for id in 1..=64 {
            if matches!(tier(id), 5 | 6) {
                assert!(pad_income(id, 300, 10_000, 0, false) <= 147_000);
                assert!(pad_income(id, 300, 15_000, 0, false) <= 220_500);
                assert_eq!(sell_value(id), rate(id) * 40);
            }
        }
        assert!(rate(59) > rate(55));
        assert!(rate(62) < rate(48) * 2);
    }

    #[test]
    fn round25_drop_spacing_and_single_interception() {
        let (mut r, mut hs, mut s, mut av) = (room(), eight(), sec(), crowd());
        r.humans = 1;
        set_pad(&mut hs[0],0,48,980);
        set_pad(&mut hs[0],1,19,980);
        street_drop(&mut r, &refs(&mut hs), &mut s, 1090);
        r.crash_at = 1095;
        space_drop(&mut r,1095);
        let slot = r.street.iter().position(|l| l._pad[0] == 1).unwrap();
        let id = r.street[slot].creature;
        assert_eq!(id, AWARD);
        assert_eq!(r.street[slot].listed_at,1125);
        let mut slow = room();
        slow.mode = 1;
        slow.crash_at = 1095;
        slow.crash_end = 1132;
        slow.street[0] = r.street[slot];
        space_drop(&mut slow,1095);
        assert_eq!(slow.street[0].listed_at,1138);
        assert!(grabbable(&r,slot,1124).is_none());
        let (_, at) = grabbable(&r,slot,1125).unwrap();
        av[1] = avatar(1, at, 0);
        av[1].carrying = 1;
        av[1].carry[0] = id;
        av[1].carry_pad[0] = AIR_BAG;
        replace_listing(&mut r,slot,Listing::default());
        intercept_drop(Pubkey::default(),0,&mut r, &mut av, &refs(&mut hs), &mut Default::default());
        assert_eq!(av[0].carrying,0);
        av[0] = avatar(0, at, 0);
        for _ in 0..2 {
            intercept_drop(Pubkey::default(),0,&mut r, &mut av, &refs(&mut hs), &mut Default::default());
        }
        assert_eq!((av[0].carrying,av[0].carry[0],av[1].carrying),(1,id,0));
        assert_eq!(av[0].carry_pad[0],AIR_BAG);
    }

    #[test]
    fn round25_three_heists_beat_four_top_tier_placements_and_fourth_is_temporary() {
        let (mut r, mut hs, mut av, mut s) = (room(), eight(), crowd(), sec());
        r.humans = 1;
        r.mode = 1;
        r.bots = 254;
        r.ends_at = 1300;
        r.crash_at = 1100;
        for i in 1..8 {
            av[i].bot = true;
            hs[i].bot = 1;
            for j in 0..4 {
                let id = 48 + j as u8;
                let discovery = set_pad(&mut hs[i], j, id, 930);
                award(&mut r, i, PICKUP_PTS, Source::Grab);
                award(&mut r, i, discovery, Source::Discovery);
                award(&mut r, i, tier_pts(&STREET_PTS, id), Source::Place);
                r.deliveries[i] += 1;
            }
        }
        for i in 1..=4 {
            let id = if i == 4 { 19 } else { i as u8 };
            set_pad(&mut hs[i],0,id,930);
            hs[i].pads[0].lifted = 1;
            let (human, bots) = hs.split_at_mut(1);
            let h = &mut human[0];
            let before = h.discovered;
            let now = 1000 + i as i64 * 22;
            let spot = if i == 4 { 255 } else { i-1 };
            if i == 4 {
                set_pad(h,3,1,1000);
                h.bench.fill(1);
                assert!(pick_spot(h,1,255).is_err());
                assert!(room_only(h,r.bots,5,now));
                assert!(!room_only(h,r.bots,1,now));
                assert!(!room_only(h,r.bots,5,86400));
            }
            deliver(&mut r,h,0,&mut bots[i-1],i,0,id,0,spot,now,
                &mut Loss::default(), &mut Loss::default()).unwrap();
            if i == 1 {
                assert_eq!(r.street[1]._pad[1],Source::Leader as u8);
                assert_eq!(r.street[1]._pad[2],100);
            }
            if i == 3 {
                assert_eq!(r.points[0], 3 * (220 + 25 + 100) + 100);
                assert_eq!(r.points[1..], [4 * (150 + 100 + 5); 7]);
            }
            if i == 4 {
                assert_eq!(h.discovered,before);
                assert_eq!(h.bot_count(now),3);
                assert_eq!(r.score[0],60*rate(id));
                assert_eq!(h.earned+h.pile+h.cash,0);
            }
        }
        // Optional local UI fixture. Export only the test's public account
        // bytes via stdout, with their actual Anchor discriminators.
        if std::env::var_os("CRASHO_QA_FRAME").is_some() {
            use anchor_lang::{AccountSerialize, Discriminator};
            run_tick(&mut r,Pubkey::default(),&mut av,&mut refs(&mut hs),&mut s,&mk(),1100,false);
            let hex = |bytes: &[u8]| bytes.iter().map(|b| format!("{b:02x}")).collect::<String>();
            println!("FRAME room {}{}",hex(Room::DISCRIMINATOR),hex(bytemuck::bytes_of(&r)));
            for h in &hs {
                println!("FRAME home {}{}",hex(Home::DISCRIMINATOR),hex(bytemuck::bytes_of(h)));
            }
            for a in &av {
                let mut buf = Vec::new();
                a.try_serialize(&mut buf).unwrap();
                println!("FRAME avatar {}",hex(&buf));
            }
        }
    }

    #[test]
    fn shared_drop_and_score_receipts_survive_pickup_and_refresh() {
        let mut r = room();
        r.humans = 1;
        let (mut hs, mut av, mut s, m) = (eight(), crowd(), sec(), mk());
        let key = Pubkey::default();
        hs[0].pile = 5_001;
        av[0].x += BASE_RADIUS - 2;
        run_tick(&mut r,key,&mut av,&mut refs(&mut hs),&mut s,&m,1091,false);
        assert_eq!((hs[0].cash, hs[0].collect_rem, r.points[0]), (5001,1,1));
        assert_eq!(r.street[0]._pad[1],Source::Collect as u8);
        let drop = r.street.iter().position(|l| l._pad[0]==1).unwrap();
        assert_eq!(r.street[drop].listed_at,1101);
        assert!(grabbable(&r,drop,1100).is_none());
        assert!(grabbable(&r,drop,1101).is_some());
        refresh_listings(&mut r, &mut s, key, 1095, false);
        let drop = r.street.iter().position(|l| l._pad[0] == 1).unwrap();
        assert_eq!(r.street[drop].listed_at, 1101);
        assert!(grabbable(&r, drop, 1100).is_none());
        replace_listing(&mut r, drop, Listing::default());
        run_tick(&mut r,key,&mut av,&mut refs(&mut hs),&mut s,&m,1102,false);
        assert!(!r.street.iter().any(|l| l._pad[0]==1));
        award(&mut r,0,25,Source::Bank);
        refresh_listings(&mut r,&mut s,key,1120,false);
        assert_eq!(r.street[0]._pad,[0,Source::Bank as u8,25,0,0,0]);
        assert_eq!(r.street[1]._pad[1],Source::Collect as u8);
    }

    #[test]
    fn the_crash_sweeps_the_street_and_pays_the_saved() {
        let mut r = room();
        r.crash_at = 2_000;
        let mut hs = eight();
        set_pad(&mut hs[3], 0, 42, 0);
        set_pad(&mut hs[1], 0, 5, 0);
        let mut av = crowd();
        // seat 0 on the street carrying seat 1's brainrot plus a street find; seat 2 on a green candle with a rider
        let candle = refuge_point(3, 1);
        av[0] = avatar(0, (0, 0), 0);
        av[0].carry = [5, 9, 0];
        av[0].carry_from = [2, 0, 0];
        av[0].carry_pad = [0, 0, 0];
        av[0].carrying = 2;
        hs[1].pads[0].lifted = 1;
        av[2] = avatar(2, candle, 4);
        av[2].carry = [9, 0, 0];
        av[2].carrying = 1;
        let m = mk();
        let mut t = 2_000;
        while t <= 2_040 {
            run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, t, false);
            t += 1;
        }
        assert_eq!(r.crashes, 1);
        assert_eq!(av[0].carrying, 0, "swept");
        assert_eq!((av[0].x, av[0].z), BASES[0], "back to the home mark");
        assert_eq!(hs[1].pads[0].lifted, 0, "the stolen copy flew home");
        assert_eq!(r.swept[0], 1);
        assert_eq!(av[2].carrying, 1, "a green candle keeps you dry");
        assert_eq!(r.points[3], (rate(42)/100).min(100) as u32);
        assert!(r.points[3]>0);
        assert_eq!(r.points[2], SURVIVE_PTS + RIDER_PTS, "saved with one rider, paid when it cleared");
        assert_eq!(r.runaways[2]._pad[0] & 1, 1);
        assert_eq!(r.points[0], 0);
        assert_eq!(r.crash_end, 0);
        assert_eq!(r.crash_at, 2_000 + CRASH_EVERY, "the next siren 48 s later");
        // homes stay dry
        assert_eq!(r.swept[3], 0);
    }

    #[test]
    fn a_dump_brings_a_mega_crash_once() {
        // SOL falls 1.2% over five minutes, then stays down
        let end = 50_000;
        let m = market_with(0, end, 300, |s| if s == end { 98_800_000 } else { 100_000_000 });
        let mut r = room();
        r.crash_at = end + 1_000;
        let mut hs = eight();
        let mut av = crowd();
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, end, false);
        assert_eq!(r.crashes, 1, "the Mega siren sounds at once");
        assert_eq!(r.crash_mega, 1);
        assert_eq!(r.dump_bonus, 1, "next listing refresh doubles Rares");
        assert_eq!(r.ev_back, 0, "latched");
        // still below -1% a second later: no second event until a reading back inside the band and 300 s
        let r_before = r.crashes;
        r.crash_end = 0;
        r.crash_at = end + 1_000;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, end, false);
        assert_eq!(r.crashes, r_before);
        assert_eq!(r.mega_pending, 0);
    }

    #[test]
    fn green_candle_rain_pays_the_first_runner_once() {
        let end = 60_000;
        let m = market_with(0, end, 300, |s| if s == end { 101_200_000 } else { 100_000_000 });
        let mut r = room();
        r.crash_at = end + 1_000;
        let mut hs = eight();
        let mut av = crowd();
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, end, false);
        assert_eq!(r.rain_start, end);
        // stand seat 4 on coin 0 (burst 0, Green block) and seat 5 on the same spot: seat 4 (lower seat) takes it
        let at = rain_pos(&Pubkey::default(), end, 0);
        av[4] = avatar(4, at, 0);
        av[5] = avatar(5, at, 0);
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, end + 1, false);
        assert_eq!(hs[4].cash, RAIN_VALUES[0]);
        assert_eq!(hs[5].cash, 0);
        assert_eq!(r.points[4], RAIN_PTS);
        // seat 5 stays on the spot: coin 0 is gone, so only a later burst landing on this disc could pay it
        let before = hs[5].cash;
        av[4] = avatar(4, BASES[4], 0);
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, end + 2, false);
        assert_eq!(hs[4].cash, RAIN_VALUES[0], "taken once");
        let other = (1..15).any(|i| within(rain_pos(&Pubkey::default(), end, i), at, RAIN_RADIUS));
        assert!(other || hs[5].cash == before, "coin 0 can't be taken twice");
        // a coin is gone after its 3 s
        let late = rain_pos(&Pubkey::default(), end, 6);
        av[6] = avatar(6, late, 0);
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, end + 5, false);
        assert_eq!(r.rain_taken[0] & (1 << 6), 0, "burst 1 expired at +4: coin 6 can't be taken");
    }

    #[test]
    fn the_vault_door_needs_a_held_plate_and_rearms() {
        let mut r = room();
        r.plate_armed = 1;
        let mut hs = eight();
        let mut av = crowd();
        let m = mk();
        av[3] = avatar(3, (VAULT_PLATE.0, VAULT_PLATE.1), 0);
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, 3_000, false);
        assert!(r.vault_open_until <= 3_000, "a tap isn't a hold");
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, 3_001, false);
        assert_eq!(r.vault_open_until, 3_001 + VAULT_OPEN_SECS);
        assert_eq!(r.points[3], VAULT_PTS);
        // still standing there when it shuts: nothing until the plate is vacated
        for t in 3_002..3_020 {
            run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, t, false);
        }
        assert_eq!(r.vault_open_until, 3_001 + VAULT_OPEN_SECS);
        av[3].z += 200;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, 3_020, false);
        av[3].z -= 200;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, 3_021, false);
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, 3_022, false);
        assert_eq!(r.vault_open_until, 3_022 + VAULT_OPEN_SECS, "re-armed");
        assert!(crosses_vault_wall((0, VAULT_WALL_Z + 20), (0, VAULT_WALL_Z - 20)) && !crosses_vault_wall((0, VAULT_WALL_Z + 40), (0, VAULT_WALL_Z + 5)));
    }

    #[test]
    fn send_it_liquidates_into_a_runaway_and_pauses_while_carried() {
        let mut r = room();
        r.crash_at = 99_000;
        let mut hs = eight();
        let id = 1u8; // its coin
        let c = coin(id) as usize;
        set_pad(&mut hs[2], 0, id, 0);
        let now = 80_000;
        let mut m = market_with(c, now, 70, |_| 100_000_000);
        hs[2].pads[0].lev = 10;
        hs[2].pads[0].lev_entry = 100_000_000;
        hs[2].pads[0].lev_until = now + 120;
        let mut av = crowd();
        r.last_income = now - 1;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, now, false);
        assert_eq!(hs[2].pads[0].creature, id, "flat: alive");
        // lifted: the clock stops
        hs[2].pads[0].lifted = 4;
        let until = hs[2].pads[0].lev_until;
        market::record(&mut m, c, 99_000_000, now + 1, now + 1);
        if c != 0 { market::record(&mut m, 0, 99_000_000, now + 1, now + 1); }
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, now + 1, false);
        assert_eq!(hs[2].pads[0].creature, id, "no liquidation while carried away");
        assert_eq!(hs[2].pads[0].lev_until, until + 1);
        // back on its pad, the coin is down 1% (past 10x's 0.1%): LIQUIDATED, it runs
        hs[2].pads[0].lifted = 0;
        market::record(&mut m, c, 99_000_000, now + 2, now + 2);
        if c != 0 { market::record(&mut m, 0, 99_000_000, now + 2, now + 2); }
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, now + 2, false);
        assert_eq!(hs[2].pads[0].creature, 0);
        assert_eq!(hs[2].send_ready, now + 2 + SEND_IT_COOLDOWN);
        assert_eq!(r.liquidated[2], 1);
        let rw = r.runaways.iter().find(|x| x.creature == id).copied().expect("a runaway");
        let (_, loose) = runaway_pos((rw.x, rw.z), 0);
        assert!(!loose, "still leaping its gate");
        let (at, loose) = runaway_pos((rw.x, rw.z), 30);
        assert!(loose && at.0 == 0 && at.1 < STREET_TOP_Z, "on the street centre line");
        // it gives up after 60 s
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, now + 2 + RUNAWAY_LIFE + 1, false);
        assert!(r.runaways.iter().all(|x| x.creature == 0));
    }

    #[test]
    fn boundary_crossing_is_not_survival() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 1, 0);
        let now = 90_000;
        let m = market_with(coin(1) as usize, now, 70, |_| 99_000_000);
        hs[1].pads[0].lev = 10;
        hs[1].pads[0].lev_entry = 100_000_000;
        hs[1].pads[0].lev_until = now;
        run_tick(&mut r, Pubkey::default(), &mut crowd(), &mut refs(&mut hs), &mut sec(), &m, now, false);
        assert_eq!((r.liquidated[1], r.points[1]), (1, 0));
    }

    #[test]
    fn send_it_survives_and_scores() {
        let mut r = room();
        r.crash_at = 99_000;
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 1, 0);
        let c = coin(1) as usize;
        let now = 90_000;
        let m = market_with(c, now, 70, |_| 100_000_000);
        hs[1].pads[0].lev = 2;
        hs[1].pads[0].lev_entry = 100_000_000;
        hs[1].pads[0].lev_until = now;
        let mut av = crowd();
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &m, now, false);
        assert_eq!(hs[1].pads[0].lev, 0);
        assert_eq!(r.points[1], SEND_IT_PTS);
        assert_eq!(hs[1].send_ready, now + SEND_IT_COOLDOWN);
    }

    #[test]
    fn delivery_scores_and_consumes_revenge() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 5, 0);
        hs[0].robbed_by = 2;
        hs[0].robbed_at = 1_990;
        let mut thief = avatar(0, BASES[1], 1);
        r.prod[1] = 50;
        start_hold(&r, &mut thief, 0, 1, &mut hs[1], 0, 2_000, 1).unwrap();
        lift(&mut thief, 0, &mut hs[1], 2_002).unwrap();
        let (id, _, pad, flags) = take_carry(&mut thief, 0);
        let (a, b) = hs.split_at_mut(1);
        let bonus = deliver(
            &mut r,
            &mut a[0],
            0,
            &mut b[0],
            1,
            pad,
            id,
            flags,
            0,
            2_030,
            &mut Loss {
                at: 1990,
                tier: tier(id),
                ..Default::default()
            },
            &mut Loss::default(),
        )
        .unwrap();
        assert_eq!(bonus, sell_value(id) * 2 + sell_value(id) / 4, "revenge + bounty");
        assert_eq!(r.points[0], tier_pts(&YOINK_PTS, id) + 25 + 100 + REVENGE_PTS + BOUNTY_PTS);
        assert_eq!(hs[0].robbed_by, 0, "the revenge ticket is used up");
    }

    fn block_counts(r: &Room) -> [u8; BLOCKS] {
        let mut c = [0u8; BLOCKS];
        for l in r.street.iter().filter(|l| l.creature != 0) {
            c[socket_block(l.socket as usize) as usize] += 1;
        }
        c
    }

    #[test]
    fn wide_rows_allow_repeat_species_in_one_refresh() {
        for i in 0..SOCKETS {
            let (x, z) = socket_pos(i);
            assert_eq!(z, socket_pos(i ^ 1).1, "missing partner for socket {i}");
            for j in 0..i {
                let (other_x, other_z) = socket_pos(j);
                if z == other_z {
                    assert!((x - other_x).abs() >= 120, "sockets {i} and {j} too close");
                }
            }
        }
        let (mut r, mut s) = (room(), sec());
        refresh_listings(&mut r, &mut s, Pubkey::default(), 1_000, false);
        // Look only within the first deck's worth of Green draws. A full refresh
        // has more Green listings than species and would repeat even with decks.
        let green = &r.street[..tier_size(0) as usize];
        assert!(green.iter().enumerate().any(|(i, l)| {
            l.creature != 0 && green[..i].iter().any(|prev| prev.creature == l.creature)
        }));
    }

    #[test]
    fn a_normal_bag_lists_gd_counts_and_one_mythic() {
        let mut r = room();
        let mut s = sec();
        let mut mythics = 0;
        let mut totals = [0u32; BLOCKS];
        for minute in 0..5 {
            refresh_listings(&mut r, &mut s, Pubkey::default(), 1_000 + 60 * minute, false);
            let c = block_counts(&r);
            let shown: u32 = c.iter().map(|&x| x as u32).sum();
            assert_eq!(shown + r.vault_stocked as u32, 40, "40 a minute, the vault's hidden");
            assert_eq!(c[4], 0, "the vault's draw stays secret");
            mythics += r.vault_stocked as u32;
            for b in 0..BLOCKS {
                totals[b] += c[b] as u32;
            }
            // every listing on its own socket, in its block's tier, one of the first two Green pairs active
            let mut seen = [false; SOCKETS];
            for l in r.street.iter().filter(|l| l.creature != 0) {
                assert!(!seen[l.socket as usize], "socket reused");
                seen[l.socket as usize] = true;
                assert_eq!(tier(l.creature), block_tier(socket_block(l.socket as usize)));
            }
            assert!(seen[..4].iter().any(|&x| x));
        }
        assert_eq!(mythics, 1, "one full ordinary bag has exactly one Mythic");
        assert_eq!(totals[..4], [110, 56, 24, 9]);
    }

    #[test]
    fn the_vault_shows_its_face_only_through_an_open_door() {
        let mut r = room();
        let mut s = sec();
        // find the bag row with the Mythic
        let mut t = 1_000;
        loop {
            refresh_listings(&mut r, &mut s, Pubkey::default(), t, false);
            if r.vault_stocked != 0 {
                break;
            }
            t += 60;
        }
        let hidden = s.vault;
        assert_eq!(tier(hidden), TIER_MYTHIC);
        let av = crowd();
        reveal(&mut r, &mut s, &av, Pubkey::default(), t);
        assert!(r.street.iter().all(|l| l.creature != hidden || socket_block(l.socket as usize) != 4));
        r.vault_open_until = t + 8;
        reveal(&mut r, &mut s, &av, Pubkey::default(), t + 1);
        let k = r.street.iter().position(|l| l.creature == hidden && socket_block(l.socket as usize) == 4).expect("shown");
        assert_eq!(r.vault_stocked, 0);
        assert_eq!(listing_at(&r, k).unwrap().1, socket_pos(r.street[k].socket as usize));
    }

    #[test]
    fn a_mega_stocks_a_whale_and_a_dump_doubles_rares_once() {
        let mut r = room();
        let mut s = sec();
        stock_whale(&mut r, &mut s);
        assert_eq!(tier(s.vault), TIER_WHALE);
        assert_eq!(r.vault_stocked, 1);
        r.dump_bonus = 1;
        refresh_listings(&mut r, &mut s, Pubkey::default(), 5_000, false);
        let c = block_counts(&r);
        assert!(c[1] >= 22, "Rares doubled: {c:?}");
        assert_eq!(r.dump_bonus, 0);
        refresh_listings(&mut r, &mut s, Pubkey::default(), 5_060, false);
        assert!(block_counts(&r)[1] <= 12, "only once");
        // the Dev hour uses Dev odds and consumes a pending dump bonus without stacking
        r.dump_bonus = 1;
        refresh_listings(&mut r, &mut s, Pubkey::default(), 5_120, true);
        let c = block_counts(&r);
        assert!(c[0] == 4 && c[1] >= 22, "Dev row: {c:?}");
        assert_eq!((r.dump_bonus, r.dev_hour), (0, 1));
    }

    #[test]
    fn an_insider_shows_itself_to_a_runner_on_foot() {
        let mut r = room();
        let mut s = sec();
        s.insider = 60;
        s.insider_x = 30;
        s.insider_z = d_to_z(1000);
        let mut av = crowd();
        reveal(&mut r, &mut s, &av, Pubkey::default(), 7_000);
        assert_eq!(listing_at(&r, STREET_SLOTS), None, "nobody near");
        av[2] = avatar(2, (30, d_to_z(1000) + INSIDER_REVEAL - 2), 4);
        reveal(&mut r, &mut s, &av, Pubkey::default(), 7_001);
        assert_eq!(listing_at(&r, STREET_SLOTS), None, "not from a candle");
        av[2].level = 0;
        reveal(&mut r, &mut s, &av, Pubkey::default(), 7_002);
        assert_eq!(listing_at(&r, STREET_SLOTS), Some((60, (30, d_to_z(1000)))));
        assert_eq!(s.insider, 0);
    }

    #[test]
    fn the_secret_stream_depends_on_the_seed() {
        let (mut r1, mut r2) = (room(), room());
        let (mut s1, mut s2) = (sec(), sec());
        s2.seed = [8; 32];
        refresh_listings(&mut r1, &mut s1, Pubkey::default(), 1_000, false);
        refresh_listings(&mut r2, &mut s2, Pubkey::default(), 1_000, false);
        assert_ne!(r1.street.map(|l| (l.creature, l.socket)), r2.street.map(|l| (l.creature, l.socket)));
        // and the same seed gives the same street (replayable after the match)
        let (mut r3, mut s3) = (room(), sec());
        refresh_listings(&mut r3, &mut s3, Pubkey::default(), 1_000, false);
        assert_eq!(r1.street.map(|l| (l.creature, l.socket)), r3.street.map(|l| (l.creature, l.socket)));
    }

    #[test]
    fn the_long_game_runs_in_the_tick() {
        let mut r = room();
        r.crash_at = 99_000;
        let mut hs = eight();
        set_pad(&mut hs[0], 0, 1, 0);
        hs[0].cycle = 1;
        hs[0].cold[0] = 1 | economy::OWNED_BIT;
        set_pad(&mut hs[1], 0, 15, 0);
        let mut av = crowd();
        r.last_income = 1_000;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 1_010, false);
        // pad x1.5 (R1) + Cold Wallet half rate x1.5
        assert_eq!(hs[0].pile, rate(1) * 10 * 3 / 2 + rate(1) * 10 / 2 * 3 / 2);
        assert_eq!(r.coin_wen[coin(1) as usize], hs[0].pile, "Coin Wars counts both");
        assert_eq!(hs[0].active_s, 10, "the Airdrop clock runs in a live match");
        // hold to own: a Common after an unbroken hour
        assert_eq!(hs[0].pads[0].owned, 0);
        r.last_income = 3_600;
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 3_600, false);
        assert_eq!(hs[0].pads[0].owned, 1);
        assert_eq!(r.runaways[0]._pad[0] & 4, 4);
        assert_eq!(hs[1].pads[0].owned, 0, "a Rare needs 3 h");
        // the bell adds session points to each Home's season
        r.points[1] = 77;
        r.ends_at = 3_601;
        let (pile, ticks) = (hs[0].pile, r.ticks);
        assert!(run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sec(), &mk(), 3_601, false), "the bell rings");
        assert_eq!(hs[1].season_points, 77);
        // the bell tick only rings the bell (it also carries the settle commit, so it stays small)
        assert_eq!(r.status, room_status::ENDED);
        assert_eq!(r.ticks, ticks + 1);
        assert_eq!(hs[0].pile, pile, "no income is played on the bell tick");
        assert_eq!(r.last_income, 3_600);
    }

    #[test]
    fn cross_room_reciprocity_survives_new_avatars() {
        let (mut a, mut b) = (home(0), home(1));
        a.owner = Pubkey::new_unique();
        b.owner = Pubkey::new_unique();
        set_pad(&mut a, 0, 42, 900);
        a.pads[0].lifted = 2;
        a.pads[0].insured_until = 1200;
        let mut first = Loss::default();
        deliver(
            &mut room(),
            &mut b,
            1,
            &mut a,
            0,
            0,
            42,
            0,
            0,
            1000,
            &mut Loss::default(),
            &mut first,
        )
        .unwrap();
        assert!(first.pending > 0);
        crate::safety::release(&mut a, 1100);
        crate::safety::release(&mut b, 1100);
        b.pads[0].lifted = 1;
        b.pads[0].insured_until = 1400;
        let mut second = Loss::default();
        deliver(
            &mut room(),
            &mut a,
            0,
            &mut b,
            1,
            0,
            42,
            0,
            0,
            1300,
            &mut Loss::default(),
            &mut second,
        )
        .unwrap();
        assert_eq!(second.pending, 0);
    }

    #[test]
    fn bot_quota_persists_three_then_banks_fourth_in_room_only() {
        let (mut player, mut bot) = (home(0), home(1));
        bot.bot = 1;
        let mut a = avatar(0, BASES[1], 1);
        a.carrying = 2;
        a.carry_from = [2, 0, 0];
        let mut r = room();
        r.bots = 2;
        for i in 0..4 {
            set_pad(&mut bot, 0, 1, 900);
            bot.pads[0].lifted = 1;
            assert_eq!(player.check_bot_quota(&a, 2, 1000).is_ok(), i < 2);
            let points = r.points[0];
            let placed = deliver(
                &mut r,
                &mut player,
                0,
                &mut bot,
                1,
                0,
                1,
                0,
                i,
                1000,
                &mut Loss::default(),
                &mut Loss::default(),
            );
            assert!(placed.is_ok());
            if i == 3 {
                assert!(r.points[0] > points);
                assert_eq!(r.yoinks[0], 4);
                assert_eq!(r.score[0], 60 * rate(1));
                assert_eq!(player.bot_count(1000), 3);
                assert_eq!(player.cash + player.pile, 0);
                assert_eq!(player.bench, [0; 8]);
                assert_eq!(player.pads[i].creature, 0);
                assert_eq!(bot.pads[0].creature, 0);
            }
        }
        assert!(player.check_bot_quota(&a, 2, 86_400).is_ok());
    }

    #[test]
    fn tick_tracks_only_changed_avatars_and_splits_maturity() {
        let (mut r, mut hs, mut av, mut sc) = (room(), eight(), crowd(), sec());
        let mut changes = crate::replay::Changes::default();
        r.next_listing = 4000;
        set_pad(&mut hs[0], 0, 1, 0);
        super::run_tick(
            &mut r,
            Pubkey::default(),
            &mut av,
            &mut refs(&mut hs),
            &mut sc,
            &mk(),
            4000,
            false,
            &mut changes,
        );
        assert_eq!((changes.dirty, changes.draws.len(), hs[0].pads[0].owned), (0, 88, 0));
        av[3].x = 0;
        av[3].z = STREET_END_Z;
        r.crashes = 1;
        r.crash_at = 3995;
        r.crash_end = 4010;
        super::run_tick(
            &mut r,
            Pubkey::default(),
            &mut av,
            &mut refs(&mut hs),
            &mut sc,
            &mk(),
            4000,
            false,
            &mut changes,
        );
        assert_eq!((changes.dirty, hs[0].pads[0].owned), (1 << 3, 1));
    }

    #[test]
    fn insurance_pays_on_a_completed_theft() {
        let mut r = room();
        let mut hs = eight();
        set_pad(&mut hs[1], 0, 15, 0);
        let mut loss = Loss::default();
        hs[1].pads[0].insured_until = 2_100;
        let mut thief = avatar(0, BASES[1], 1);
        r.prod[1] = 10;
        start_hold(&r, &mut thief, 0, 1, &mut hs[1], 0, 2_000, 1).unwrap();
        lift(&mut thief, 0, &mut hs[1], 2_002).unwrap();
        let (id, _, pad, flags) = take_carry(&mut thief, 0);
        let (a, b) = hs.split_at_mut(1);
        deliver(
            &mut r,
            &mut a[0],
            0,
            &mut b[0],
            1,
            pad,
            id,
            flags,
            0,
            2_030,
            &mut Loss::default(),
            &mut loss,
        )
        .unwrap();
        assert_eq!(loss.pending, sell_value(15).min(4 * economy::premium(15)));
        let before = hs[1].cash;
        let mut players = crowd();
        players[1].losses[0] = loss;
        finish(&mut r, Pubkey::default(), &mut players, &mut refs(&mut hs), 2050);
        assert_eq!(hs[1].cash, before + 4 * economy::premium(15));
        assert_eq!(players[1].losses[0].pending, 0);
        assert_eq!(hs[0].pads[0].insured_until, 0, "the policy never passes to the thief");
    }

    #[test]
    fn double_insured_round_trip_loses_both_premiums_even_with_bounty() {
        let mut r = room();
        let mut homes = eight();
        let mut av = crowd();
        let id = 42;
        let premium = economy::premium(id);
        set_pad(&mut homes[0], 0, id, 1000);
        homes[0].cash = 100000;
        homes[1].cash = 100000;
        for (thief, victim, time) in [(1usize, 0usize, 1100), (0, 1, 1150)] {
            let mut t = homes[thief];
            let mut v = homes[victim];
            v.cash -= premium;
            v.pads[0].insured_until = time + 280;
            v.pads[0].lifted = thief as u8 + 1;
            let mut prev = av[thief].losses[victim];
            let earned = deliver(
                &mut r,
                &mut t,
                thief,
                &mut v,
                victim,
                0,
                id,
                FLAG_BOUNTY,
                0,
                time,
                &mut prev,
                &mut av[victim].losses[thief],
            )
            .unwrap();
            assert_eq!(earned, 0);
            av[thief].losses[victim] = prev;
            homes[thief] = t;
            homes[victim] = v;
        }
        finish(&mut r, Pubkey::default(), &mut av, &mut refs(&mut homes), 1200);
        assert_eq!(homes[0].pads[0].creature, id);
        assert_eq!(homes[0].cash + homes[1].cash, 200000 - 2 * premium);
        println!("round trip: premium {}, combined delta -{}", premium, premium * 2);
    }

    #[test]
    fn reciprocal_insurance_window_includes_the_300_second_boundary() {
        for (age, expected) in [(300, 0), (301, 4 * economy::premium(42))] {
            let (mut thief, mut victim) = (home(0), home(1));
            set_pad(&mut victim, 0, 42, 1000);
            victim.pads[0].lifted = 1;
            victim.pads[0].insured_until = 2100;
            let mut prior = Loss {
                at: 2000 - age,
                ..Loss::default()
            };
            let mut loss = Loss::default();
            deliver(&mut room(), &mut thief, 0, &mut victim, 1, 0, 42, 0, 0, 2000, &mut prior, &mut loss).unwrap();
            assert_eq!(loss.pending, expected);
        }
    }

    #[test]
    fn no_revenge_for_lower_tier_expired_or_insured_loss() {
        for (tier, insured, at) in [(1, false, 1980), (3, true, 1980), (3, false, 1900)] {
            let mut v = home(1);
            let mut t = home(0);
            set_pad(&mut v, 0, 42, 1000);
            v.pads[0].lifted = 1;
            let mut prior = Loss {
                tier,
                insured,
                at,
                ..Loss::default()
            };
            assert_eq!(
                deliver(
                    &mut room(),
                    &mut t,
                    0,
                    &mut v,
                    1,
                    0,
                    42,
                    0,
                    0,
                    2000,
                    &mut prior,
                    &mut Loss::default()
                )
                .unwrap(),
                0
            );
        }
    }

    #[test]
    fn sweep_grab_and_pair_specific_tag_boundaries() {
        use crate::safety::*;
        let mut a = avatar(0, BASES[0], 0);
        let mut r = room();
        tick_slot(&mut r, 500, 10).unwrap();
        sweep(&mut r, &mut a, &mut refs(&mut eight()), Pubkey::default(), 1200);
        assert!(mobile(&a, 619, 10).is_err());
        assert!(mobile(&a, 620, 10).is_ok());
        grab(&mut a, 620, 10).unwrap();
        assert!(grab(&mut a, 644, 10).is_err());
        grab(&mut a, 645, 10).unwrap();
        a.tag_slots[1] = 650;
        assert!(rehold(&a, 1, 1449, 10).is_err());
        assert!(rehold(&a, 2, 1449, 10).is_ok());
        assert!(rehold(&a, 1, 1450, 10).is_ok());
    }

    #[test]
    fn heavy_tick_splits_refill_then_credits_all_96_pads() {
        let mut r = room();
        let mut hs = eight();
        let mut av = crowd();
        let mut sc = sec();
        let mut m = mk();
        market::record(&mut m, 0, 10000, 1001, 1001);
        r.humans = 8;
        r.next_listing = 1001;
        for h in &mut hs {
            h.upgrades[2] = 2;
            for p in 0..12 {
                set_pad(h, p, 42, 950);
            }
            h.pads[0].lev = 10;
            h.pads[0].lev_entry = 10000;
            h.pads[0].lev_until = 1100;
        }
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sc, &m, 1001, false);
        assert_eq!(r.last_income, 1000);
        assert_eq!(r.next_listing, 1061);
        run_tick(&mut r, Pubkey::default(), &mut av, &mut refs(&mut hs), &mut sc, &m, 1001, false);
        assert!(hs.iter().all(|h| h.pile == rate(42) * 21));
    }

    #[test]
    #[ignore = "run explicitly with the devnet Market snapshot"]
    fn captured_market_tick_workload() {
        // A CPU sensitivity measurement, not a Solana CU counter. Optional public RPC snapshot.
        let path = std::env::var("CRASHO_BENCH_MARKET").expect("supply a real Market account");
        let bytes = std::fs::read(path).unwrap();
        let market: Market = bytemuck::pod_read_unaligned(&bytes[8..]);
        let now = market.ts[0];
        for phase in ["income", "refill", "rain_siren", "liquidations", "collision"] {
            for filled in [3, 12] {
                let mut times = Vec::new();
                for _ in 0..200 {
                    let mut r = room();
                    let mut av = crowd();
                    let mut hs = eight();
                    let mut sc = sec();
                    r.humans = 8;
                    r.ends_at = now + 80;
                    r.crash_at = now + 3;
                    r.last_income = now - 1;
                    r.next_listing = now + 9;
                    if phase == "refill" || phase == "collision" {
                        r.next_listing = now;
                    }
                    if phase == "rain_siren" || phase == "collision" {
                        r.rain_start = now - 4;
                        r.crash_at = now;
                    }
                    for (i, h) in hs.iter_mut().enumerate() {
                        h.upgrades[2] = 2;
                        h.cycle = 4;
                        for p in 0..filled {
                            set_pad(h, p, ((12 * i + p) % 64 + 1) as u8, now - 50);
                        }
                        let pad = &mut h.pads[0];
                        pad.creature = 42;
                        pad.lev = 10;
                        pad.lev_entry = market.px[0]
                            + if phase == "liquidations" || phase == "collision" {
                                market.px[0] / 10
                            } else {
                                0
                            };
                        pad.lev_until = now + 60;
                    }
                    let mut views = refs(&mut hs);
                    let t = std::time::Instant::now();
                    run_tick(&mut r, Pubkey::default(), &mut av, &mut views, &mut sc, &market, now, false);
                    times.push(t.elapsed().as_nanos());
                    if phase == "collision" {
                        assert_eq!(r.runaway_ids, 8);
                        assert_eq!(r.crashes, 1);
                        assert!(r.street.iter().any(|p| p.creature != 0));
                    }
                    std::hint::black_box((&r, &av, &hs));
                }
                times.sort();
                eprintln!("LOAD {phase} {filled} {} {}", times[99], times[189]);
            }
        }
    }

    #[test]
    fn solo_clocks_are_local_and_pvp_stays_intense() {
        let mut r = room();
        let mut h = home(1);
        h.shield_ms = PLAYER_SHIELD_MS;
        set_pad(&mut h, 0, 5, 900);
        let mut a = avatar(0, BASES[1], 1);
        assert!(start_hold(&r, &mut a, 0, 1, &mut h, 0, 1120, 10).is_err());
        r.mode = 1;
        assert!(start_hold(&r, &mut a, 0, 1, &mut h, 0, 1089, 10).is_err());
        start_hold(&r, &mut a, 0, 1, &mut h, 0, 1090, 11).unwrap();
        lift(&mut a, 0, &mut h, 1092).unwrap();
        assert_eq!(h.shield_ms, PLAYER_SHIELD_MS);
        assert_eq!(crash_interval(1, false, 0), 80);
        assert_eq!(crash_interval(1, true, 0), 48);
        assert_eq!(crash_interval(1, false, 7000), 48);
        assert_eq!(crash_interval(0, false, 0), 48);
    }

    #[test]
    fn juke_is_shared_bounded_and_preserves_bounties() {
        let mut a = avatar(0, BASES[1], 1);
        assert_eq!(juke_ms(&mut a, true, 1000), 0);
        a.carrying = 1;
        a.carry_from[0] = 2;
        a.carry_flags[0] = FLAG_BOUNTY;
        assert_eq!(juke_ms(&mut a, false, 200), 0);
        assert_eq!(juke_ms(&mut a, true, 2000), 130);
        let mut h = home(2);
        set_pad(&mut h, 0, 5, 900);
        (a.x, a.z) = BASES[2];
        start_hold(&room(), &mut a, 1, 2, &mut h, 0, 1200, 11).unwrap();
        lift(&mut a, 1, &mut h, 1202).unwrap();
        assert_eq!(take_carry(&mut a, 0).3 & FLAG_BOUNTY, 1);
        assert_eq!(juke_ms(&mut a, true, 1200), 1070);
        assert_eq!(juke_ms(&mut a, true, 500), 0);
        take_carry(&mut a, 0);
        assert_eq!(juke_state(&a), 0);
    }

    #[test]
    fn washed_bot_relists_a_real_grabbable_copy() {
        let mut r = room();
        let mut hs = eight();
        let mut a = avatar(2, (0, 0), 0);
        a.bot = true;
        a.carrying = 1;
        a.carry[0] = 9;
        sweep(&mut r, &mut a, &mut refs(&mut hs), Pubkey::default(), 1050);
        assert_eq!(a.carrying, 0);
        assert_eq!(listing_at(&r, 0).unwrap().0, 9);
        assert_eq!(r.swept[2], 1);
        // A stock refresh filled the street while the bot was carrying.
        for (k, listing) in r.street.iter_mut().enumerate() {
            *listing = Listing { creature: 1, socket: k as u8, listed_at: 1051, _pad: [0; 6] };
        }
        r.street[3].listed_at = 1050;
        assert!(relist(&mut r, 1, 1052));
        assert_eq!(r.street[3].listed_at, 1052);
        assert_eq!(r.street[3].socket, 3);
    }

    #[test]
    fn promotion_respects_claims_and_contracts() {
        let mut h = home(0);
        for i in 0..4 { set_pad(&mut h, i, 1, 700); }
        h.pads[0].claim = 3;
        h.pads[1].lev = 2;
        h.pads[2].insured_until = 1300;
        set_pad(&mut h, MAX_PADS, 32, 1100);
        assert_eq!(h.pads[3].creature, 32);
        assert_eq!(h.bench[0], 1);
        assert_eq!(h.pads[0].claim, 3);
        assert_eq!(economy::place_new(&mut h, 1, 1101), economy::Placed::Bench(1));
        assert_eq!(h.pads[3].creature, 32);
    }

    #[test]
    fn a_full_base_overflows_to_the_bench() {
        let mut h = home(0);
        for p in 0..4 {
            set_pad(&mut h, p, 1, 0);
        }
        assert_eq!(pick_spot(&h, 1, u8::MAX).unwrap(), MAX_PADS, "Bench slot 0");
        assert_eq!(set_pad(&mut h, MAX_PADS, 2, 0), 100, "a Bench delivery still reveals the face");
        assert_eq!(h.bench[0], 2);
        h.upgrades[2] = 1;
        assert!(pick_spot(&h, 1, u8::MAX).is_err(), "floor 2 has room: go there");
    }
}
