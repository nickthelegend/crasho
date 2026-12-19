//! A receipt outlives the room. Each external write and its consumed bit commit
//! in the same transaction. Workers supply accounts, never amounts or totals.
use super::*;
pub const SOAR: Pubkey = pubkey!("SoarNNzwQHMwcfdkdLc6kvbkoMSxcHy89gTHrjhJYkk");
pub const TOKEN: Pubkey = pubkey!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const ATA: Pubkey = pubkey!("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

#[account]
#[derive(InitSpace)]
pub struct Policy {
    pub game: Pubkey,
    pub mint: Pubkey,
    pub first_week: u64,
    pub first_board: u64,
}
#[account]
#[derive(InitSpace)]
pub struct OwnerWeek {
    pub total: u64,
    pub settled: u32,
    pub submitted: u32,
}
#[account]
#[derive(InitSpace)]
pub struct Entitlements {
    pub room: Pubkey,
    pub week: u64,
    pub policy: u8,
    pub awards: [Award; 8],
}
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct Award {
    pub owner: Pubkey,
    pub seat: u8,
    pub delta: u32,
    pub total: u64,
    pub sequence: u32,
    pub badges: u8,
    pub units: u8,
    pub qualified: bool,
    pub attended: bool,
    pub consumed: u8, // bit 0 SOAR, bit 1 WEN
}

pub fn award(r: &Room, i: usize, totals: &mut OwnerWeek) -> Award {
    let qualified =
        |j: usize| r.points[j] > 0 && (r.deliveries[j] > 0 || r.runaways[j]._pad[0] & 8 != 0);
    let rank = |j: usize| (r.points[j], r.deliveries[j], core::cmp::Reverse(j));
    let above = (0..r.humans as usize)
        .filter(|&j| qualified(j) && rank(j) > rank(i))
        .count();
    totals.total = totals.total.saturating_add(r.points[i] as u64);
    totals.settled += 1;
    Award {
        owner: r.players[i],
        seat: i as u8,
        delta: r.points[i],
        total: totals.total,
        sequence: totals.settled,
        badges: r.runaways[i]._pad[0],
        qualified: qualified(i),
        attended: r.deliveries[i] > 0 || r.runaways[i]._pad[1] != 0,
        units: if qualified(i) {
            [5, 3, 1].get(above).copied().unwrap_or(0)
        } else {
            0
        },
        consumed: 0,
    }
}

#[derive(Accounts)]
pub struct InitPolicy<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds=[CONFIG_SEED], bump=config.bump, has_one=admin)]
    pub config: Account<'info, Config>,
    #[account(init, payer=admin, space=8+Policy::INIT_SPACE, seeds=[b"policy"], bump)]
    pub policy: Account<'info, Policy>,
    pub system_program: Program<'info, System>,
}
#[derive(Accounts)]
#[instruction(owner: Pubkey, week: u64)]
pub struct OpenTotal<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init_if_needed, payer=payer, space=8+OwnerWeek::INIT_SPACE, seeds=[b"total",owner.as_ref(),&week.to_le_bytes()], bump)]
    pub total: Account<'info, OwnerWeek>,
    pub system_program: Program<'info, System>,
}
pub fn total_key(owner: Pubkey, n: u64) -> Pubkey {
    Pubkey::find_program_address(&[b"total", owner.as_ref(), &n.to_le_bytes()], &crate::ID).0
}
#[derive(Accounts)]
pub struct Redeem<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(seeds=[b"policy"], bump)]
    pub policy: Account<'info, Policy>,
    #[account(mut, seeds=[b"awards", receipt.room.as_ref()], bump, constraint=receipt.policy==1)]
    pub receipt: Box<Account<'info, Entitlements>>,
}
fn ata(owner: Pubkey, mint: Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[owner.as_ref(), TOKEN.as_ref(), mint.as_ref()], &ATA).0
}
fn scoped(
    program: Pubkey,
    accounts: &[AccountInfo],
    data: Vec<u8>,
    authority: Pubkey,
    bump: u8,
) -> Result<()> {
    let metas = accounts
        .iter()
        .map(|a| AccountMeta {
            pubkey: a.key(),
            is_writable: a.is_writable,
            is_signer: a.is_signer || a.key() == authority,
        })
        .collect();
    anchor_lang::solana_program::program::invoke_signed(
        &Instruction {
            program_id: program,
            accounts: metas,
            data,
        },
        accounts,
        &[&[b"policy", &[bump]]],
    )?;
    Ok(())
}
fn soar(seeds: &[&[u8]]) -> Pubkey {
    Pubkey::find_program_address(seeds, &SOAR).0
}
pub fn submit<'info>(
    ctx: Context<'_, '_, 'info, 'info, Redeem<'info>>,
    seat: u8,
    wen: bool,
) -> Result<()> {
    let a = ctx.accounts;
    let authority = a.policy.key();
    let n = a.receipt.week;
    let x = a
        .receipt
        .awards
        .get_mut(seat as usize)
        .ok_or(CrashoError::BadSeats)?;
    let bit = if wen { 2 } else { 1 };
    require!(
        x.owner != Pubkey::default() && x.seat == seat && x.consumed & bit == 0,
        CrashoError::WrongStatus
    );
    x.consumed |= bit;
    let rem = ctx.remaining_accounts;
    if wen {
        require!(
            x.units > 0 && rem.len() == 4 && rem[3].key() == TOKEN,
            CrashoError::Unauthorized
        );
        require_keys_eq!(rem[0].key(), ata(authority, a.policy.mint));
        require_keys_eq!(rem[1].key(), ata(x.owner, a.policy.mint));
        require_keys_eq!(rem[2].key(), authority);
        let mut data = vec![3]; // SPL Transfer
        data.extend((x.units as u64).to_le_bytes());
        return scoped(TOKEN, &rem[..3], data, authority, ctx.bumps.policy);
    }
    require!(
        rem.len() == 10 && rem[8].key() == SOAR,
        CrashoError::Unauthorized
    );
    let game = a.policy.game;
    let id = n
        .checked_sub(a.policy.first_week)
        .and_then(|v| v.checked_add(a.policy.first_board))
        .ok_or(CrashoError::WrongWeek)?;
    let board = soar(&[b"leaderboard", game.as_ref(), &id.to_le_bytes()]);
    let player = soar(&[b"player", x.owner.as_ref()]);
    let expected = [
        a.payer.key(),
        authority,
        player,
        game,
        board,
        soar(&[b"player-scores-list", player.as_ref(), board.as_ref()]),
        soar(&[b"top-scores", board.as_ref()]),
        System::id(),
        SOAR,
        total_key(x.owner, n),
    ];
    for (key, info) in expected.iter().zip(rem) {
        require_keys_eq!(*key, info.key());
    }
    let mut counter: Account<OwnerWeek> = Account::try_from(&rem[9])?;
    require!(
        counter.submitted + 1 == x.sequence,
        CrashoError::WrongStatus
    );
    counter.submitted += 1;
    counter.exit(&crate::ID)?;
    let mut data = hashv(&[b"global:submit_score"]).to_bytes()[..8].to_vec();
    data.extend(x.total.to_le_bytes());
    scoped(SOAR, &rem[..8], data, authority, ctx.bumps.policy)
}

// Only board creation and badge unlocks can use this adapter. No score,
// authority edit or token instruction can be forwarded by the host.
#[derive(Accounts)]
pub struct SoarAdmin<'info> {
    pub host: Signer<'info>,
    #[account(seeds=[CONFIG_SEED], bump=config.bump, has_one=host)]
    pub config: Account<'info, Config>,
    #[account(seeds=[b"policy"], bump)]
    pub policy: Account<'info, Policy>,
}
pub fn maintenance<'info>(
    ctx: Context<'_, '_, 'info, 'info, SoarAdmin<'info>>,
    data: Vec<u8>,
) -> Result<()> {
    let rem = ctx.remaining_accounts;
    let board = data.starts_with(&hashv(&[b"global:add_leaderboard"]).to_bytes()[..8]);
    let badge = data == hashv(&[b"global:unlock_player_achievement"]).to_bytes()[..8];
    require!(
        (board && rem.len() == 7) || (badge && rem.len() == 9),
        CrashoError::Unauthorized
    );
    let a = ctx.accounts;
    require_keys_eq!(rem[0].key(), a.policy.key());
    require_keys_eq!(rem[1].key(), a.host.key());
    require_keys_eq!(rem[if board { 2 } else { 3 }].key(), a.policy.game);
    let count = if board { 6 } else { 7 };
    require_keys_eq!(rem[count].key(), SOAR);
    if badge {
        let proof = &rem[8];
        let game = a.policy.game;
        let id = (1u64..=5)
            .find(|n| soar(&[b"achievement", game.as_ref(), &n.to_le_bytes()]) == rem[4].key())
            .ok_or(CrashoError::Unauthorized)?;
        let player = |owner: Pubkey| soar(&[b"player", owner.as_ref()]);
        let earned = if let Ok(receipt) = Account::<Entitlements>::try_from(proof) {
            receipt.policy == 1
                && id <= 4
                && receipt.awards.iter().any(|x| {
                    x.owner != Pubkey::default()
                        && player(x.owner) == rem[2].key()
                        && x.badges & [8, 1, 2, 4][id as usize - 1] != 0
                })
        } else {
            let loader = AccountLoader::<Home>::try_from(proof)?;
            let home = loader.load()?;
            id >= 4 && home.bot == 0 && home.word(8) > 0 && player(home.owner) == rem[2].key()
        };
        require!(earned, CrashoError::Unauthorized);
        require_keys_eq!(
            rem[5].key(),
            soar(&[
                b"player-achievement",
                rem[2].key().as_ref(),
                rem[4].key().as_ref()
            ])
        );
    }
    scoped(SOAR, &rem[..count], data, a.policy.key(), ctx.bumps.policy)
}

#[test]
fn qualification_ties_and_bot_exclusion() {
    use bytemuck::Zeroable;
    let mut r = Room::zeroed();
    r.humans = 5;
    r.points = [999, 200, 200, 200, 5, 2000, 0, 0];
    r.deliveries = [0, 1, 2, 1, 0, 50, 0, 0];
    r.runaways[4]._pad[0] = 8;
    let mut t = OwnerWeek {
        total: 0,
        settled: 0,
        submitted: 0,
    };
    assert_eq!(
        (0..5)
            .map(|i| award(&r, i, &mut t).units)
            .collect::<Vec<_>>(),
        [0, 3, 5, 1, 0]
    );
    assert!(!award(&r, 4, &mut t).attended);
    r.runaways[4]._pad[1] = 1;
    assert!(award(&r, 4, &mut t).attended);
}

#[test]
fn weekly_eviction_reentry_and_rollover() {
    use bytemuck::Zeroable;
    let mut w = Week::zeroed();
    let owner = Pubkey::new_unique();
    week_add(&mut w, owner, 400);
    for _ in 0..20 {
        week_add(&mut w, Pubkey::new_unique(), 587);
    }
    assert!(!w.top.iter().any(|e| e.owner == owner));
    let mut t = OwnerWeek {
        total: 400,
        settled: 1,
        submitted: 0,
    };
    let mut r = Room::zeroed();
    r.players[0] = owner;
    r.points[0] = 400;
    week_add(&mut w, owner, award(&r, 0, &mut t).total);
    assert!(w.top.iter().any(|e| e.owner == owner && e.points == 800));
    assert_ne!(total_key(owner, 2971), total_key(owner, 2972));
    let low = Pubkey::new_from_array([0; 32]);
    let low = Pubkey::new_from_array({
        let mut b = low.to_bytes();
        b[31] = 1;
        b
    });
    week_add(&mut w, low, 587);
    assert!(w.top.iter().any(|e| e.owner == low));
}
