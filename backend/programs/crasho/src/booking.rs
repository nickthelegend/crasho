//! One immutable order per date. The buyer funds the principal and rent.
//! Terminal accounts remain as receipts so a signed order cannot be replayed.
use super::*;
use anchor_lang::solana_program::sysvar::instructions::{
    load_current_index_checked, load_instruction_at_checked,
};
pub const PRICE: u64 = 10_000_000;
pub const DEADLINE: i64 = 1200;
#[account]
#[derive(InitSpace)]
pub struct Night {
    pub sponsor: Pubkey,
    pub treasury: Pubkey,
    pub quote: [u8; 32],
    pub start: i64,
    pub room: Pubkey,
    pub disposition: u8,
}
#[derive(Accounts)]
#[instruction(id:[u8;16])]
pub struct FundNight<'info> {
    #[account(mut)]
    pub sponsor: Signer<'info>,
    /// CHECK: immutable beneficiary selected in the buyer's signed payment
    pub treasury: UncheckedAccount<'info>,
    #[account(init,payer=sponsor,space=8+Night::INIT_SPACE,seeds=[b"night",sponsor.key().as_ref(),&id],bump)]
    pub night: Account<'info, Night>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct RefundNight<'info> {
    #[account(mut,has_one=sponsor)]
    pub night: Account<'info, Night>,
    /// CHECK: original sponsor only
    #[account(mut)]
    pub sponsor: UncheckedAccount<'info>,
}
#[derive(Accounts)]
pub struct DeliverNight<'info> {
    #[account(mut,has_one=treasury)]
    pub night: Account<'info, Night>,
    /// CHECK: fixed recipient in Night
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    #[account(seeds=[b"awards",night.room.as_ref()],bump,constraint=receipt.room==night.room && receipt.policy==3)]
    pub receipt: Box<Account<'info, Entitlements>>,
    pub first: Account<'info, SessionTokenV2>,
    pub second: Account<'info, SessionTokenV2>,
    /// CHECK: canonical instructions sysvar
    #[account(address=anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
}
impl Night {
    pub fn terminal(&mut self, now: i64, refund: bool) -> Result<()> {
        require!(
            self.disposition == 0 && (now >= self.start + DEADLINE) == refund,
            CrashoError::WrongStatus
        );
        self.disposition = if refund { 2 } else { 1 };
        Ok(())
    }
}
pub fn pay(n: &mut Account<Night>, dest: &AccountInfo, refund: bool) -> Result<()> {
    n.terminal(Clock::get()?.unix_timestamp, refund)?;
    n.sub_lamports(PRICE)?;
    dest.add_lamports(PRICE)?;
    Ok(())
}
pub fn bind(info: &AccountInfo, room: Pubkey, now: i64, count: usize) -> Result<()> {
    require_keys_eq!(*info.owner, crate::ID);
    let mut data = info.try_borrow_mut_data()?;
    let mut n = Night::try_deserialize(&mut &data[..])?;
    require!(
        n.room == Pubkey::default()
            && n.disposition == 0
            && count >= 4
            && now >= n.start - 30
            && now <= n.start + 180,
        CrashoError::WrongStatus
    );
    n.room = room;
    n.try_serialize(&mut &mut data[..])
}
// Accept only the canonical, self-contained single-signature web3.js layout.
// The native Ed25519 program has already verified both preceding instructions.
pub fn deliver(a: &mut DeliverNight) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let n = &a.night;
    let sys = &a.instructions;
    let pos = load_current_index_checked(sys)? as usize;
    require!(
        pos >= 2
            && a.first.authority != a.second.authority
            && a.first.session_signer != a.second.session_signer
            && a.receipt.awards.iter().any(|x| x.attended),
        CrashoError::BadSeats
    );
    for (i, t) in [&a.first, &a.second].iter().enumerate() {
        require!(
            a.receipt
                .awards
                .iter()
                .any(|x| x.owner == t.authority && x.owner != Pubkey::default()),
            CrashoError::BadSeats
        );
        safety::session(&t.authority, &t.session_signer, &t.key(), t, now)?;
        let ix = load_instruction_at_checked(pos - 2 + i, sys)?;
        let message = hashv(&[
            b"crasho/placed/browser/v2",
            n.key().as_ref(),
            n.room.as_ref(),
            &n.quote,
            t.authority.as_ref(),
        ])
        .to_bytes();
        require!(
            ix.program_id == pubkey!("Ed25519SigVerify111111111111111111111111111")
                && ix.data.len() == 144
                && ix.data[..16]
                    == [1, 0, 48, 0, 255, 255, 16, 0, 255, 255, 112, 0, 32, 0, 255, 255]
                && ix.data[16..48] == t.session_signer.to_bytes()
                && ix.data[112..] == message,
            CrashoError::Unauthorized
        );
    }
    pay(&mut a.night, &a.treasury, false)
}
#[test]
fn one_disposition_at_the_exact_deadline() {
    for refund in [true, false] {
        let mut n = Night {
            sponsor: Pubkey::default(),
            treasury: Pubkey::default(),
            quote: [0; 32],
            start: 5,
            room: Pubkey::default(),
            disposition: 0,
        };
        let now = if refund { 1205 } else { 1204 };
        assert!(n.terminal(now, !refund).is_err());
        n.terminal(now, refund).unwrap();
        assert!(n.terminal(now, refund).is_err());
        assert!(n.terminal(1300, true).is_err());
    }
}
