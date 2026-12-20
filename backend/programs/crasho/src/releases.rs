//! A release id is the digest of the canonical manifest message (including
//! loader slot). The council approves admission, never settlement or refunds.
use super::*;
/// Devnet timelock between council approval and activation (mainnet plan: 86,400 s).
pub const RELEASE_DELAY_SECS: i64 = 3_600;
#[account]
#[derive(InitSpace)]
pub struct Council {
    pub reviewers: [Pubkey; 3],
    pub active: Pubkey,
}
#[account]
#[derive(InitSpace)]
pub struct Release {
    pub digest: [u8; 32],
    pub deployed: u64,
    pub after: i64,
    pub activated: u64,
    pub retired: u64,
    pub reviewers: [Pubkey; 2],
    pub authority: Pubkey,
}
#[derive(Accounts)]
pub struct InitCouncil<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds=[CONFIG_SEED],bump=config.bump,has_one=admin)]
    pub config: Account<'info, Config>,
    #[account(init,payer=admin,seeds=[b"council"],bump,space=8+Council::INIT_SPACE)]
    pub council: Account<'info, Council>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
#[instruction(digest:[u8;32])]
pub struct ApproveRelease<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub first: Signer<'info>,
    pub second: Signer<'info>,
    #[account(seeds=[b"council"],bump)]
    pub council: Account<'info, Council>,
    #[account(seeds=[crate::ID.as_ref()],bump,seeds::program=anchor_lang::solana_program::bpf_loader_upgradeable::ID)]
    pub program_data: Account<'info, ProgramData>,
    #[account(init,payer=payer,seeds=[b"release",digest.as_ref()],bump,space=8+Release::INIT_SPACE)]
    pub release: Account<'info, Release>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
pub struct ActivateRelease<'info> {
    #[account(mut,seeds=[b"council"],bump)]
    pub council: Account<'info, Council>,
    #[account(mut,seeds=[b"release",&release.digest],bump)]
    pub release: Account<'info, Release>,
    #[account(seeds=[crate::ID.as_ref()],bump,seeds::program=anchor_lang::solana_program::bpf_loader_upgradeable::ID)]
    pub program_data: Account<'info, ProgramData>,
    #[account(mut)]
    pub previous: Option<Account<'info, Release>>,
}
pub fn quorum(c: &Council, pair: [Pubkey; 2]) -> bool {
    pair[0] != pair[1] && pair.iter().all(|k| c.reviewers.contains(k))
}
#[test]
fn independent_votes() {
    let keys = [
        Pubkey::new_unique(),
        Pubkey::new_unique(),
        Pubkey::new_unique(),
    ];
    let c = Council {
        reviewers: keys,
        active: Pubkey::default(),
    };
    assert!(quorum(&c, [keys[2], keys[0]]));
    assert!(!quorum(&c, [keys[2], keys[2]]));
    assert!(!quorum(&c, [keys[1], Pubkey::new_unique()]));
}
