//! Shared, clock-explicit guards used by the account handlers and the crank.
use super::*;

/// A delayed Bell or host recovery never extends play. Callbacks may still land inventory.
pub fn playing(r: &Room, now: i64) -> Result<()> {
    require!(r.status == room_status::LIVE && r.winner != 255 && now < r.ends_at, CrashoError::WrongStatus);
    Ok(())
}

#[test]
fn one_closing_instant_including_late_bell_and_recovery() {
    use bytemuck::Zeroable;
    let mut r = Room::zeroed();
    r.ends_at = 400;
    r.status = room_status::LIVE;
    assert!(playing(&r, 399).is_ok());
    for now in [400, 401, 400 + END_GRACE_SECS, 400 + RECOVER_AFTER] {
        assert!(playing(&r, now).is_err());
        assert!(bell_due(r.status, now, r.ends_at).unwrap());
    }
    r.status = room_status::ENDED;
    assert!(playing(&r, 399).is_err());
}

pub fn session(owner: &Pubkey, signer: &Pubkey, key: &Pubkey, t: &SessionTokenV2, now: i64) -> Result<()> {
    let expected = Pubkey::find_program_address(
        &[
            SessionTokenV2::SEED_PREFIX.as_bytes(),
            crate::ID.as_ref(),
            signer.as_ref(),
            owner.as_ref(),
        ],
        &session_keys::ID,
    )
    .0;
    require!(
        *key == expected
            && t.authority == *owner
            && t.target_program == crate::ID
            && t.session_signer == *signer
            && now < t.valid_until,
        CrashoError::NotYourSeat
    );
    Ok(())
}

pub fn release_clock(clock: Option<(u8, i64, i64)>, now: i64) -> Result<()> {
    let (status, created, end) = clock.ok_or(CrashoError::WrongStatus)?;
    let since = if status <= room_status::SEEDED { created } else { end };
    require!(
        status <= room_status::SETTLED && status != room_status::LIVE
            && (status >= room_status::ENDED || since > 0)
            && game::can_release(status, since, now),
        CrashoError::NotOver
    );
    Ok(())
}

// A bound Home needs the room clock to escape. Never close its only proof.
// A different binding is OK: the owner may have rescued and requeued already.
pub fn detached(owner: &Pubkey, data: &[u8], room: &Pubkey) -> Result<()> {
    require!(
        (*owner == crate::ID || *owner == DELEGATION_PROGRAM_ID)
            && data.len() == HOME_SPACE
            && data[..8] == *Home::DISCRIMINATOR,
        CrashoError::WrongHome
    );
    let at = 8 + core::mem::offset_of!(Home, in_room);
    require!(data[at..at + 32] != room.to_bytes(), CrashoError::HomeBusy);
    Ok(())
}

pub fn abort(r: &mut Room) -> Result<()> {
    require!(
        matches!(r.status, room_status::OPEN | room_status::SEEDED) && r.started == 0,
        CrashoError::WrongStatus
    );
    r.status = room_status::SETTLED;
    r.vrf_pending = 0;
    Ok(())
}

// While delegated, last_settled anchors the previous tick. Negative deadlines
// store seconds remaining at rest. One position per Home, _pad[4] = paused.
pub fn pause_send(h: &mut Home) {
    let last = h.last_settled;
    for p in &mut h.pads {
        if p.lev == 0 { continue; }
        if p.lev_entry == 0 {
            // An unfilled order has no entry, never fill it in another room.
            p.lev = 0;
            p.lev_until = 0;
        } else if p.lev_until > 0 {
            p.lev_until = -(p.lev_until - last).clamp(1, 120);
        }
    }
    if h.send_ready > 0 {
        h.send_ready = -(h.send_ready - last).clamp(0, game::SEND_IT_COOLDOWN);
    }
    h._pad[4] = 1;
}

pub fn observe(h: &mut Home, now: i64) {
    if h.send_ready < 0 { h.send_ready = now - h.send_ready; }
    let last = h.last_settled;
    h.last_settled = now;
    for p in &mut h.pads {
        if p.lev == 0 || p.lev_entry == 0 { continue; }
        if p.lev_until < 0 {
            p.lev_until = now - p.lev_until;
        } else if last > 0 && (h._pad[4] == 1 || now > last + 1) {
            p.lev_until += (now - last).max(0);
        }
    }
    h._pad[4] = if last > 0 && now == last + 1 && h._pad[4] != 1 { 2 } else { 0 };
}

pub fn reset(h: &mut Home, now: i64) {
    pause_send(h);
    for p in &mut h.pads {
        p.claim = 0;
        if p.lifted != 0 {
            p.lifted = 0;
            p.placed_at = now;
        }
    }
    match h.vrf_kind {
        1 => {
            // Old pending swaps have no fee journal. The output can still be recovered.
            h.cash = h
                .cash
                .saturating_add(u32::from_le_bytes(h._pad[..4].try_into().unwrap()) as u64);
            if let Some(id) = tier_members(h.swap_tier).min_by_key(|&id| rate(id)) {
                land(h, id, now);
                economy::discover(h, id);
            }
        }
        2 => h.airdrop_next = h.active_s as i64,
        _ => {}
    }
    h._pad[..4].fill(0);
    h.vrf_kind = 0;
    h.swap_tier = 0;
}

pub fn release(h: &mut Home, now: i64) {
    reset(h, now);
    h.in_room = Pubkey::default();
    h.last_settled = now;
}

pub fn cancel(r: &Room, seat: usize, home: &Pubkey) -> Result<()> {
    require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
    check_home(r, seat, home)
}

// lev_entry == 0 encodes pending. Until the fill, lev_until-120 is the immutable
// arm timestamp. Include a slightly future-dated cached quote in the exclusion.
pub fn arm(p: &mut Pad, lev: u8, now: i64, cached_ts: i64) {
    p.lev_entry = 0;
    p.lev = lev;
    p.lev_until = now.max(cached_ts) + 120;
}
pub fn fill(p: &mut Pad, price: u64, ts: i64, now: i64) -> bool {
    if p.lev_entry == 0 && now >= p.lev_until {
        p.lev = 0;
        p.lev_until = 0;
        return false;
    }
    if p.lev != 0 && p.lev_entry == 0 && price > 0 && ts > p.lev_until - 120 && market::fresh(ts, now) {
        p.lev_entry = price;
        p.lev_until = now + 120;
        return true;
    }
    false
}
pub fn can_liquidate(p: &Pad, now: i64) -> bool {
    p.creature != 0 && p.lifted == 0 && p.lev != 0 && p.lev_entry > 0 && (p.lev_until < 0 || now <= p.lev_until)
}

fn elapsed(previous: u64, now: u64, ms: u64, duration: u64) -> bool {
    previous == 0 || now.saturating_sub(previous).saturating_mul(ms) >= duration
}
pub fn mobile(a: &Avatar, slot: u64, ms: u64) -> Result<()> {
    require!(elapsed(a.swept_slot, slot, ms, 1200), CrashoError::SweptStun);
    Ok(())
}
pub fn grab(a: &mut Avatar, slot: u64, ms: u64) -> Result<()> {
    mobile(a, slot, ms)?;
    require!(elapsed(a.grabbed_slot, slot, ms, 250), CrashoError::GrabCooldown);
    a.grabbed_slot = slot;
    Ok(())
}
pub fn rehold(a: &Avatar, victim: usize, slot: u64, ms: u64) -> Result<()> {
    mobile(a, slot, ms)?;
    require!(
        victim < SEATS && elapsed(a.tag_slots[victim], slot, ms, 8000),
        CrashoError::Rehold
    );
    Ok(())
}
pub fn last_slot(r: &Room) -> u64 {
    let mut raw = [0; 8];
    raw[..6].copy_from_slice(&r.last_tick_slot);
    u64::from_le_bytes(raw)
}
/// Ok(true): a fresh tick, recorded. Ok(false): a scheduler re-run inside the same tick period (Hydra re-executes an
/// iteration with backoff), which changes nothing and succeeds so the crank stops retrying it.
pub fn tick_slot(r: &mut Room, slot: u64, ms: u16) -> Result<bool> {
    let last = last_slot(r);
    let period = TICK_MILLIS.div_ceil(ms.max(1) as u64);
    require!(slot < (1 << 48), CrashoError::ReplayedTick);
    if slot < last + period - period / 5 {
        return Ok(false);
    }
    r.last_tick_slot.copy_from_slice(&slot.to_le_bytes()[..6]);
    Ok(true)
}

pub fn week(key: Pubkey, n: u64, end: i64) -> Result<()> {
    let expected = Pubkey::find_program_address(&[WEEK_SEED, &n.to_le_bytes()], &crate::ID).0;
    require!(key == expected && n == week_of(end), CrashoError::WrongWeek);
    Ok(())
}

pub fn settlement(host: Pubkey, validator: Pubkey, top: &Instruction, depth: usize) -> Result<()> {
    let authorized = top.accounts.iter().any(|m| {
        m.is_signer
            && ((depth == 1 && top.program_id == crate::ID && m.pubkey == host)
                || (depth == 2 && top.program_id == DELEGATION_PROGRAM_ID && m.pubkey == validator))
    });
    require!(authorized, CrashoError::Unauthorized);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use bytemuck::Zeroable;

    #[test]
    fn owner_signature_or_exact_unexpired_program_session() {
        let owner = Pubkey::new_unique();
        let signer = Pubkey::new_unique();
        assert!(authorize_owner(&owner, &owner, &None).is_ok());
        assert!(authorize_owner(&owner, &signer, &None).is_err());
        let token = SessionTokenV2 {
            authority: owner,
            target_program: crate::ID,
            session_signer: signer,
            fee_payer: Pubkey::new_unique(),
            valid_until: 200,
        };
        let (key, _) = Pubkey::find_program_address(
            &[b"session_token_v2", crate::ID.as_ref(), signer.as_ref(), owner.as_ref()],
            &session_keys::ID,
        );
        assert!(session(&owner, &signer, &key, &token, 199).is_ok());
        assert!(session(&owner, &signer, &key, &token, 200).is_err());
        assert!(session(&signer, &owner, &key, &token, 100).is_err());
        assert!(session(&owner, &signer, &owner, &token, 100).is_err());
        assert!(session(
            &owner,
            &signer,
            &key,
            &SessionTokenV2 {
                target_program: owner,
                ..token
            },
            100
        )
        .is_err());
    }

    #[test]
    fn release_requires_proven_terminal_or_elapsed_room_clock() {
        use room_status::*;
        assert!(release_clock(None, i64::MAX).is_err());
        for s in [OPEN, SEEDED, LIVE] {
            let since = if s == LIVE { 500 } else { 100 };
            assert!(release_clock(Some((s, 100, 500)), since + 599).is_err());
            assert_eq!(release_clock(Some((s, 100, 500)), since + 600).is_ok(), s != LIVE);
        }
        for s in [ENDED, SETTLED] {
            assert!(release_clock(Some((s, 100, 500)), 500).is_ok());
        }
        assert!(release_clock(Some((LIVE, 100, 0)), 99999).is_err());
        let mut h = Home::zeroed();
        h.in_room = Pubkey::new_unique();
        h.pads[3].lifted = 1;
        h.pads[5].claim = 2;
        release(&mut h, 200);
        assert_eq!(h.in_room, Pubkey::default());
        assert_eq!((h.pads[3].lifted, h.pads[3].placed_at, h.pads[5].claim), (0, 200, 0));
    }

    #[test]
    fn lost_callbacks_are_compensated_exactly_once() {
        let mut h = Home::zeroed();
        h.vrf_kind = 1;
        h.swap_tier = 2;
        h._pad[..4].copy_from_slice(&745u32.to_le_bytes());
        release(&mut h, 150);
        reset(&mut h, 160);
        assert_eq!(h.cash, 745);
        assert_eq!(h.vrf_kind, 0);
        assert_eq!(tier(h.pads[0].creature), 2);
        assert_eq!(rate(h.pads[0].creature), tier_members(2).map(rate).min().unwrap());
        assert_eq!(h.pads[1].creature, 0);
        h.vrf_kind = 2;
        h.active_s = 130;
        h.airdrop_next = 300;
        reset(&mut h, 170);
        assert!(economy::airdrop_due(&h));
        assert_eq!((h.vrf_kind, h.airdrops), (0, 0));
    }

    #[test]
    fn closure_never_removes_a_bound_homes_clock() {
        let room = Pubkey::new_unique();
        let mut data = vec![0; HOME_SPACE];
        assert!(detached(&crate::ID, &data, &room).is_err());
        data[..8].copy_from_slice(Home::DISCRIMINATOR);
        assert!(detached(&crate::ID, &data, &room).is_ok());
        let at = 8 + core::mem::offset_of!(Home, in_room);
        data[at..at + 32].copy_from_slice(room.as_ref());
        for owner in [crate::ID, DELEGATION_PROGRAM_ID] {
            assert!(detached(&owner, &data, &room).is_err());
            assert!(detached(&owner, &data, &Pubkey::new_unique()).is_ok());
        }
    }

    #[test]
    fn base_abort_only_before_play() {
        for status in 0..=4 {
            let mut r = Room::zeroed();
            r.status = status;
            r.vrf_pending = 1;
            assert_eq!(abort(&mut r).is_ok(), status <= 1);
            if status <= 1 {
                assert_eq!((r.status, r.vrf_pending), (room_status::SETTLED, 0));
            }
            assert!(abort(&mut r).is_err());
        }
    }

    #[test]
    fn season_and_settlement_authority_are_mandatory() {
        let end = 1797650269;
        let n = week_of(end);
        let key = Pubkey::find_program_address(&[WEEK_SEED, &n.to_le_bytes()], &crate::ID).0;
        assert!(week(key, n, end).is_ok());
        assert!(week(key, n, end + 604800).is_err());
        assert!(week(key, n + 1, end).is_err());
        assert!(week(Pubkey::default(), n, end).is_err());
        let host = Pubkey::new_unique();
        let validator = Pubkey::new_unique();
        let mut ix = Instruction {
            program_id: crate::ID,
            accounts: vec![AccountMeta::new_readonly(host, true)],
            data: vec![],
        };
        assert!(settlement(host, validator, &ix, 1).is_ok());
        ix.accounts[0].is_signer = false;
        assert!(settlement(host, validator, &ix, 1).is_err());
        ix.accounts[0] = AccountMeta::new(validator, true);
        assert!(settlement(host, validator, &ix, 1).is_err());
        ix.program_id = DELEGATION_PROGRAM_ID;
        assert!(settlement(host, validator, &ix, 2).is_ok());
        assert!(settlement(host, validator, &ix, 3).is_err());
    }

    #[test]
    fn tick_locks_and_replay_guard() {
        let keys: Vec<_> = (0..28).map(|_| Pubkey::new_unique()).collect();
        let metas = tick_metas(&keys);
        for (i, m) in metas.iter().enumerate() {
            assert_eq!(m.is_writable, matches!(i, 0 | 2 | 4 | 6 | 12..));
        }
        let mut r = Room::zeroed();
        assert!(tick_slot(&mut r, 50_001, 10).unwrap());
        assert!(!tick_slot(&mut r, 50_001, 10).unwrap());
        assert_eq!(last_slot(&r), 50_001);
        assert!(!tick_slot(&mut r, 50_040, 10).unwrap());
        assert!(tick_slot(&mut r, 1 << 48, 10).is_err());
        tick_slot(&mut r, 50_041, 10).unwrap();
        assert_eq!(last_slot(&r), 50_041);
    }

    #[test]
    fn phase_49_accepts_the_next_crank_even_after_a_late_tick() {
        let mut r = Room::zeroed();
        tick_slot(&mut r, 50_050, 10).unwrap();
        for n in 1..=600 {
            let slot = 50_049 + n * 50;
            assert!(tick_slot(&mut r, slot, 10).unwrap());
            assert!(!tick_slot(&mut r, slot + 1, 10).unwrap());
        }
    }

    #[test]
    fn send_it_release_and_two_room_gap() {
        let mut h = Home::zeroed();
        h.pads[0] = Pad { creature: 1, lev: 2, lev_entry: 100, lev_until: 220, ..Default::default() };
        h.last_settled = 175;
        h.send_ready = 190;
        release(&mut h, 500);
        assert_eq!((h.pads[0].lev_until, h.send_ready), (-45,-15));
        reset(&mut h, 900);
        observe(&mut h, 1000);
        assert_eq!((h.pads[0].lev_until, h.send_ready), (1045,1015));
        observe(&mut h, 1020);
        assert_eq!(h.pads[0].lev_until, 1065);
    }

    #[test]
    fn send_it_ignores_cached_samples_and_checks_final_price() {
        let mut p = Pad {
            creature: 1,
            ..Pad::default()
        };
        arm(&mut p, 10, 100, 101);
        assert!(!fill(&mut p, 1_000, 101, 101));
        assert!(!can_liquidate(&p, 101));
        assert!(fill(&mut p, 900, 102, 102));
        assert!(!fill(&mut p, 800, 103, 103));
        assert_eq!((p.lev_entry, p.lev_until), (900, 222));
        assert!(can_liquidate(&p, 221));
        assert!(can_liquidate(&p, 222));
        arm(&mut p, 2, 300, 300);
        assert!(!fill(&mut p, 0, 0, 420));
        assert_eq!(p.lev, 0);
    }

    #[test]
    fn cancel_checks_status_and_own_home() {
        let mut r = Room::zeroed();
        let key = Pubkey::new_unique();
        r.homes[2] = key;
        assert!(cancel(&r, 2, &key).is_err());
        r.status = room_status::LIVE;
        assert!(cancel(&r, 1, &key).is_err());
        assert!(cancel(&r, 2, &key).is_ok());
    }

    #[test]
    fn account_size_fences() {
        let sizes = [
            HOME_SPACE,
            8 + Profile::INIT_SPACE,
            WEEK_SPACE,
            8 + Config::INIT_SPACE,
            8 + Keeper::INIT_SPACE,
            MARKET_SPACE,
        ];
        println!(
            "persistent bytes {:?}, Room {}, Avatar {}",
            sizes,
            ROOM_SPACE,
            8 + Avatar::INIT_SPACE
        );
        assert_eq!(sizes, [912, 93, 1088, 224, 25, 9312]);
        assert_eq!(ROOM_SPACE, 2160);
        assert_eq!(core::mem::offset_of!(Room, last_tick_slot), 2145);
        assert_eq!(core::mem::offset_of!(Room, reseed_due), 2151);
        let mut room = Room::zeroed();
        room.reseed_due = 1;
        tick_slot(&mut room, (1 << 48) - 1, 10).unwrap();
        assert_eq!(last_slot(&room), (1 << 48) - 1);
        assert_eq!(room.reseed_due, 1);
        assert!(tick_slot(&mut room, 1 << 48, 10).is_err());
    }
}
