//! Permanent Home journal. These are the 36 existing alignment bytes in Pad[12],
//! owned by the Home, never by the item. Replacing an item preserves its bytes.
use crate::{catalog::CREATURES, economy, error::CrashoError, state::*};
use anchor_lang::{
    prelude::*,
    solana_program::instruction::{AccountMeta, Instruction},
};
pub const CORE: Pubkey = pubkey!("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");
pub const BOT_LIMIT: u32 = 3;
pub const VERSION: u8 = 1;
include!("catalog_v1.rs");
impl Home {
    pub fn replace(&mut self, i: usize, mut p: Pad) {
        p._pad = self.pads[i]._pad;
        self.pads[i] = p;
    }
    pub(crate) fn word(&self, index: usize) -> u32 {
        u32::from_le_bytes(core::array::from_fn(|i| {
            let k = index * 4 + i;
            self.pads[k / 3]._pad[k % 3]
        }))
    }
    fn write(&mut self, index: usize, v: u32) {
        for (i, b) in v.to_le_bytes().into_iter().enumerate() {
            let k = index * 4 + i;
            self.pads[k / 3]._pad[k % 3] = b
        }
    }
    // 0..23: three recent counterparties. A collision can only deny a reward.
    // 24..27: if the journal fills, deny all insurance through the evicted expiry.
    fn tag(owner: Pubkey) -> u32 {
        u32::from_le_bytes(
            solana_sha256_hasher::hashv(&[owner.as_ref()]).to_bytes()[..4]
                .try_into()
                .unwrap(),
        )
    }
    pub fn reverse(&self, other: Pubkey, now: i64) -> bool {
        let tag = Self::tag(other);
        (self.word(6) != 0 && self.word(6) as i64 >= now)
            || (0..3).any(|i| {
                self.word(i * 2) != 0
                    && self.word(i * 2) as i64 >= now
                    && self.word(i * 2 + 1) == tag
            })
    }
    pub fn record_loss(&mut self, other: Pubkey, now: i64) {
        let tag = Self::tag(other);
        let idx = (0..3)
            .find(|i| self.word(i * 2 + 1) == tag)
            .unwrap_or_else(|| (0..3).min_by_key(|i| self.word(i * 2)).unwrap());
        if self.word(idx * 2 + 1) != tag {
            self.write(6, self.word(6).max(self.word(idx * 2)))
        }
        self.write(
            idx * 2,
            now.saturating_add(economy::INSURE_SECS)
                .clamp(0, u32::MAX as i64) as u32,
        );
        self.write(idx * 2 + 1, tag);
    }
    // 28..31: UTC day and number of confirmed bot deliveries. 32..35: Core mint sequence.
    pub fn bot_count(&self, now: i64) -> u32 {
        let raw = self.word(7);
        if raw >> 8 == (now / 86400) as u32 {
            raw & 255
        } else {
            0
        }
    }
    pub fn check_bot_quota(&self, a: &Avatar, bots: u8, now: i64) -> Result<()> {
        let reserved = a.carry_from[..a.carrying as usize]
            .iter()
            .filter(|&&s| s > 0 && bots & (1 << (s - 1)) != 0)
            .count();
        require!(
            self.bot_count(now) + (reserved as u32) < BOT_LIMIT,
            CrashoError::BotQuota
        );
        Ok(())
    }
    pub fn bank_bot(&mut self, now: i64) -> Result<()> {
        let n = self.bot_count(now);
        require!(n < BOT_LIMIT, CrashoError::BotQuota);
        self.write(7, ((now / 86400) as u32) << 8 | (n + 1));
        Ok(())
    }
    pub fn consume_owned(
        &mut self,
        owner: Pubkey,
        src: u8,
        id: u8,
        seq: u32,
        now: i64,
    ) -> Result<()> {
        require!(
            self.owner == owner && self.bot == 0,
            CrashoError::Unauthorized
        );
        require!(self.in_room == Pubkey::default(), CrashoError::HomeBusy);
        require!(
            seq == self.word(8) && seq < u32::MAX,
            CrashoError::ClaimUnavailable
        );
        // Match mature_home when the clock elapsed between games.
        economy::mature(self, now).for_each(drop);
        require!(
            (1..=64).contains(&id) && economy::settled(self, src as usize, now) == Some((id, true)),
            CrashoError::ClaimUnavailable
        );
        economy::take(self, src as usize);
        self.write(8, seq + 1);
        Ok(())
    }
}
pub const COLLECTION: &[u8] = b"collection";
const TIERS: [&str; 8] = [
    "Common",
    "Rare",
    "Epic",
    "Legendary",
    "Mythic",
    "Whale",
    "Insider",
    "Genesis",
];
const COINS: [&str; 33] = [
    "SOL", "BTC", "ETH", "AAPL", "AAVE", "ADA", "AVAX", "BNB", "BONK", "DOGE", "ENA", "FARTCOIN",
    "HYPE", "JUP", "LINK", "LTC", "NEAR", "NVDA", "ONDO", "PENGU", "PEPE", "RENDER", "SHIB", "SUI",
    "TAO", "TSLA", "UNI", "USELESS", "WIF", "XAG", "XAU", "XRP", "ZEC",
];

fn string(data: &mut Vec<u8>, value: &str) {
    data.extend_from_slice(&(value.len() as u32).to_le_bytes());
    data.extend_from_slice(value.as_bytes());
}

fn read(key: Pubkey) -> AccountMeta {
    AccountMeta::new_readonly(key, false)
}

pub fn create_collection(collection: Pubkey, payer: Pubkey) -> Instruction {
    let mut data = vec![1]; // Core CreateCollectionV1
    string(&mut data, "CRASHO");
    string(
        &mut data,
        "https://crasho.vercel.app/owned/v1/collection.json",
    );
    data.push(0);
    Instruction {
        program_id: CORE,
        data,
        accounts: vec![
            AccountMeta::new(collection, true),
            read(collection),
            AccountMeta::new(payer, true),
            read(anchor_lang::system_program::ID),
        ],
    }
}

fn metadata(id: u8) -> Vec<u8> {
    let mut data = Vec::new();
    string(&mut data, NAMES[id as usize - 1]);
    string(
        &mut data,
        &format!("https://crasho.vercel.app/owned/v{}/{}.json", VERSION, id),
    );
    data
}

// Core CreateV1 with AccountState and one collection-managed Attributes plugin.
// Core's program ID is the sentinel for absent optional accounts.
pub fn create(
    asset: Pubkey,
    owner: Pubkey,
    payer: Pubkey,
    collection: Pubkey,
    id: u8,
) -> Instruction {
    let mut data = vec![0, 0];
    data.extend(metadata(id));
    data.extend_from_slice(&[1, 1, 0, 0, 0, 6, 5, 0, 0, 0]); // Some(vec![Attributes { five pairs }])
    let (tier, coin, rate) = CREATURES[id as usize - 1];
    for (k, v) in [
        ("catalog", "v1"),
        ("id", &id.to_string()),
        ("tier", TIERS[tier as usize]),
        ("coin", COINS[coin as usize]),
        ("rate", &rate.to_string()),
    ] {
        string(&mut data, k);
        string(&mut data, v);
    }
    data.push(0); // default plugin authority
    Instruction {
        program_id: CORE,
        data,
        accounts: vec![
            AccountMeta::new(asset, true),
            AccountMeta::new(collection, false),
            AccountMeta::new_readonly(collection, true),
            AccountMeta::new(payer, true),
            read(owner),
            read(CORE),
            read(anchor_lang::system_program::ID),
            read(CORE),
        ],
    }
}
// A vault is scoped to the importing Home. Core verifies collection membership
// and resets owner-managed delegates on each transfer. Only CRASHO can issue
// collection assets, and the canonical v1 name and URI must both match the ID.
pub const VAULT: &[u8] = b"owned-vault";

pub fn validate_asset(data: &[u8], holder: Pubkey, collection: Pubkey, id: u8) -> Result<()> {
    // BaseAssetV1 key, owner, UpdateAuthority::Collection, name, uri.
    require!(
        (1..=64).contains(&id)
            && data.len() >= 66
            && data[0] == 1
            && data[1..33] == holder.to_bytes()
            && data[33] == 2
            && data[34..66] == collection.to_bytes()
            && data[66..].starts_with(&metadata(id)),
        CrashoError::ClaimUnavailable
    );
    Ok(())
}

pub fn store_owned(h: &mut Home, owner: Pubkey, id: u8, cold: bool) -> Result<()> {
    require!(h.owner == owner && h.bot == 0, CrashoError::Unauthorized);
    require!(h.in_room == Pubkey::default(), CrashoError::HomeBusy);
    require!((1..=64).contains(&id), CrashoError::ClaimUnavailable);
    let slots: &mut [u8] = if cold { &mut h.cold } else { &mut h.bench };
    *slots
        .iter_mut()
        .find(|s| **s == 0)
        .ok_or(CrashoError::BaseFull)? = id | economy::OWNED_BIT;
    Ok(())
}

pub fn transfer(
    asset: Pubkey,
    collection: Pubkey,
    payer: Pubkey,
    from: Pubkey,
    to: Pubkey,
) -> Instruction {
    Instruction {
        program_id: CORE,
        data: vec![14, 0], // TransferV1, uncompressed
        accounts: vec![
            AccountMeta::new(asset, false),
            read(collection),
            AccountMeta::new(payer, true),
            AccountMeta::new_readonly(from, true),
            read(to),
            read(anchor_lang::system_program::ID),
            read(CORE),
        ],
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zero_devnet_journal_has_no_history_and_preserves_every_offset() {
        use core::mem::{offset_of, size_of};
        macro_rules! offsets {
            ($ty:ty, $($field:ident = $offset:literal),+ $(,)?) => {
                $(assert_eq!(offset_of!($ty, $field), $offset, stringify!($field));)+
            };
        }
        // Offsets in the deployed repr(C) payload, excluding the Anchor discriminator.
        assert_eq!(HOME_SPACE, 912);
        assert_eq!(size_of::<Pad>(), 48);
        offsets!(
            Pad,
            placed_at = 0,
            held_since = 8,
            lev_until = 16,
            lev_entry = 24,
            creature = 32,
            lev = 33,
            lifted = 34,
            claim = 35,
            owned = 36,
            _pad = 37,
            insured_until = 40
        );
        offsets!(
            Home,
            owner = 0,
            in_room = 32,
            cash = 64,
            pile = 72,
            earned = 80,
            season_points = 88,
            collect_rem = 96,
            discovered = 104,
            lock_until = 112,
            lock_ready = 120,
            robbed_at = 128,
            last_settled = 136,
            airdrop_next = 144,
            send_ready = 152,
            pads = 160,
            times_yoinked = 736,
            shield_ms = 864,
            active_s = 868,
            cycle = 872,
            airdrops = 874,
            upgrades = 876,
            bench = 880,
            cold = 888,
            robbed_by = 890,
            seat = 891,
            bot = 892,
            bump = 893,
            vrf_kind = 894,
            swap_tier = 895,
            cold_scored = 896,
            insured_scored = 897,
            collection_done = 898,
            _pad = 899
        );
        let mut h: Home = bytemuck::Zeroable::zeroed();
        h.pads[0].creature = 15;
        h.pads[11].insured_until = 2000;
        let other = Pubkey::new_unique();
        for now in [0, 1_797_680_000] {
            assert!(!h.reverse(other, now));
            assert_eq!(h.bot_count(now), 0);
        }
        assert_eq!(h.word(8), 0);
        let before = h;
        for i in 0..9 {
            h.write(i, u32::MAX);
        }
        for pad in &mut h.pads {
            pad._pad = [0; 3];
        }
        assert_eq!(bytemuck::bytes_of(&h), bytemuck::bytes_of(&before));
    }

    #[test]
    fn persistent() {
        let mut h: Box<Home> = Box::new(bytemuck::Zeroable::zeroed());
        assert_eq!(HOME_SPACE, 912);
        let other = Pubkey::new_unique();
        h.record_loss(other, 1000);
        for _ in 0..3 {
            h.bank_bot(1050).unwrap();
        }
        crate::safety::release(&mut h, 1060);
        economy::next_cycle(&mut h);
        assert!(h.reverse(other, 1300));
        assert!(!h.reverse(other, 1301));
        assert!(!h.reverse(Pubkey::new_unique(), 1299));
        assert!(h.bank_bot(1090).is_err());
        assert!(h.bank_bot(86400).is_ok());
        for i in 0..5 {
            h.record_loss(Pubkey::new_unique(), 1100 + i);
        }
        assert!(h.reverse(other, 1299));
    }
    #[test]
    fn claim_once() {
        let mut h: Box<Home> = Box::new(bytemuck::Zeroable::zeroed());
        let o = Pubkey::new_unique();
        h.owner = o;
        h.pads[0].creature = 1;
        assert!(h.consume_owned(o, 0, 1, 0, 3599).is_err());
        assert!(h.consume_owned(Pubkey::default(), 0, 1, 0, 3600).is_err());
        h.in_room = o;
        assert!(h.consume_owned(o, 0, 1, 0, 3600).is_err());
        h.in_room = Pubkey::default();
        h.consume_owned(o, 0, 1, 0, 3600).unwrap();
        assert_eq!(h.pads[0].creature, 0);
        h.cold[0] = 129;
        assert!(h.consume_owned(o, 20, 1, 0, 3600).is_err());
        h.consume_owned(o, 20, 1, 1, 3600).unwrap();
        assert_eq!(h.cold[0], 0);
        let payer = Pubkey::new_unique();
        let ix = create(Pubkey::new_unique(), o, payer, Pubkey::new_unique(), 1);
        assert_eq!(ix.accounts[3], AccountMeta::new(payer, true));
        assert_eq!(ix.accounts[4].pubkey, o);
        assert!(ix.accounts[0].is_signer && ix.accounts[2].is_signer);
        assert!(String::from_utf8_lossy(&ix.data).contains("/owned/v1/1.json"));
    }
}

#[test]
fn import_then_withdraw_requires_the_same_owned_species() {
    use bytemuck::Zeroable;
    let owner = Pubkey::new_unique();
    let collection = Pubkey::new_unique();
    let vault = Pubkey::new_unique();
    let mut data = vec![1];
    data.extend(owner.to_bytes());
    data.push(2);
    data.extend(collection.to_bytes());
    data.extend(metadata(15));
    validate_asset(&data, owner, collection, 15).unwrap();
    assert!(validate_asset(&data, owner, collection, 14).is_err());
    assert!(validate_asset(&data, owner, vault, 15).is_err());
    assert!(validate_asset(&data, vault, collection, 15).is_err());
    data[1..33].copy_from_slice(vault.as_ref());
    validate_asset(&data, vault, collection, 15).unwrap();
    assert!(validate_asset(&data, owner, collection, 15).is_err());
    let mut h = Home::zeroed();
    h.owner = owner;
    h.in_room = collection;
    assert!(store_owned(&mut h, owner, 15, false).is_err());
    h.in_room = Pubkey::default();
    for (cold, src) in [(false, 12), (true, 20)] {
        store_owned(&mut h, owner, 15, cold).unwrap();
        assert_eq!(economy::settled(&h, src, 0), Some((15, true)));
        economy::take(&mut h, src);
        assert_eq!(economy::settled(&h, src, 0), None);
    }
    h.cold.fill(129);
    assert!(store_owned(&mut h, owner, 15, true).is_err());
    assert!(store_owned(&mut h, vault, 15, false).is_err());
}
