//! Reads MagicBlock's pricing-oracle accounts (PriceUpdateV2 layout: republished Pyth Lazer feeds, live on the
//! rollup). CRASHO only ever uses relative moves, so it keeps the raw mantissa and ignores the exponent.
use anchor_lang::prelude::*;

use crate::error::CrashoError;

pub const ORACLE_PROGRAM_ID: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
pub const PRICE_UPDATE_DISCRIMINATOR: [u8; 8] = [234, 161, 14, 36, 172, 239, 15, 232];

#[derive(AnchorDeserialize)]
struct PriceFeedMessage {
    _feed_id: [u8; 32],
    price: i64,
    _conf: u64,
    _exponent: i32,
    publish_time: i64,
}

#[derive(AnchorDeserialize)]
enum VerificationLevel {
    Partial { _num_signatures: u8 },
    Full,
}

#[derive(AnchorDeserialize)]
struct PriceUpdateV2Head {
    _write_authority: Pubkey,
    verification_level: VerificationLevel,
    message: PriceFeedMessage,
}

/// (price mantissa, publish time) of the oracle account `expected`, checking its identity, owner and layout. Freshness
/// is the caller's call (a stock's feed holds its last price while its market is closed).
pub fn read(account: &AccountInfo, expected: &Pubkey) -> Result<(u64, i64)> {
    require_keys_eq!(account.key(), *expected, CrashoError::FeedMismatch);
    require_keys_eq!(*account.owner, ORACLE_PROGRAM_ID, CrashoError::FeedInvalid);
    let data = account.try_borrow_data()?;
    require!(data.len() > 8 && data[..8] == PRICE_UPDATE_DISCRIMINATOR[..], CrashoError::FeedInvalid);
    let mut body = &data[8..];
    let head = PriceUpdateV2Head::deserialize(&mut body).map_err(|_| error!(CrashoError::FeedInvalid))?;
    // GD: tag 0 (Partial, with its signature count) and tag 1 (Full) are both accepted
    let _ = head.verification_level;
    require!(head.message.price > 0, CrashoError::FeedInvalid);
    Ok((head.message.price as u64, head.message.publish_time))
}

/// Keeps a rolling reference roughly `window` seconds old: when the reference is older than the window, the price we
/// are replacing becomes the new reference. Returns the updated (latest, reference).
pub fn roll(latest: (u64, i64), reference: (u64, i64), new: (u64, i64), window: i64) -> ((u64, i64), (u64, i64)) {
    if new.1 <= latest.1 {
        return (latest, reference);
    }
    let reference = if reference.0 == 0 {
        new
    } else if new.1 - reference.1 >= window && latest.0 != 0 {
        latest
    } else {
        reference
    };
    (new, reference)
}

/// Basis-point move from `reference` to `latest` (0 without data).
pub fn move_bps(latest: u64, reference: u64) -> i64 {
    if latest == 0 || reference == 0 {
        return 0;
    }
    ((latest as i128 - reference as i128) * 10_000 / reference as i128) as i64
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rolling_reference() {
        let (l, r) = roll((0, 0), (0, 0), (100, 10), 60);
        assert_eq!((l, r), ((100, 10), (100, 10)));
        let (l, r) = roll(l, r, (101, 40), 60);
        assert_eq!((l, r), ((101, 40), (100, 10)));
        let (l, r) = roll(l, r, (105, 75), 60);
        assert_eq!((l, r), ((105, 75), (101, 40)));
        // an old or repeated publish time changes nothing
        assert_eq!(roll(l, r, (999, 75), 60), (l, r));
        assert_eq!(move_bps(10_100, 10_000), 100);
        assert_eq!(move_bps(9_900, 10_000), -100);
        assert_eq!(move_bps(1, 0), 0);
    }
}
