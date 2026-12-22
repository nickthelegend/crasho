//! The RoomSecret prefix stays readable. A variable tail holds the ordered draw
//! transcript under the same TEE permission. Only close_room publishes it on L1.
use crate::state::*;
use anchor_lang::prelude::*;

// Tagged header before the first seed. Catalog rows are encoded in ID order
// as tier:u8, coin:u8, rate:u32le, with no platform-specific struct padding.
pub fn header() -> Vec<u8> {
    let mut rows = Vec::with_capacity(384);
    for (tier, coin, rate) in crate::catalog::CREATURES {
        rows.extend([tier, coin]);
        rows.extend(rate.to_le_bytes());
    }
    let mut header = vec![0xff, 6]; // Independent species draws and wider Insider range.
    header.extend(solana_sha256_hasher::hash(&rows).to_bytes());
    header
}

/// The rules version in a transcript's header, or 0 for an older transcript without one. Rooms from version 5 on
/// store the VRF tie order and bind the drop to its grabs, so always compare with `>=`.
pub fn version(secret: &[u8]) -> u8 {
    match secret.get(SECRET_SPACE + 2..SECRET_SPACE + 4) {
        Some([0xff, v]) => *v,
        _ => 0,
    }
}

// Per minute: one 88-byte refresh, two sirens and two callbacks, plus opening.
// Sirens normally have a 48 s minimum interval. An extra Mega needs a 300 s cooldown.
pub fn space(seconds: u32) -> usize {
    (SECRET_SPACE + 2 + 34 + 160 + seconds.div_ceil(60) as usize * 310).min(10240)
}

#[derive(Default)]
pub struct Changes {
    pub dirty: u8,
    pub draws: Vec<u8>,
}

impl Changes {
    pub fn touch(&mut self, a: &Avatar) {
        self.dirty |= 1 << a.seat;
    }

    pub fn siren(&mut self, mega: bool, s: &RoomSecret) {
        self.draws.push(if mega { 2 } else { 1 });
        if mega {
            self.draws.extend([s.vault, s.vault_socket]);
        }
    }

    // Window end, accepted close, signed price change and realized volatility.
    // A gap uses explicit sentinels, never a synthetic flat return.
    pub fn sample(&mut self, m: &Market, now: i64, seconds: i64) {
        use crate::market::{sol_at,sol_head};
        let head=sol_head(m,now).unwrap_or(0);
        let px=sol_at(m,head).unwrap_or(0);
        let old=sol_at(m,head-seconds);
        let bp=old.filter(|_|(0..seconds).all(|k|sol_at(m,head-k).is_some())).map(|old|
            (((px as i128-old as i128)*10000)/old as i128).clamp(-10000,i32::MAX as i128) as i32
        ).unwrap_or(i32::MIN);
        self.draws.extend((head as u32).to_le_bytes());
        self.draws.extend(px.to_le_bytes());
        self.draws.extend(bp.to_le_bytes());
        // One contiguous witness per decision. Zero is a gap (record rejects
        // zero prices). The digest in the private transcript binds the public
        // Tick log even if its index or a mirror returns substituted closes.
        let span=if seconds==30 {60} else {300};
        let mut window=Vec::with_capacity(4+8*(span+1));
        window.extend((head as u32).to_le_bytes());
        for i in (0..=span).rev(){
            window.extend(sol_at(m,head-i as i64).unwrap_or(0).to_le_bytes());
        }
        self.draws.extend(solana_sha256_hasher::hash(&window).to_bytes());
        anchor_lang::solana_program::log::sol_log_data(&[b"crasho-sol-v4",&window]);
    }

    pub fn listing(&mut self, mode: u8, mega: bool, r: &Room, s: &RoomSecret) {
        self.draws.push(8 + mode + 4 * mega as u8);
        self.draws.extend(r.street.iter().map(|l| l.creature));
        self.draws.extend(r.street.iter().map(|l| l.socket));
        self.draws.extend([s.vault, s.vault_socket, s.insider]);
        for v in [s.insider_x, s.insider_z] {
            self.draws
                .extend((if s.insider == 0 { 0 } else { v as i16 }).to_le_bytes());
        }
    }
}

pub fn append(secret: &AccountInfo, record: &[u8]) -> Result<()> {
    if record.is_empty() {
        return Ok(());
    }
    let mut data = secret.try_borrow_mut_data()?;
    let tail = &mut data[SECRET_SPACE..];
    if !tail.is_empty() {
        write(tail, record);
    }
    Ok(())
}

fn write(tail: &mut [u8], record: &[u8]) {
    let n = u16::from_le_bytes([tail[0], tail[1]]) as usize;
    let end = n + record.len();
    // Do not wedge a crank or publish a partial transcript as a complete one.
    if end > tail.len() - 2 {
        tail[..2].copy_from_slice(&u16::MAX.to_le_bytes());
        return;
    }
    tail[2 + n..2 + end].copy_from_slice(record);
    tail[..2].copy_from_slice(&(end as u16).to_le_bytes());
}

/// If a long match would overflow Solana's log budget, keep its committed PDA instead.
pub fn publish(secret: &AccountInfo) -> Result<bool> {
    let data = secret.try_borrow_data()?;
    if data.len() < SECRET_SPACE + 2 {
        return Ok(false);
    }
    let n = u16::from_le_bytes([data[SECRET_SPACE], data[SECRET_SPACE + 1]]) as usize;
    if n > 6000 {
        return Ok(true);
    }
    if n != 0 {
        anchor_lang::solana_program::log::sol_log_data(&[b"crasho-v1", &data[..SECRET_SPACE + 2 + n]]);
    }
    Ok(false)
}

#[cfg(test)]
mod tests {
    use super::*;
    use anchor_lang::Discriminator;
    #[test]
    fn current_rooms_keep_the_vrf_tie_order() {
        let mut data = vec![0u8; SECRET_SPACE + 2 + 64];
        assert_eq!(version(&data), 0, "no transcript yet");
        write(&mut data[SECRET_SPACE..], &header());
        assert!(version(&data) >= 5, "start_room stores tie ranks from version 5 on");
        assert_eq!(version(&data[..SECRET_SPACE + 3]), 0, "a cut header has no version");
    }
    #[test]
    fn shared_draw_fixture() {
        use crate::game::{refresh_listings, stock_whale, SecretRng};
        let mut r: Room = bytemuck::Zeroable::zeroed();
        let mut s: RoomSecret = bytemuck::Zeroable::zeroed();
        let mut changes = Changes::default();
        changes.draws.extend(header());
        changes.draws.extend([4, 0]); // No bot starters.
        changes.draws.extend([0; 32]);
        let market: Box<Market> = Box::new(bytemuck::Zeroable::zeroed());
        for (i, mode) in [0, 1, 2, 0, 2, 0, 0, 0].into_iter().enumerate() {
            let random = [i as u8 + 7; 32];
            changes.draws.push(0);
            changes.draws.extend(random);
            s.seed = solana_sha256_hasher::hashv(&[&s.seed, &random]).to_bytes();
            let roll = SecretRng::new(&mut s).below(100);
            let mega = i % 2 == 1;
            if mega {
                changes.draws.push(7);
                changes.sample(&market, 1000, 300);
                stock_whale(&mut r, &mut s);
            }
            changes.siren(mega, &s);
            changes.draws.push(3);
            changes.sample(&market, 1000, 30);
            changes.draws.extend(u16::MAX.to_le_bytes());
            changes.draws.extend([roll as u8, crate::logic::wave_kind_for(0, mega, roll), r.mode]);
            r.dump_bonus = (mode == 1) as u8;
            r.crash_mega = mega as u8;
            refresh_listings(&mut r, &mut s, Pubkey::default(), 1000, mode == 2);
            changes.listing(mode, mega, &r, &s);
        }
        let mut bytes = Vec::from(RoomSecret::DISCRIMINATOR);
        bytes.extend(bytemuck::bytes_of(&s));
        bytes.extend((changes.draws.len() as u16).to_le_bytes());
        bytes.extend(changes.draws);
        let hex = bytes.iter().map(|b| format!("{b:02x}")).collect::<String>();
        assert_eq!(hex, include_str!("../../../sdk/bench/replay-v1.hex").trim());
    }

    #[test]
    fn ordered_receipt_and_overflow() {
        assert!(space(3600) <= 10240);
        let mut tail = [0; 6];
        write(&mut tail, &[1]);
        write(&mut tail, &[2, 54, 92]);
        assert_eq!(tail, [4, 0, 1, 2, 54, 92]);
        write(&mut tail, &[1]);
        assert_eq!(&tail[..2], &[255, 255]);
    }
}
