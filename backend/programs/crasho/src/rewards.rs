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

pub const SOLO:u64=1_000_000_000;
pub fn board_week(r:&Room)->u64 {week_of(r.ends_at)+if r.humans==1 { SOLO } else {0}}
pub fn next_bot(r:&Room,s:usize)->bool {s<8 && r.nonce%3==0 && s==r.humans as usize+(r.nonce/3) as usize}

#[account]
#[derive(InitSpace)]
pub struct PendingConfig {
    pub host:Pubkey, pub er_validator:Pubkey, pub vrf_queue:Pubkey,pub er_vrf_queue:Pubkey,
    pub match_secs:u32,pub slot_ms:u16,pub dev_hour:bool,pub admin:Pubkey,pub after:i64
}
#[derive(Accounts)]
pub struct ApplyConfig<'info>{
    #[account(mut)]
    pub admin:Signer<'info>,
    #[account(mut,seeds=[CONFIG_SEED],bump=config.bump,has_one=admin)]
    pub config:Account<'info,Config>,
    #[account(mut,seeds=[b"pending"],bump,close=admin)]
    pub pending:Account<'info,PendingConfig>
}
#[account]
#[derive(InitSpace)]
pub struct Pool {pub reserved:u64}
impl Pool {
    fn lock(&mut self, balance:u64, seats:usize)->Result<()> {
        let due=self.reserved.checked_add(if seats>1 {9} else {0}).ok_or(CrashoError::WrongStatus)?;
        require!(due<=balance && due<=1_000_000,CrashoError::WrongStatus);
        self.reserved=due;
        Ok(())
    }
    pub fn release(&mut self,n:u64)->Result<()> {
        self.reserved=self.reserved.checked_sub(n).ok_or(CrashoError::WrongStatus)?;
        Ok(())
    }
}
pub fn reserve(pool:&mut Pool,policy:&Account<Policy>,vault:&AccountInfo,mint:&AccountInfo,seats:usize)->Result<()> {
    require_keys_eq!(mint.key(),policy.mint);
    require_keys_eq!(vault.key(),ata(policy.key(),policy.mint));
    require!(vault.owner==&TOKEN && mint.owner==&TOKEN,CrashoError::Unauthorized);
    let m=mint.try_borrow_data()?;
    let v=vault.try_borrow_data()?;
    require!(m.len()==82 && m[..4]==[0;4] && m[44]==0 && m[45]==1 && m[46..50]==[0;4]
        && u64::from_le_bytes(m[36..44].try_into().unwrap())<=1_000_000
        && v.len()==165 && v[..32]==policy.mint.to_bytes() && v[32..64]==policy.key().to_bytes()
        && v[72..76]==[0;4] && v[108]==1 && v[129..133]==[0;4], CrashoError::Unauthorized);
    pool.lock(u64::from_le_bytes(v[64..72].try_into().unwrap()),seats)
}

pub fn award(r: &Room, i: usize, totals: &mut OwnerWeek) -> Award {
    let qualified =
        |j: usize| r.points[j] > 0 && (r.deliveries[j] > 0 || r.runaways[j]._pad[0] & 8 != 0);
    let rank = |j: usize| game::rank(r,j);
    let above = (0..r.humans as usize)
        .filter(|&j| qualified(j) && rank(j) > rank(i))
        .count();
    let solo=r.humans==1;
    let competitive=!solo && (0..r.humans as usize).filter(|&j|qualified(j)).count()>=2;
    let delta=if solo {if totals.settled<3 && qualified(i) {r.points[i].min(500)} else {0}}
        else if competitive && qualified(i) {r.points[i]} else {0};
    totals.total = totals.total.saturating_add(delta as u64);
    totals.settled += 1;
    Award {
        owner: r.players[i],
        seat: i as u8,
        delta,
        total: totals.total,
        sequence: totals.settled,
        badges: r.runaways[i]._pad[0],
        qualified: qualified(i),
        attended: r.deliveries[i] > 0 || r.runaways[i]._pad[1] != 0,
        units: if competitive && qualified(i) {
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
    #[account(mut, seeds=[b"awards", receipt.room.as_ref()], bump, constraint=matches!(receipt.policy,1|3))]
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
    let version=a.receipt.policy;
    let proof=a.receipt.to_account_info();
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
            x.units > 0 && rem.len() == 6 && rem[3].key() == TOKEN,
            CrashoError::Unauthorized
        );
        require_keys_eq!(rem[0].key(), ata(authority, a.policy.mint));
        require_keys_eq!(rem[1].key(), ata(x.owner, a.policy.mint));
        require_keys_eq!(rem[2].key(), authority);
        require_keys_eq!(rem[4].key(),Pubkey::find_program_address(&[b"pool"],&crate::ID).0);
        require_keys_eq!(rem[5].key(),Pubkey::find_program_address(&[CONFIG_SEED],&crate::ID).0);
        let mut pool:Account<Pool>=Account::try_from(&rem[4])?;
        let cfg:Account<Config>=Account::try_from(&rem[5])?;
        if version==3 {
            require!(a.payer.key()==cfg.host || Clock::get()?.unix_timestamp>=read_i64(&proof.try_borrow_data()?,8+Entitlements::INIT_SPACE),CrashoError::NotOver);
            pool.release(x.units as u64)?;
            pool.exit(&crate::ID)?;
        } else {
            require!(read_i64(&rem[0].try_borrow_data()?,64)>= (pool.reserved+x.units as u64) as i64,CrashoError::WrongStatus);
        }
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
    if board {
        let now=week_of(Clock::get()?.unix_timestamp);
        let week=(a.policy.first_week..=now+1).find(|n|{
            let id=n-a.policy.first_week+a.policy.first_board;
            soar(&[b"leaderboard",a.policy.game.as_ref(),&id.to_le_bytes()])==rem[3].key()
        }).ok_or(CrashoError::WrongWeek)?;
        require_keys_eq!(rem[4].key(),soar(&[b"top-scores",rem[3].key().as_ref()]));
        require_keys_eq!(rem[5].key(),System::id());
        // SOAR additionally constrains the board PDA to game.leaderboard_count + 1.
        let mut canonical=hashv(&[b"global:add_leaderboard"]).to_bytes()[..8].to_vec();
        let collection=Pubkey::find_program_address(&[b"collection"],&crate::ID).0;
        canonical.extend((format!("CRASHO Week {}",week),collection,Some(0u8),Some(0u64),Some(u64::MAX),20u8,false,false).try_to_vec()?);
        return scoped(SOAR,&rem[..count],canonical,a.policy.key(),ctx.bumps.policy)
    }
    if badge {
        let proof = &rem[8];
        let game = a.policy.game;
        let id = (1u64..=5)
            .find(|n| soar(&[b"achievement", game.as_ref(), &n.to_le_bytes()]) == rem[4].key())
            .ok_or(CrashoError::Unauthorized)?;
        let player = |owner: Pubkey| soar(&[b"player", owner.as_ref()]);
        let earned = if let Ok(receipt) = Account::<Entitlements>::try_from(proof) {
            matches!(receipt.policy,1|3|4)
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
    r.humans=2; r.deliveries=[1;8]; r.points[1]=1;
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

#[test]
fn reserve_survives_rotation_and_rejects_overdraw() {
    let mut pool = Pool { reserved: 0 };
    pool.lock(9, 4).unwrap();
    assert!(pool.lock(17, 2).is_err());
    pool.lock(9, 1).unwrap();
    assert_eq!(pool.reserved, 9);
    pool.release(5).unwrap();
    assert!(pool.release(5).is_err());
    pool.release(4).unwrap();
    assert_eq!(pool.reserved, 0);
}
#[test]
fn canonical_seats_solo_cap_and_competition() {
    use bytemuck::Zeroable;
    let mut r=Room::zeroed();
    r.humans=1;
    r.points=[900;8];
    r.deliveries=[1;8];
    let mut t=OwnerWeek{total:0,settled:0,submitted:0};
    for delta in [500,500,500,0] {
        let a=award(&r,0,&mut t);
        assert_eq!((a.delta,a.units),(delta,0));
    }
    assert!(next_bot(&r,1) && !next_bot(&r,2));
    r.nonce=3;
    assert!(next_bot(&r,2) && !next_bot(&r,1));
    r.humans=2;
    r.deliveries[1]=0;
    assert_eq!(award(&r,0,&mut t).delta,0);
    r.deliveries[1]=1;
    assert_eq!(award(&r,0,&mut t).units,5);
}

#[test]
fn vrf_ties_use_the_same_order_for_all_podium_places() {
    use bytemuck::Zeroable;
    let mut r = Room::zeroed();
    let seed = solana_sha256_hasher::hashv(&[&[0;64]]).to_bytes();
    let ranks = game::tie_ranks(Pubkey::default(), &seed);
    assert_eq!(ranks,[2,6,7,1,3,0,5,4]);
    r.seed[..8].copy_from_slice(&ranks);
    r.nonce = game::TIE_V5;
    r.humans = 8;
    r.points = [120;8];
    r.deliveries = [1;8];
    let mut t = OwnerWeek {total:0,settled:0,submitted:0};
    assert_eq!((0..8).max_by_key(|&i|game::rank(&r,i)),Some(5));
    assert_eq!((0..8).map(|i|award(&r,i,&mut t).units).collect::<Vec<_>>(),[1,0,0,3,0,5,0,0]);
    r.deliveries[2] += 1;
    assert_eq!(award(&r,2,&mut t).units,5);
}
