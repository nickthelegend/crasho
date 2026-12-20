//! CRASHO on MagicBlock.
//!
//! A match is a `Room` and eight `Avatar`s. The matchmaker opens the room on Solana, MagicBlock VRF seeds it, and the
//! room is delegated to an Ephemeral Rollup. There every move, grab, yoink, lock and Send It is a
//! gasless rollup transaction (signed by the player's wallet or a MagicBlock session key), and a MagicBlock crank ticks
//! the room twice a second: income, listings, the Crash (its wave height driven by the live SOL price from MagicBlock's
//! oracle), Green Candle Rain, the Rug Vault door. A keeper task requests rollup VRF randomness at each siren. At the bell the
//! crank returns the Room for the settle Magic Action. The host releases the other accounts separately.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use anchor_lang::Discriminator;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
#[allow(deprecated)]
use ephemeral_rollups_sdk::crank::{ScheduleCrankCpi, ScheduleTaskArgs};
use ephemeral_rollups_sdk::ephem::{CallHandler, MagicIntentBundleBuilder};
use ephemeral_rollups_sdk::access_control::instructions::CreateEphemeralPermissionCpi;
use ephemeral_rollups_sdk::access_control::structs::{EphemeralMembersArgs, EphemeralPermission, PERMISSION_SEED};
use ephemeral_rollups_sdk::vrf::anchor::{vrf, vrf_callback};
use ephemeral_rollups_sdk::vrf::instructions::{create_request_randomness_ix_const, RequestRandomnessParams};
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;
use ephemeral_rollups_sdk::{ActionArgs, ShortAccountMeta};
use session_keys::SessionTokenV2;
use solana_sha256_hasher::hashv;

pub mod catalog;
pub mod error;
pub mod game;
pub mod logic;
pub mod economy;
pub mod market;
pub mod price;
pub mod state;
mod safety;
mod ownership;
mod replay;
mod booking;
use booking::*;
mod releases;
use releases::*;
mod rewards;
use rewards::*;

use catalog::FEEDS;
use error::CrashoError;
use logic::*;
use state::*;

declare_id!("CF654PLXwqzcDguVL7gyVe3DzZgssiseyNvqr6KURQeN");

/// MagicBlock VRF's scoped identity for this program. Computed at compile time: SDK 0.18's `#[vrf_callback]` evaluates
/// it at runtime for over 200k CU, which made every callback fail on devnet, so the callbacks check it themselves.
pub const VRF_IDENTITY: Pubkey =
    Pubkey::new_from_array(ephemeral_rollups_sdk::vrf::consts::scoped_vrf_identity_const(&crate::ID).0);
pub const PROGRAM_IDENTITY: Pubkey = ephemeral_rollups_sdk::vrf::consts::program_identity_pubkey(&crate::ID);
pub const DELEGATION_PROGRAM_ID: Pubkey = pubkey!("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");
/// The crank ticks a room every 500 ms.
pub const TICK_MILLIS: u64 = 500;
/// The host can end a room itself this long after its bell if the crank never did.
pub const END_GRACE_SECS: i64 = 15;
pub const SETTLE_ACTION_CU: u32 = 200_000;
/// The market crank samples the oracle once a second.
pub const MARKET_MILLIS: i64 = 1_000;

// ---------------------------------------------------------------- events (clients subscribe to rollup logs)

#[event]
pub struct RoomOpened { pub room: Pubkey, pub id: u64, pub mode: u8, pub humans: u8 }
#[event]
pub struct RoomSeeded { pub room: Pubkey, pub on_rollup: bool }
#[event]
pub struct RoomStarted { pub room: Pubkey, pub ends_at: i64 }
#[event]
pub struct Listed {
    pub room: Pubkey,
    pub creatures: [u8; STREET_SLOTS],
    pub sockets: [u8; STREET_SLOTS],
    pub vault_stocked: bool,
    pub dev_hour: bool,
}
#[event]
pub struct VaultRevealed { pub room: Pubkey, pub creature: u8, pub slot: u8 }
#[event]
pub struct InsiderFound { pub room: Pubkey, pub seat: u8, pub creature: u8, pub x: i32, pub z: i32 }
#[event]
pub struct Owned { pub room: Pubkey, pub seat: u8, pub creature: u8 }
#[event]
pub struct MoonswapPaid { pub room: Pubkey, pub seat: u8, pub inputs: [u8; 3], pub fee: u64, pub out_tier: u8 }
#[event]
pub struct MoonswapLanded { pub room: Pubkey, pub seat: u8, pub creature: u8, pub to: u8 }
#[event]
pub struct AirdropLanded { pub room: Pubkey, pub seat: u8, pub creature: u8, pub to: u8, pub n: u16 }
#[event]
pub struct NextCycle { pub room: Pubkey, pub seat: u8, pub r: u16 }
#[event]
pub struct Insured { pub room: Pubkey, pub seat: u8, pub pad: u8, pub premium: u64, pub until: i64 }
#[event]
pub struct Stored { pub room: Pubkey, pub seat: u8, pub from: u8, pub to: u8 }
#[event]
pub struct SecretSealed { pub room: Pubkey, pub permission: Pubkey }
#[event]
pub struct DropAction {pub room:Pubkey,pub id:u8,pub listing:u8,pub creature:u8,pub action:u8,pub seat:u8,pub from:u8,pub slot:u8,pub at:i64}
#[event]
pub struct DropSummary {pub room:Pubkey,pub count:u8}
#[event]
pub struct WaveAtBell {pub room:Pubkey,pub wave:u16,pub swept:u8,pub sheltered:u8,pub outside:u8,pub end:i64,pub points:[u32;8]}
#[event]
pub struct Grabbed { pub room: Pubkey, pub seat: u8, pub creature: u8, pub slot: u8 }
#[event]
pub struct Placed { pub room: Pubkey, pub seat: u8, pub creature: u8, pub pad: u8 }
#[event]
pub struct Yoinked { pub room: Pubkey, pub thief: u8, pub victim: u8, pub creature: u8 }
#[event]
pub struct Rugged { pub room: Pubkey, pub thief: u8, pub victim: u8, pub creature: u8, pub bonus: u64 }
#[event]
pub struct Tagged { pub room: Pubkey, pub owner: u8, pub thief: u8, pub creature: u8 }
#[event]
pub struct Swept { pub room: Pubkey, pub seat: u8, pub lost: u8 }
#[event]
pub struct CrashSiren { pub room: Pubkey, pub n: u16, pub launch: i64, pub v_bp: u16, pub height_cm: u32, pub speed_mmps: u32, pub mega: bool, /// 0 Slow, 1 Medium, 2 Fast
    pub kind: u8 }
#[event]
pub struct CrashClear { pub room: Pubkey, pub n: u16, pub saved: u8, pub safe_mask: u8, pub swept_mask: u8 }
#[event]
pub struct BloodInTheStreets { pub room: Pubkey, pub at: i64 }
#[event]
pub struct GreenCandleRain { pub room: Pubkey, pub start: i64 }
#[event]
pub struct RainCoin { pub room: Pubkey, pub seat: u8, pub coin: u8, pub value: u64 }
#[event]
pub struct VaultOpened { pub room: Pubkey, pub seat: u8, pub until: i64 }
#[event]
pub struct Liquidated { pub room: Pubkey, pub seat: u8, pub creature: u8, pub lev: u8, pub entry: u64, pub price: u64, pub runaway: u32 }
#[event]
pub struct RunawayCaught { pub room: Pubkey, pub seat: u8, pub runaway: u32, pub creature: u8 }
#[event]
pub struct SendItDone { pub room: Pubkey, pub seat: u8, pub pad: u8 }
#[event]
pub struct SentIt { pub room: Pubkey, pub seat: u8, pub pad: u8, pub lev: u8, pub entry: u64 }
#[event]
pub struct Sold { pub room: Pubkey, pub seat: u8, pub creature: u8, pub value: u64 }
#[event]
pub struct YoinkAlert { pub room: Pubkey, pub thief: u8, pub victim: u8, pub pad: u8, pub hold_ms: u32, pub bounty: bool }
#[event]
pub struct YoinkBroken { pub room: Pubkey, pub thief: u8, pub victim: u8, pub pad: u8 }
#[event]
pub struct LockedUp { pub room: Pubkey, pub seat: u8, pub until: i64 }
#[event]
pub struct TieOrder { pub room:Pubkey, pub ranks:[u8;8] }
#[event]
pub struct GameOver { pub room: Pubkey, pub winner: u8, pub points: [u32; 8], pub wen: [u64; 8], pub deliveries: [u16;8] }

#[ephemeral]
#[program]
pub mod crasho {
    use super::*;

    // ============================================================ Solana: setup

    #[allow(clippy::too_many_arguments)]
    pub fn initialize(
        ctx: Context<Initialize>,
        host: Pubkey,
        er_validator: Pubkey,
        vrf_queue: Pubkey,
        er_vrf_queue: Pubkey,
        match_secs: u32,
        slot_ms: u16,
    ) -> Result<()> {
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.host = host;
        c.er_validator = er_validator;
        c.vrf_queue = vrf_queue;
        c.er_vrf_queue = er_vrf_queue;
        c.match_secs = match_secs.clamp(60, 3_600);
        c.slot_ms = slot_ms.clamp(10, 1_000);
        c.sol_feed = FEEDS[0];
        c.max_price_age = 30;
        c.bump = ctx.bumps.config;
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn update_config(ctx: Context<AdminOnly>, host: Pubkey, er_validator: Pubkey,
        vrf_queue: Pubkey, er_vrf_queue: Pubkey, match_secs: u32, slot_ms: u16, dev_hour: bool, admin: Pubkey) -> Result<()> {
        require!([admin,host,er_validator,vrf_queue,er_vrf_queue].iter().all(|k| *k != Pubkey::default())
            && (60..=3600).contains(&match_secs) && (10..=1000).contains(&slot_ms), CrashoError::Unauthorized);
        ctx.accounts.pending.set_inner(PendingConfig { host,er_validator,vrf_queue,er_vrf_queue,match_secs,slot_ms,dev_hour,admin,
            after: Clock::get()?.unix_timestamp + 86400 });
        Ok(())
    }

    pub fn apply_config(ctx: Context<ApplyConfig>) -> Result<()> {
        let p=&ctx.accounts.pending;
        require!(Clock::get()?.unix_timestamp >= p.after, CrashoError::NotOver);
        let c=&mut ctx.accounts.config;
        c.admin=p.admin; c.host=p.host; c.er_validator=p.er_validator; c.vrf_queue=p.vrf_queue;
        c.er_vrf_queue=p.er_vrf_queue; c.match_secs=p.match_secs; c.slot_ms=p.slot_ms; c.dev_hour=p.dev_hour;
        Ok(())
    }

    /// Creates the keeper (it signs and pays for room cranks on the rollup) with `lamports` for commit fees.
    pub fn init_keeper(ctx: Context<InitKeeper>, lamports: u64) -> Result<()> {
        ctx.accounts.keeper.bump = ctx.bumps.keeper;
        if lamports > 0 {
            anchor_lang::system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.to_account_info(),
                    anchor_lang::system_program::Transfer {
                        from: ctx.accounts.admin.to_account_info(),
                        to: ctx.accounts.keeper.to_account_info(),
                    },
                ),
                lamports,
            )?;
        }
        Ok(())
    }

    pub fn delegate_keeper(ctx: Context<DelegateKeeper>) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        ctx.accounts.delegate_keeper(
            &ctx.accounts.admin,
            &[KEEPER_SEED],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    /// Admin, on Solana: the market history account every room reads.
    pub fn init_market(ctx: Context<InitMarket>) -> Result<()> {
        ctx.accounts.market.load_init()?.bump = ctx.bumps.market;
        Ok(())
    }

    pub fn delegate_market(ctx: Context<DelegateMarket>) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        ctx.accounts.delegate_market(
            &ctx.accounts.admin,
            &[MARKET_SEED],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    /// Records MagicBlock oracle observations (`remaining_accounts`: any of the catalog feeds) into the market history.
    /// The keeper's crank sends it every second; anyone may (a second call in the same second changes nothing a room
    /// reads, and only fresh, genuine observations are accepted).
    pub fn market_tick<'info>(ctx: Context<'_, '_, 'info, 'info, MarketTick<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let mut m = ctx.accounts.market.load_mut()?;
        for info in ctx.remaining_accounts.iter() {
            let Some(c) = FEEDS.iter().position(|f| *f == info.key()) else {
                return err!(CrashoError::FeedMismatch);
            };
            if let Ok((px, ts)) = price::read(info, &FEEDS[c]) {
                market::record(&mut m, c, px, ts, now);
            }
        }
        Ok(())
    }

    /// Host, on the rollup: schedules the keeper's market crank (part `part` of the feeds in `remaining_accounts`, once
    /// a second for `iterations` seconds).
    pub fn schedule_market<'info>(ctx: Context<'_, '_, 'info, 'info, ScheduleMarket<'info>>, part: u8, iterations: i64) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        require!(!ctx.remaining_accounts.is_empty(), CrashoError::FeedMismatch);
        let mut metas = vec![AccountMeta::new(ctx.accounts.market.key(), false)];
        let mut infos = vec![ctx.accounts.market.to_account_info()];
        for f in ctx.remaining_accounts.iter() {
            require!(FEEDS.contains(&f.key()), CrashoError::FeedMismatch);
            metas.push(AccountMeta::new_readonly(f.key(), false));
            infos.push(f.clone());
        }
        let ix = Instruction { program_id: crate::ID, accounts: metas, data: anchor_lang::InstructionData::data(&crate::instruction::MarketTick {}) };
        let id = market_task_id(&ctx.accounts.market.key(), part);
        schedule(&ctx.accounts.keeper, ctx.accounts.magic_program.to_account_info(), id, ix, infos, MARKET_MILLIS, iterations.clamp(1, 86_400))
    }

    /// Anyone (the matchmaker sponsors it) creates `owner`'s profile; only the owner can rename it later.
    pub fn create_profile(ctx: Context<CreateProfile>, owner: Pubkey, name: [u8; 16]) -> Result<()> {
        let p = &mut ctx.accounts.profile;
        p.owner = owner;
        p.name = name;
        p.bump = ctx.bumps.profile;
        Ok(())
    }

    pub fn rename(ctx: Context<Rename>, name: [u8; 16]) -> Result<()> {
        ctx.accounts.profile.name = name;
        Ok(())
    }

    // ============================================================ Solana: a match is born

    /// The matchmaker seats `players` (1-8 humans); bots, run by the host, fill the other seats.
    pub fn init_policy(ctx: Context<InitPolicy>, game: Pubkey, mint: Pubkey, first_week: u64, first_board: u64) -> Result<()> {
        ctx.accounts.policy.set_inner(Policy {game,mint,first_week,first_board});
        Ok(())
    }

    pub fn open_total(_ctx: Context<OpenTotal>, _owner: Pubkey, _week: u64) -> Result<()> { Ok(()) }

    pub fn redeem<'info>(ctx: Context<'_, '_, 'info, 'info, Redeem<'info>>, seat: u8, wen: bool) -> Result<()> {
        rewards::submit(ctx, seat, wen)
    }

    pub fn soar_admin<'info>(ctx: Context<'_, '_, 'info, 'info, SoarAdmin<'info>>, data: Vec<u8>) -> Result<()> {
        rewards::maintenance(ctx,data)
    }

    pub fn fund_night(ctx:Context<FundNight>,_id:[u8;16],start:i64,expires:i64,quote:[u8;32])->Result<()> {
        let a=ctx.accounts;
        let now=Clock::get()?.unix_timestamp;
        require!(now<expires && expires<=start && start<=now+15*86400 && a.sponsor.key()!=a.treasury.key(),CrashoError::WrongStatus);
        a.night.set_inner(Night{sponsor:a.sponsor.key(),treasury:a.treasury.key(),quote,start,room:Pubkey::default(),disposition:0});
        anchor_lang::system_program::transfer(CpiContext::new(a.system_program.to_account_info(),
            anchor_lang::system_program::Transfer{from:a.sponsor.to_account_info(),to:a.night.to_account_info()}),booking::PRICE)
    }
    pub fn refund_night(ctx:Context<RefundNight>)->Result<()> {
        booking::pay(&mut ctx.accounts.night,&ctx.accounts.sponsor,true)
    }
    pub fn deliver_night(ctx:Context<DeliverNight>)->Result<()> {booking::deliver(ctx.accounts)}

    pub fn init_council(ctx:Context<InitCouncil>,reviewers:[Pubkey;3])->Result<()> {
        for (i,k) in reviewers.iter().enumerate(){
            require!(*k!=Pubkey::default() && !reviewers[..i].contains(k),CrashoError::Unauthorized);
        }
        ctx.accounts.council.reviewers=reviewers;
        Ok(())
    }
    pub fn approve_release(ctx:Context<ApproveRelease>,digest:[u8;32],slot:u64,authority:Pubkey)->Result<()> {
        let a=ctx.accounts;
        let pair=[a.first.key(),a.second.key()];
        // Allow reviewers to pre-approve the governance PDA before handover.
        // Activation still requires the loader to name exactly that authority.
        require!(quorum(&a.council,pair) && slot==a.program_data.slot && authority!=Pubkey::default(),CrashoError::Unauthorized);
        a.release.set_inner(Release{digest,deployed:slot,after:Clock::get()?.unix_timestamp+RELEASE_DELAY_SECS,activated:0,retired:0,
            reviewers:pair,authority});
        Ok(())
    }
    pub fn activate_release(ctx:Context<ActivateRelease>)->Result<()> {
        let a=ctx.accounts;
        let clock=Clock::get()?;
        require!(a.release.activated==0 && clock.unix_timestamp>=a.release.after && a.release.deployed==a.program_data.slot &&
            a.program_data.upgrade_authority_address==Some(a.release.authority),CrashoError::WrongStatus);
        if let Some(old)=&mut a.previous {
            require!(old.key()==a.council.active && old.deployed<a.release.deployed,CrashoError::WrongStatus);
            old.retired=a.release.deployed;
        } else {require!(a.council.active==Pubkey::default(),CrashoError::WrongStatus);}
        a.release.activated=clock.slot;
        a.council.active=a.release.key();
        Ok(())
    }

    pub fn open_room(ctx: Context<OpenRoom>, id: u64, mode: u8, players: Vec<Pubkey>) -> Result<()> {
        require!(!players.is_empty() && players.len() <= SEATS, CrashoError::BadSeats);
        require!(mode == 0 || (mode == 1 && players.len()==1), CrashoError::WrongStatus);
        rewards::reserve(&mut ctx.accounts.pool, &ctx.accounts.policy, &ctx.accounts.vault, &ctx.accounts.mint, players.len())?;
        ctx.accounts.receipt.policy = 2;
        let host = ctx.accounts.host.key();
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        // Never recreate a closed PDA against which an unexpired join was signed.
        require!(id == ctx.accounts.config.rooms, CrashoError::WrongStatus);
        ctx.accounts.config.rooms = id + 1;
        let mut r = ctx.accounts.room.load_init()?;
        ctx.accounts.receipt.room = room_key;
        let release=&ctx.accounts.release;
        require!(release.activated>0 && release.retired==0 && release.deployed==ctx.accounts.program_data.slot && ctx.accounts.program_data.upgrade_authority_address==Some(release.authority),CrashoError::WrongStatus);
        let receipt=ctx.accounts.receipt.to_account_info();
        let mut bytes=receipt.try_borrow_mut_data()?;
        bytes[497..529].copy_from_slice(&release.digest);
        bytes[529..537].copy_from_slice(&Clock::get()?.slot.to_le_bytes());
        drop(bytes);
        require!(ctx.remaining_accounts.len()<=1,CrashoError::BadSeats);
        if let Some(night)=ctx.remaining_accounts.first(){
            booking::bind(night,room_key,now,players.len())?;
        }
        for (i, owner) in players.iter().enumerate() {
            require!(*owner != Pubkey::default() && *owner != host && !players[..i].contains(owner), CrashoError::BadSeats);
        }
        r.id = id;
        r.bump = ctx.bumps.room;
        r.status = if players.len()==SEATS {room_status::SEEDED} else {room_status::OPEN};
        r.mode = mode;
        r.humans = players.len() as u8;
        r.created = now;
        for i in 0..SEATS {
            if i < players.len() {
                r.players[i] = players[i];
            } else {
                r.players[i] = host;
                r.bots |= 1 << i;
            }
        }
        emit!(RoomOpened { room: room_key, id, mode, humans: players.len() as u8 });
        Ok(())
    }

    /// Atomic batch. No live avatar can be reinitialized, even by the host.
    pub fn spawn_runners(ctx: Context<RoomRunners>) -> Result<()> {
        let a = &ctx.accounts;
        let r = a.room.load()?;
        require!(r.status == room_status::SEEDED, CrashoError::WrongStatus);
        let space = (8 + Avatar::INIT_SPACE) as u32;
        let runners = [
            (&a.a0, ctx.bumps.a0),
            (&a.a1, ctx.bumps.a1),
            (&a.a2, ctx.bumps.a2),
            (&a.a3, ctx.bumps.a3),
            (&a.a4, ctx.bumps.a4),
            (&a.a5, ctx.bumps.a5),
            (&a.a6, ctx.bumps.a6),
            (&a.a7, ctx.bumps.a7),
        ];
        for (i, (account, bump)) in runners.into_iter().enumerate() {
            a.magic(account, i as u8, bump, Some(space))?;
            let avatar = Avatar {
                room: a.room.key(), seat: i as u8, authority: r.players[i],
                bot: r.bots & (1 << i) != 0, x: BASES[i].0, z: BASES[i].1, bump,
                ..Default::default()
            };
            avatar.try_serialize(&mut &mut account.try_borrow_mut_data()?[..])?;
        }
        Ok(())
    }

    pub fn despawn_runners(ctx: Context<RoomRunners>) -> Result<()> {
        let a = &ctx.accounts;
        require!(matches!(a.room.load()?.status, room_status::ENDED | room_status::SETTLED), CrashoError::WrongStatus);
        for (i, account) in [&a.a0,&a.a1,&a.a2,&a.a3,&a.a4,&a.a5,&a.a6,&a.a7].into_iter().enumerate() {
            a.magic(account, i as u8, 0, None)?;
        }
        Ok(())
    }

    /// Asks MagicBlock VRF (Solana queue) for the room's seed.
    pub fn request_seed(ctx: Context<RequestSeed>, caller_seed: [u8; 32]) -> Result<()> {
        require_keys_eq!(ctx.accounts.oracle_queue.key(), ctx.accounts.config.vrf_queue, CrashoError::InvalidQueue);
        let room = ctx.accounts.room.key();
        {
            let mut r = ctx.accounts.room.load_mut()?;
            require!(r.status == room_status::OPEN, CrashoError::WrongStatus);
            require!(r.vrf_pending == 0, CrashoError::VrfInflight);
            r.vrf_pending = 1;
        }
        let ix = vrf_request(
            ctx.accounts.host.key(),
            ctx.accounts.oracle_queue.key(),
            instruction::SeedCallback::DISCRIMINATOR.to_vec(),
            hashv(&[&caller_seed, room.as_ref(), &Clock::get()?.slot.to_le_bytes()]).to_bytes(),
            room,
            None,
        );
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.host.to_account_info(), &ix)?;
        Ok(())
    }

    /// VRF callback (only MagicBlock's VRF program can sign as VRF_IDENTITY).
    pub fn seed_callback(ctx: Context<SeedCallback>, randomness: [u8; 32]) -> Result<()> {
        let room = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::OPEN && r.vrf_pending != 0, CrashoError::WrongStatus);
        r.vrf_pending = 0;
        r.seed = randomness;
        r.status = room_status::SEEDED;
        emit!(RoomSeeded { room, on_rollup: false });
        Ok(())
    }

    /// Host, on Solana: the room's private RoomSecret, pre-funded with the rent of its MagicBlock permission (it pays
    /// for that itself on the rollup).
    pub fn open_secret(ctx: Context<OpenSecret>, _id: u64) -> Result<()> {
        require!(ctx.accounts.room.load()?.status <= room_status::SEEDED, CrashoError::WrongStatus);
        {
            let mut sc = ctx.accounts.secret.load_init()?;
            sc.room = ctx.accounts.room.key();
            sc.bump = ctx.bumps.secret;
        }
        let mut header=replay::header();
        {
            let r=ctx.accounts.room.load()?;
            require!(r.status==room_status::SEEDED && r.nonce==3*(8-r.humans as u32), CrashoError::WrongStatus);
            header.extend([4,8-r.humans]);
            header.extend(r.seed);
            for j in 0..(8-r.humans as usize) {
                header.extend(&r.street[j]._pad[1..5]);
            }
        }
        replay::append(&ctx.accounts.secret.to_account_info(), &header)?;
        let rent = ephemeral_rollups_sdk::ephemeral_accounts::rent(EphemeralPermission::size_of(0) as u32);
        anchor_lang::system_program::transfer(
            CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                anchor_lang::system_program::Transfer {
                    from: ctx.accounts.host.to_account_info(),
                    to: ctx.accounts.secret.to_account_info(),
                },
            ),
            rent,
        )
    }

    /// Host, on Solana: hands the RoomSecret to the pinned (TEE) rollup validator (before the room).
    pub fn delegate_secret(ctx: Context<DelegateSecret>, _id: u64) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        let room = ctx.accounts.room.key();
        ctx.accounts.delegate_secret(
            &ctx.accounts.host,
            &[SECRET_SEED, room.as_ref()],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    /// Host, on the rollup: makes the RoomSecret private (a MagicBlock access-control permission with no members: no
    /// RPC client, the host included, can read it; only this program writes it).
    pub fn seal_secret(ctx: Context<SealSecret>) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        let room = ctx.accounts.room.key();
        let bump = {
            let sc = ctx.accounts.secret.load()?;
            require!(sc.sealed == 0, CrashoError::WrongStatus);
            sc.bump
        };
        CreateEphemeralPermissionCpi {
            payer: ctx.accounts.secret.to_account_info(),
            permissioned_account: ctx.accounts.secret.to_account_info(),
            permission: ctx.accounts.permission.to_account_info(),
            vault: ctx.accounts.ephemeral_vault.to_account_info(),
            magic_program: ctx.accounts.magic_program.to_account_info(),
            permission_program: ctx.accounts.permission_program.to_account_info(),
            args: EphemeralMembersArgs { is_private: true, members: vec![] },
        }
        .invoke_signed(&[&[SECRET_SEED, room.as_ref(), &[bump]]])?;
        ctx.accounts.secret.load_mut()?.sealed = 1;
        emit!(SecretSealed { room, permission: ctx.accounts.permission.key() });
        Ok(())
    }

    /// Rollup, after the bell: commits the RoomSecret back to Solana (its draws are history now; anyone may
    /// audit them) so close_room can reclaim its rent.
    pub fn release_secret(ctx: Context<ReleaseSecret>) -> Result<()> {
        // The historical account name "host" is the caller paying for
        // this commit. Only a terminal room can be swept by a third party.
        if ctx.accounts.host.key() != ctx.accounts.config.host {
            let (status, _, _) = room_clock(&ctx.accounts.room.to_account_info())
                .ok_or(CrashoError::WrongStatus)?;
            require!(matches!(status, room_status::ENDED | room_status::SETTLED), CrashoError::NotOver);
        }
        safety::release_clock(room_clock(&ctx.accounts.room.to_account_info()), Clock::get()?.unix_timestamp)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.host.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.secret.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    pub fn delegate_room(ctx: Context<DelegateRoom>, id: u64) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        {
            let data = ctx.accounts.room.try_borrow_data()?;
            require!(data.len() == ROOM_SPACE && data[..8] == *Room::DISCRIMINATOR, CrashoError::WrongStatus);
            require!(data[8 + core::mem::offset_of!(Room, status)] == room_status::SEEDED, CrashoError::WrongStatus);
        }
        ctx.accounts.delegate_room(
            &ctx.accounts.host,
            &[ROOM_SEED, &id.to_le_bytes()],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    pub fn delegate_avatar(ctx: Context<DelegateAvatar>, _id: u64, seat: u8) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        let room = ctx.accounts.room.key();
        ctx.accounts.delegate_avatar(
            &ctx.accounts.host,
            &[AVATAR_SEED, room.as_ref(), &[seat]],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    // ============================================================ Solana: Homes

    /// Anyone (the matchmaker sponsors it) creates `owner`'s persistent Home: 3 floors of 4 spots (the ground floor
    /// free), the bank, upgrades and long-game progress, and the 600 s new-player shield.
    pub fn create_home(ctx: Context<CreateHome>, owner: Pubkey) -> Result<()> {
        let mut h = ctx.accounts.home.load_init()?;
        h.owner = owner;
        h.shield_ms = PLAYER_SHIELD_MS;
        h.last_settled = Clock::get()?.unix_timestamp;
        h.bump = ctx.bumps.home;
        Ok(())
    }

    /// Host, on Solana: seats a human's Home in a seeded room before it is delegated. A Home is in one room at a time.
    pub fn join_home(ctx: Context<JoinHome>, _id: u64, seat: u8) -> Result<()> {
        let s = seat as usize;
        let room_key = ctx.accounts.room.key();
        let home_key = ctx.accounts.home.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::SEEDED, CrashoError::WrongStatus);
        require!(s < SEATS && r.bots & (1 << s) == 0, CrashoError::BadSeats);
        let mut h = ctx.accounts.home.load_mut()?;
        require!(h.bot == 0 && h.owner == r.players[s], CrashoError::WrongHome);
        let expected = Pubkey::create_program_address(&[HOME_SEED, h.owner.as_ref(), &[h.bump]], &crate::ID)
            .map_err(|_| error!(CrashoError::WrongHome))?;
        require_keys_eq!(home_key, expected, CrashoError::WrongHome);
        require!(h.in_room == Pubkey::default(), CrashoError::HomeBusy);
        authorize_owner(&h.owner, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        safety::reset(&mut h, Clock::get()?.unix_timestamp);
        h.in_room = room_key;
        h.seat = seat;
        h.robbed_by = 0;
        r.homes[s] = home_key;
        Ok(())
    }

    /// Host, on Solana: a bot seat's throwaway Home, with three starter brainrots rolled from the room's VRF seed (bots
    /// are established residents, so there is something to raid from the first minute).
    pub fn open_bot_home(ctx: Context<OpenBotHome>, _id: u64, seat: u8) -> Result<()> {
        let s = seat as usize;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::SEEDED, CrashoError::WrongStatus);
        require!(rewards::next_bot(&r, s) && r.bots & (1 << s) != 0, CrashoError::BadSeats);
        let mut h = ctx.accounts.home.load_init()?;
        h.owner = ctx.accounts.host.key();
        h.in_room = room_key;
        h.seat = seat;
        h.bot = 1;
        h.last_settled = now;
        h.bump = ctx.bumps.home;
        for (p, slot) in [(0usize, 0usize), (1, 3), (2, 6)] {
            let rand = game::spawn_rand(&mut r, slot);
            let t = if slot == 6 { 1 } else { 0 };
            game::set_pad(&mut h, p, species_of(t, u64::from_le_bytes(rand[..8].try_into().unwrap())), now - FRESH_SAFE);
        }
        // Capture actual initialization order and pad outcomes before street generation.
        let j=(r.nonce/3-1) as usize;
        r.street[j]._pad[1..5].copy_from_slice(&[seat,h.pads[0].creature,h.pads[1].creature,h.pads[2].creature]);
        r.homes[s] = ctx.accounts.home.key();
        Ok(())
    }

    /// Host: delegates a joined human Home to the rollup with its room (before the room itself).
    pub fn delegate_home(ctx: Context<DelegateHome>, _id: u64, owner: Pubkey) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        home_is_in(&ctx.accounts.home, &ctx.accounts.room.key())?;
        ctx.accounts.delegate_home(
            &ctx.accounts.host,
            &[HOME_SEED, owner.as_ref()],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    /// Host: delegates a bot seat's Home.
    pub fn delegate_bot_home(ctx: Context<DelegateBotHome>, _id: u64, seat: u8) -> Result<()> {
        let validator = pinned(&ctx.accounts.config)?;
        let room = ctx.accounts.room.key();
        home_is_in(&ctx.accounts.home, &room)?;
        ctx.accounts.delegate_home(
            &ctx.accounts.host,
            &[BOT_HOME_SEED, room.as_ref(), &[seat]],
            DelegateConfig { validator: Some(validator), ..Default::default() },
        )?;
        Ok(())
    }

    /// The owner or the host, on Solana: frees a Home that joined a room which never started, or came back without
    /// being cleared (after RECOVER_AFTER), so a dead matchmaking run can't lock anyone's base.
    pub fn unjoin_home(ctx: Context<UnjoinHome>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let signer = ctx.accounts.signer.key();
        let mut h = ctx.accounts.home.load_mut()?;
        require!(signer == h.owner || signer == ctx.accounts.config.host, CrashoError::Unauthorized);
        require_keys_eq!(ctx.accounts.room.key(), h.in_room, CrashoError::WrongHome);
        let room = ctx.accounts.room.to_account_info();
        // Only the owner may clear a closed (system-owned empty) PDA. A delegated
        // room or a malformed program account is never proof that play ended.
        if !closed_rescue(
            signer,
            h.owner,
            *room.owner,
            room.data_is_empty(),
            room.lamports(),
            h.in_room,
        ) {
            safety::release_clock(room_clock(&room), now)?;
        }
        safety::release(&mut h, now);
        Ok(())
    }

    /// A session can rescue only its own human Home, after the bell or the recovery timeout.
    pub fn owner_release_home(ctx: Context<OwnerReleaseHome>) -> Result<()> {
        let a = &ctx.accounts;
        let now = Clock::get()?.unix_timestamp;
        {
            let mut h = a.home.load_mut()?;
            require!(h.bot == 0 && h.in_room == a.room.key(), CrashoError::WrongHome);
            authorize_owner(&h.owner, &a.signer.key(), &a.session_token)?;
            let clock = room_clock(&a.room);
            // A timeout first runs EndRoom with every original seat. This commits
            // all outstanding insurance and clears reservations before any escape.
            require!(!matches!(clock,Some((room_status::LIVE,_,_))), CrashoError::NotOver);
            safety::release_clock(clock, now)?;
            safety::release(&mut h, now);
        }
        MagicIntentBundleBuilder::new(
            a.signer.to_account_info(),
            a.magic_context.to_account_info(),
            a.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[a.home.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    /// Host recovery before delegation. The base runtime enforces program ownership.
    pub fn abort_room_base(ctx: Context<AbortRoomBase>) -> Result<()> {
        let mut r = ctx.accounts.room.load_mut()?;
        safety::abort(&mut r)
    }

    // ============================================================ Rollup: the match

    /// Starts a seeded room and schedules its MagicBlock crank (500 ms ticks and a separate bell).
    /// `remaining_accounts`: the 8 avatars, then the 8 Homes, in seat order.
    pub fn start_room<'info>(ctx: Context<'_, '_, 'info, 'info, StartRoom<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let c = &ctx.accounts.config;
        require_keys_eq!(ctx.accounts.host.key(), c.host, CrashoError::NotHost);
        let room_key = ctx.accounts.room.key();
        require!(ctx.remaining_accounts.len() == 2 * SEATS, CrashoError::WrongAvatar);
        check_avatars(&ctx.remaining_accounts[..SEATS], &room_key)?;
        let sol = {
            let m = ctx.accounts.market.load()?;
            let p = market::live(&m, 0, now).ok_or(error!(CrashoError::NoPrice))?;
            (p, m.ts[0])
        };
        {
            let sc = ctx.accounts.secret.load()?;
            // street draws need a private, VRF-seeded stream
            require!(sc.sealed == 1 && sc.seeded == 1, CrashoError::SecretNotReady);
        }
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::SEEDED, CrashoError::WrongStatus);
        for (i, info) in ctx.remaining_accounts[SEATS..].iter().enumerate() {
            require_keys_eq!(info.key(), r.homes[i], CrashoError::WrongHome);
            let h = AccountLoader::<Home>::try_from(info)?;
            require_keys_eq!(h.load()?.in_room, room_key, CrashoError::WrongHome);
        }
        let week = ctx.accounts.week.load()?;
        safety::week(ctx.accounts.week.key(), week.n, now + c.match_secs as i64)?;
        for l in &mut r.street { l._pad = [0;6]; }
        // Preserve the deployed Room layout. The public starter seed is already in the sealed transcript.
        if ctx.accounts.secret.to_account_info().try_borrow_data()?.get(SECRET_SPACE+3)==Some(&5) {
            let ranks=game::tie_ranks(room_key,&ctx.accounts.secret.load()?.seed);
            r.seed=[0;32];
            r.seed[..8].copy_from_slice(&ranks);
            r.nonce|=game::TIE_V5;
        }
        r.status = room_status::LIVE;
        r.winner = 255; // unarmed until the one fixed Bell task commits
        r.started = now;
        r.ends_at = now + c.match_secs as i64;
        r.crash_at = now + FIRST_LAUNCH - CRASH_WARN;
        r.next_listing = now;
        r.last_income = now;
        r.sol = sol.into();
        r.ev_back = 1;
        r.plate_armed = 1;
        emit!(RoomStarted {
            room: room_key,
            ends_at: r.ends_at
        });
        drop(r);

        // Writability is fixed when a crank is scheduled. Use a second, one-shot
        // task for the commit instead of locking the global fee vault twice a second.
        let a = &ctx.accounts;
        let mut ordinary = vec![
            a.keeper.to_account_info(),
            a.config.to_account_info(),
            a.room.to_account_info(),
            a.market.to_account_info(),
            a.secret.to_account_info(),
            a.instructions.to_account_info(),
            a.oracle_queue.to_account_info(),
            a.magic_program.to_account_info(),
            a.program_identity.to_account_info(),
            a.vrf_program.to_account_info(),
            a.slot_hashes.to_account_info(),
            a.system_program.to_account_info(),
        ];
        ordinary.extend_from_slice(ctx.remaining_accounts);
        let ix = Instruction {
            program_id: crate::ID,
            accounts: tick_metas(&ordinary.iter().map(|x| x.key()).collect::<Vec<_>>()),
            data: anchor_lang::InstructionData::data(&crate::instruction::Tick {}),
        };
        let duration = c.match_secs as i64 * 1000;
        schedule(
            &a.keeper,
            a.magic_program.to_account_info(),
            task_id(&room_key),
            ix,
            ordinary,
            TICK_MILLIS as i64,
            (duration / TICK_MILLIS as i64).max(1),
        )?;
        Ok(())
    }

    /// Rollup, any keeper: schedule the room's bell (commit, settle and release at the end of play). Split from
    /// start_room so each transaction stays under the size and default compute limits with eight seats.
    pub fn arm_bell<'info>(ctx: Context<'_, '_, 'info, 'info, ArmBell<'info>>) -> Result<()> {

        let room_key = ctx.accounts.room.key();
        require!(ctx.remaining_accounts.len() == 2 * SEATS, CrashoError::WrongAvatar);
        check_avatars(&ctx.remaining_accounts[..SEATS], &room_key)?;
        {
            let mut r = ctx.accounts.room.load_mut()?;
            require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
            if r.winner==254 {return Ok(())}
            require!(r.winner==255 && Clock::get()?.unix_timestamp < r.ends_at, CrashoError::WrongStatus);
            r.winner=254; // rolled back with scheduling on any error
            for (i, info) in ctx.remaining_accounts[SEATS..].iter().enumerate() {
                require_keys_eq!(info.key(), r.homes[i], CrashoError::WrongHome);
            }
        }
        let a = &ctx.accounts;
        let duration = (a.room.load()?.ends_at - Clock::get()?.unix_timestamp).max(0) * 1000;
        let mut bell = vec![
            a.keeper.to_account_info(),
            a.config.to_account_info(),
            a.room.to_account_info(),
            a.magic_fee_vault.to_account_info(),
            a.instructions.to_account_info(),
            a.magic_program.to_account_info(),
            a.magic_context.to_account_info(),
        ];
        bell.extend_from_slice(ctx.remaining_accounts);
        let accounts = bell
            .iter()
            .enumerate()
            .map(|(i, x)| match i {
                1 | 4 | 5 => AccountMeta::new_readonly(x.key(), false),
                _ => AccountMeta::new(x.key(), false),
            })
            .collect();
        let ix = Instruction {
            program_id: crate::ID,
            accounts,
            data: anchor_lang::InstructionData::data(&crate::instruction::Bell {}),
        };
        schedule(
            &a.keeper,
            a.magic_program.to_account_info(),
            task_id(&a.secret.key()),
            ix,
            bell,
            duration + BELL_SLACK_MILLIS,
            2,
        )
    }

    pub fn tick<'info>(ctx: Context<'_, '_, 'info, 'info, Tick<'info>>) -> Result<()> {
        let room_key = ctx.accounts.room.key();
        let height = anchor_lang::solana_program::instruction::get_stack_height();
        require!(
            scheduled_by_keeper(&ctx.accounts.instructions, &ctx.accounts.keeper.key(), &room_key, height)?,
            CrashoError::NotScheduler
        );
        let clock = Clock::get()?;
        let now = clock.unix_timestamp;
        {
            let mut r = ctx.accounts.room.load_mut()?;
            if safety::playing(&r, now).is_err() {
                return Ok(());
            }
            if !safety::tick_slot(&mut r, clock.slot, ctx.accounts.config.slot_ms)? {
                return Ok(());
            }
        }
        let m = ctx.accounts.market.load()?;
        let mut sc = ctx.accounts.secret.load_mut()?;
        let before = ctx.accounts.room.load()?.crashes;
        let mut changes = replay::Changes::default();
        play_tick(&ctx.accounts.room, ctx.remaining_accounts, |r, avatars, homes| {
            game::run_tick(r, room_key, avatars, homes, &mut sc, &m, now, dev_hour_at(now), &mut changes);
            changes.dirty
        })?;
        drop(sc);
        replay::append(&ctx.accounts.secret.to_account_info(), &changes.draws)?;
        let a = &ctx.accounts;
        let crash = a.room.load()?.crashes;
        if crash != before && now + 3 < a.room.load()?.ends_at {
            // Hydra executes iteration one immediately. Give each siren a distinct task.
            let infos = vec![
                a.keeper.to_account_info(), a.config.to_account_info(), a.room.to_account_info(),
                a.secret.to_account_info(), a.instructions.to_account_info(), a.oracle_queue.to_account_info(),
                a.program_identity.to_account_info(), a.vrf_program.to_account_info(),
                a.slot_hashes.to_account_info(), a.system_program.to_account_info(),
            ];
            let accounts = infos.iter().enumerate().map(|(i, ai)| match i {
                0 | 2 | 5 => AccountMeta::new(ai.key(), false),
                _ => AccountMeta::new_readonly(ai.key(), false),
            }).collect();
            let ix = Instruction { program_id: crate::ID, accounts,
                data: anchor_lang::InstructionData::data(&crate::instruction::CrankReseed { crash }) };
            schedule(&a.keeper, a.magic_program.to_account_info(), task_id(&reseed_task(room_key, crash)),
                ix, infos, TICK_MILLIS as i64, 1)?;
        }
        Ok(())
    }

    pub fn bell<'info>(ctx: Context<'_, '_, 'info, 'info, Bell<'info>>) -> Result<()> {
        let room_key = ctx.accounts.room.key();
        let task = Pubkey::find_program_address(&[SECRET_SEED, room_key.as_ref()], &crate::ID).0;
        let height = anchor_lang::solana_program::instruction::get_stack_height();
        let now = Clock::get()?.unix_timestamp;
        {
            let r = ctx.accounts.room.load()?;
            // A timed-out owner can run the same keeper-funded atomic finish.
            // The seat list and the post-commit settlement are fixed by Room.
            require!(
                (r.status == room_status::LIVE && now >= r.ends_at + RECOVER_AFTER)
                    || scheduled_by_keeper(&ctx.accounts.instructions, &ctx.accounts.keeper.key(), &task, height)?,
                CrashoError::NotScheduler
            );
            // MagicBlock's crank runs a task's first iteration at once (devnet room 74), so the bell task has two
            // iterations: an immediate one that must be a clean no-op, then one a second past the bell. Already ended
            // (the host's fallback) is a no-op too. Only a run close to the bell errors, so the crank retries it.
            if !bell_due(r.status, now, r.ends_at)? {
                return Ok(());
            }
        }
        play_tick(&ctx.accounts.room, ctx.remaining_accounts, |r, avatars, homes| {
            game::finish(r, room_key, avatars, homes, now);
            u8::MAX
        })?;
        let action = {
            let r = ctx.accounts.room.load()?;
            settle_action(&r, room_key, ctx.accounts.keeper.to_account_info())
        };
        MagicIntentBundleBuilder::new(
            ctx.accounts.keeper.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .magic_fee_vault(ctx.accounts.magic_fee_vault.to_account_info())
        .commit_and_undelegate(&[ctx.accounts.room.to_account_info()])
        .add_post_undelegate_actions([action])
        .build_and_invoke_signed(&[&[KEEPER_SEED, &[ctx.accounts.keeper.bump]]])?;
        Ok(())
    }

    /// The host ends a room whose crank never rang the bell (END_GRACE_SECS late). `remaining_accounts`: the 8
    /// avatars, then the 8 Homes.
    pub fn end_room<'info>(ctx: Context<'_, '_, 'info, 'info, EndRoom<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        {
            let r = ctx.accounts.room.load()?;
            require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
            require_keys_eq!(ctx.accounts.host.key(),ctx.accounts.config.host,CrashoError::NotHost);
            require!(now >= r.ends_at + END_GRACE_SECS, CrashoError::NotOver);
        }
        play_tick(&ctx.accounts.room, ctx.remaining_accounts, |r, avatars, homes| {
            game::finish(r, room_key, avatars, homes, now);
            u8::MAX
        })?;
        let action = { let r = ctx.accounts.room.load()?; settle_action(&r, room_key, ctx.accounts.host.to_account_info()) };
        let home = vec![ctx.accounts.room.to_account_info()];
        MagicIntentBundleBuilder::new(
            ctx.accounts.host.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&home)
        .add_post_undelegate_actions([action])
        .build_and_invoke()?;
        Ok(())
    }

    /// Rollup, host only: a room that never started (its start failed after delegation) is marked settled without
    /// touching any profile (nothing was played) and sent home to Solana, so close_room can reclaim it. Its Homes,
    /// avatars and secret come home through the release instructions.
    pub fn abort_room(ctx: Context<EndRoom>) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        {
            let mut r = ctx.accounts.room.load_mut()?;
            safety::abort(&mut r)?;
        }
        let home = vec![ctx.accounts.room.to_account_info()];
        MagicIntentBundleBuilder::new(
            ctx.accounts.host.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&home)
        .build_and_invoke()?;
        Ok(())
    }

    /// Rollup, host only: after the bell, sends up to 4 of a finished room's avatars (`remaining_accounts`) home to
    /// Solana, so close_room can reclaim their rent.
    pub fn release_avatars<'info>(ctx: Context<'_, '_, 'info, 'info, ReleaseAvatars<'info>>) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        let n = ctx.remaining_accounts.len();
        require!((1..=4).contains(&n), CrashoError::WrongAvatar);
        let room_key = ctx.accounts.room.key();
        safety::release_clock(room_clock(&ctx.accounts.room.to_account_info()), Clock::get()?.unix_timestamp)?;
        for info in ctx.remaining_accounts.iter() {
            require_keys_eq!(*info.owner, crate::ID, CrashoError::WrongAvatar);
            // The prefix is shared with pre-upgrade avatars still delegated in rooms 32/33/35.
            let d = info.try_borrow_data()?;
            require!(
                d.len() >= 41 && d[..8] == *Avatar::DISCRIMINATOR && d[8..40] == room_key.to_bytes(),
                CrashoError::WrongAvatar
            );
        }
        let avatars: Vec<AccountInfo<'info>> = ctx.remaining_accounts.to_vec();
        MagicIntentBundleBuilder::new(
            ctx.accounts.host.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&avatars)
        .build_and_invoke()?;
        Ok(())
    }

    /// Rollup, any payer after scoring: sends up to 4 Homes (`remaining_accounts`) back to Solana after the bell, clearing their room
    /// and any reservation. A timed-out LIVE room must score through Bell first.
    pub fn release_homes<'info>(ctx: Context<'_, '_, 'info, 'info, ReleaseAvatars<'info>>) -> Result<()> {
        // The historical account name "host" is the caller paying for
        // this commit. Only a terminal room can be swept by a third party.
        if ctx.accounts.host.key() != ctx.accounts.config.host {
            let (status, _, _) = room_clock(&ctx.accounts.room.to_account_info())
                .ok_or(CrashoError::WrongStatus)?;
            require!(matches!(status, room_status::ENDED | room_status::SETTLED), CrashoError::NotOver);
        }
        let n = ctx.remaining_accounts.len();
        require!((1..=4).contains(&n), CrashoError::WrongHome);
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        safety::release_clock(room_clock(&ctx.accounts.room.to_account_info()), Clock::get()?.unix_timestamp)?;
        for info in ctx.remaining_accounts.iter() {
            let loader = AccountLoader::<Home>::try_from(info)?;
            let mut h = loader.load_mut()?;
            require_keys_eq!(h.in_room, room_key, CrashoError::WrongHome);
            safety::release(&mut h, now);
        }
        let homes: Vec<AccountInfo<'info>> = ctx.remaining_accounts.to_vec();
        MagicIntentBundleBuilder::new(
            ctx.accounts.host.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&homes)
        .build_and_invoke()?;
        Ok(())
    }

    /// Only the keeper task for this exact siren can spend the keeper's funds.
    pub fn crank_reseed(ctx: Context<CrankReseed>, crash: u16) -> Result<()> {
        let a = &ctx.accounts;
        let room = a.room.key();
        require!(scheduled_by_keeper(&a.instructions, &a.keeper.key(), &reseed_task(room, crash),
            anchor_lang::solana_program::instruction::get_stack_height())?, CrashoError::NotScheduler);
        {
            let mut r = a.room.load_mut()?;
            if r.status != room_status::LIVE || r.crashes != crash || r.reseed_due == 0 || r.vrf_pending != 0 || Clock::get()?.unix_timestamp >= r.ends_at {
                return Ok(());
            }
            begin_reseed(&mut r)?;
        }
        require!(a.secret.load()?.sealed == 1, CrashoError::SecretNotReady);
        let ix = vrf_request(a.keeper.key(), a.oracle_queue.key(), instruction::ReseedCallback::DISCRIMINATOR.to_vec(),
            hashv(&[room.as_ref(), &crash.to_le_bytes(), &Clock::get()?.slot.to_le_bytes()]).to_bytes(),
            room, Some(a.secret.key()));
        anchor_lang::solana_program::program::invoke_signed(&ix, &[
            a.keeper.to_account_info(), a.program_identity.to_account_info(), a.oracle_queue.to_account_info(),
            a.system_program.to_account_info(), a.slot_hashes.to_account_info(), a.vrf_program.to_account_info(),
        ], &[&[KEEPER_SEED, &[a.keeper.bump]], &[b"identity", &[ctx.bumps.program_identity]]])?;
        Ok(())
    }

    /// Opening seed and delayed host fallback. Shares the same latch as the one-shot crank.
    pub fn request_reseed(ctx: Context<RequestReseed>, caller_seed: [u8; 32]) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        require_keys_eq!(ctx.accounts.oracle_queue.key(), ctx.accounts.config.er_vrf_queue, CrashoError::InvalidQueue);
        let room = ctx.accounts.room.key();
        {
            let mut r = ctx.accounts.room.load_mut()?;
            require!(ctx.accounts.secret.load()?.sealed == 1, CrashoError::SecretNotReady);
            begin_reseed(&mut r)?;
        }
        let ix = vrf_request(
            ctx.accounts.host.key(),
            ctx.accounts.oracle_queue.key(),
            instruction::ReseedCallback::DISCRIMINATOR.to_vec(),
            hashv(&[&caller_seed, room.as_ref(), &Clock::get()?.slot.to_le_bytes()]).to_bytes(),
            room,
            Some(ctx.accounts.secret.key()),
        );
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.host.to_account_info(), &ix)?;
        Ok(())
    }

    /// Rollup VRF callback: mixes fresh randomness into the private seed stream (never into public state).
    pub fn reseed_callback(ctx: Context<SecretCallback>, randomness: [u8; 32]) -> Result<()> {
        let room = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(
            (r.status == room_status::SEEDED || r.status == room_status::LIVE) && r.vrf_pending != 0,
            CrashoError::WrongStatus
        );
        let mut sc = ctx.accounts.secret.load_mut()?;
        require_keys_eq!(sc.room, room, CrashoError::WrongStatus);
        r.vrf_pending = 0;
        sc.seed = hashv(&[&sc.seed, &randomness]).to_bytes();
        sc.seeded = 1;
        drop(sc);
        let mut record = [0u8; 33];
        record[1..].copy_from_slice(&randomness);
        replay::append(&ctx.accounts.secret.to_account_info(), &record)?;
        r.reseeds += 1;
        emit!(RoomSeeded { room, on_rollup: true });
        Ok(())
    }

    /// Run: moves your avatar to (x, z) at height `level` (0 street, 1-3 a floor of a home, 4 on a green candle).
    /// Faster than you can run, two levels at once, a floor outside a base, a candle that isn't there, or walking
    /// into a shut gate is refused.
    pub fn step(ctx: Context<Act>, x: i32, z: i32, level: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let r = ctx.accounts.room.load()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let clock = Clock::get()?;
        let slot_ms = ctx.accounts.config.slot_ms as i64;
        let a = &mut ctx.accounts.avatar;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        safety::mobile(a, clock.slot, slot_ms as u64)?;
        let speed = ctx.accounts.home.load()?.upgrades[0];
        // Bit 7 requests a Juke. The stored height and all gate checks use the low bits.
        let activate = level & 0x80 != 0;
        let level = level & 0x7f;
        require!(level_ok((x, z), a.level, level), CrashoError::BadLevel);
        if let Some(s) = base_at((x, z)) {
            require!(
                clock.unix_timestamp >= r.gate_until[s] || base_at((a.x, a.z)) == Some(s),
                CrashoError::Locked
            );
        }
        require!(
            !crosses_vault_wall((a.x, a.z), (x, z)) || clock.unix_timestamp < r.vault_open_until,
            CrashoError::VaultShut
        );
        let dt_ms = if a.last_slot == 0 {
            2_000
        } else {
            (clock.slot.saturating_sub(a.last_slot) as i64) * slot_ms
        };
        let loot = a.carry_from[..a.carrying as usize].iter().any(|&f| f != 0);
        let extra = if level != a.level { LEVEL_COST } else { 0 };
        let dt_ms = if loot { dt_ms + game::juke_ms(a, activate, dt_ms) } else { dt_ms };
        let left = spend_stride_up(a.stride as i64, (a.x, a.z), (x, z), dt_ms, speed, loot, extra).ok_or(error!(CrashoError::TooFast))?;
        a.stride = left as i32;
        a.x = x;
        a.z = z;
        a.level = level;
        a.last_slot = clock.slot;
        a.steps += 1;
        Ok(())
    }

    /// Grab a listed brainrot from its street disc (slot 0..40), or the revealed Insider (slot 40). Inside the Rug Vault
    /// you got there through the door, so no door check.
    pub fn grab(ctx: Context<ActMut>, slot: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        let a = &mut ctx.accounts.avatar;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        check_home(&r, a.seat as usize, &ctx.accounts.home.key())?;
        let carry_lvl = ctx.accounts.home.load()?.upgrades[1];
        safety::grab(a, Clock::get()?.slot, ctx.accounts.config.slot_ms as u64)?;
        let s = slot as usize;
        let (id, at) = game::grabbable(&r, s, Clock::get()?.unix_timestamp).ok_or(CrashoError::Empty)?;
        require!(a.level == 0 && within((a.x, a.z), at, GRAB_RADIUS), CrashoError::TooFar);
        require!((a.carrying as usize) < carry_cap(carry_lvl), CrashoError::HandsFull);
        let prize = s < STREET_SLOTS && r.street[s]._pad[0] == 1;
        if s == STREET_SLOTS {
            r.insider = Listing::default();
        } else {
            game::replace_listing(&mut r, s, Listing::default());
        }
        let k = a.carrying as usize;
        a.carry[k] = id;
        a.carry_from[k] = 0;
        a.carry_pad[k] = if prize && r.nonce&game::TIE_V5!=0 {
            let drop=r.seed[8];
            game::drop_action(&mut r,room_key,drop,id,1,a.seat,255,slot,Clock::get()?.unix_timestamp);
            game::AIR_BAG-drop
        } else if prize { r.nonce |= ((a.seat as u32)+1)<<24; game::AIR_BAG } else { 0 };
        a.carry_flags[k] = 0;
        a.carrying += 1;
        game::award(&mut r, a.seat as usize, game::PICKUP_PTS, game::Source::Grab);
        emit!(Grabbed {
            room: room_key,
            seat: a.seat,
            creature: id,
            slot
        });
        Ok(())
    }

    /// At your Home, on the floor of the spot: put the last brainrot you carry on `spot` (255 = first free spot on this
    /// floor). A yoinked one is now yours for good (YOU GOT RUGGED!): pass the victim's Home as `victim_home`.
    pub fn place<'info>(ctx: Context<'_, '_, 'info, 'info, Place<'info>>, spot: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        let a = &mut ctx.accounts.avatar;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        require!(a.carrying > 0, CrashoError::NothingCarried);
        require!(at_base((a.x, a.z), seat), CrashoError::TooFar);
        let mut h = ctx.accounts.home.load_mut()?;
        let last = a.carrying as usize - 1;
        let temporary = game::room_only(&h, r.bots, a.carry_from[last], now);
        let pad = if temporary { 255 } else { game::pick_spot(&h, a.level, spot)? };
        let (id, from, from_pad, flags) = game::take_carry(a, last);
        // Report where the new producer lands, not the displaced copy's Bench slot.
        let destination = if !temporary && pad >= MAX_PADS { economy::promotion_pad(&h, id, now).unwrap_or(pad) } else { pad };
        if from == 0 {
            let discovery = game::set_pad(&mut h, pad, id, now);
            game::award(&mut r, seat, discovery, game::Source::Discovery);
            game::award(&mut r, seat, game::tier_pts(&game::STREET_PTS, id), game::Source::Place);
            r.deliveries[seat] += 1;
            if from_pad>=243 && r.nonce&game::TIE_V5!=0 {
                game::drop_action(&mut r,room_key,game::AIR_BAG-from_pad,id,3,a.seat,255,destination as u8,now);
            }
        } else {
            let victim = from as usize - 1;
            let vl = ctx.accounts.victim_home.as_ref().ok_or(error!(CrashoError::WrongHome))?;
            check_home(&r, victim, &vl.key())?;
            let mut v = vl.load_mut()?;
            let va = ctx.accounts.victim_avatar.as_mut().ok_or(CrashoError::WrongAvatar)?;
            require!(va.room == room_key && va.seat as usize == victim, CrashoError::WrongAvatar);
            let bonus = game::deliver(&mut r, &mut h, seat, &mut v, victim, from_pad, id, flags, pad, now,
                &mut a.losses[victim], &mut va.losses[seat])?;
            emit!(Rugged { room: room_key, thief: seat as u8, victim: victim as u8, creature: id, bonus });
        }
        if !temporary { emit!(Placed { room: room_key, seat: seat as u8, creature: id, pad: destination as u8 }); }
        Ok(())
    }

    /// Start lifting a brainrot off a rival's pad: stand in their base on that pad's floor and hold. The pad is
    /// reserved for you and its owner is alerted; yoink_finish after 1.5 s (+0.75 s per floor up).
    pub fn yoink_start(ctx: Context<Raid>, victim: u8, pad: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let clock = Clock::get()?;
        let room_key = ctx.accounts.room.key();
        let r = ctx.accounts.room.load()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &mut ctx.accounts.avatar;
        check_home(&r, a.seat as usize, &ctx.accounts.home.key())?;
        check_home(&r, victim as usize, &ctx.accounts.victim_home.key())?;
        let carry_lvl = ctx.accounts.home.load()?.upgrades[1];
        let mut v = ctx.accounts.victim_home.load_mut()?;
        let id = v.pads.get(pad as usize).ok_or(CrashoError::Empty)?.creature;
        require!(game::can_carry_tier(&*ctx.accounts.home.load()?, id), CrashoError::HandsFull);
        safety::rehold(a, victim as usize, clock.slot, ctx.accounts.config.slot_ms as u64)?;
        let bounty = game::start_hold(
            &r,
            a,
            carry_lvl,
            victim as usize,
            &mut v,
            pad as usize,
            clock.unix_timestamp,
            clock.slot,
        )?;
        emit!(YoinkAlert {
            room: room_key,
            thief: a.seat,
            victim,
            pad,
            hold_ms: yoink_hold_ms(pad as usize) as u32,
            bounty
        });
        Ok(())
    }

    /// Finish the yoink: still on that floor after the hold, the brainrot is on your head. Its pad stays reserved
    /// until you get it home (or it flies back).
    pub fn yoink_finish(ctx: Context<Raid>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let clock = Clock::get()?;
        let slot_ms = ctx.accounts.config.slot_ms as i64;
        let room_key = ctx.accounts.room.key();
        let r = ctx.accounts.room.load()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &mut ctx.accounts.avatar;
        require!(a.yoink_seat != 0, CrashoError::NoYoink);
        let victim = a.yoink_seat as usize - 1;
        check_home(&r, a.seat as usize, &ctx.accounts.home.key())?;
        check_home(&r, victim, &ctx.accounts.victim_home.key())?;
        let held = (clock.slot.saturating_sub(a.yoink_slot) as i64) * slot_ms;
        require!(held >= yoink_hold_ms(a.yoink_pad as usize), CrashoError::HoldLonger);
        let carry_lvl = ctx.accounts.home.load()?.upgrades[1];
        let mut v = ctx.accounts.victim_home.load_mut()?;
        let id = game::lift(a, carry_lvl, &mut v, clock.unix_timestamp)?;
        emit!(Yoinked { room: room_key, thief: a.seat, victim: victim as u8, creature: id });
        Ok(())
    }

    /// Let go of a hold (the pad's reservation is freed).
    pub fn yoink_cancel(ctx: Context<Raid>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let r = ctx.accounts.room.load()?;
        let a = &mut ctx.accounts.avatar;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        safety::cancel(&r, a.seat as usize, &ctx.accounts.home.key())?;
        require!(a.yoink_seat != 0, CrashoError::NoYoink);
        check_home(&r, a.yoink_seat as usize - 1, &ctx.accounts.victim_home.key())?;
        let mut v = ctx.accounts.victim_home.load_mut()?;
        game::drop_hold(a, &mut v);
        Ok(())
    }

    /// Catch a thief carrying your brainrot before they get home: it flies back to its pad. (The crank also does this
    /// by itself whenever you get within 3.5 m; this is the manual fallback.)
    pub fn tag(ctx: Context<Tag>, thief: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let me = &ctx.accounts.avatar;
        check_home(&r, me.seat as usize, &ctx.accounts.home.key())?;
        let t = &mut ctx.accounts.thief;
        require!(t.room == room_key && t.seat == thief && thief != me.seat, CrashoError::WrongAvatar);
        require!(within((me.x, me.z), (t.x, t.z), TAG_RADIUS), CrashoError::TooFar);
        let mine = me.seat + 1;
        let k = t.carry_from[..t.carrying as usize]
            .iter()
            .position(|&f| f == mine)
            .ok_or(CrashoError::NothingToTag)?;
        let (id, _, pad, _) = game::take_carry(t, k);
        let mut h = ctx.accounts.home.load_mut()?;
        t.tag_slots[me.seat as usize] = Clock::get()?.slot;
        game::give_back(&mut h, pad, thief, now);
        game::award(&mut r, me.seat as usize, game::TAG_PTS, game::Source::Tag);
        emit!(Tagged {
            room: room_key,
            owner: me.seat,
            thief,
            creature: id
        });
        Ok(())
    }

    /// Diamond Lock (anywhere in town): 500 Wen from the bank buys laser bars over your base for 60 s (+15 s per Lock
    /// Time level), then a 120 s cooldown. Never refreshes early; visitors inside are put outside by the crank.
    pub fn lock(ctx: Context<ActMut>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let seat = ctx.accounts.avatar.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        let mut h = ctx.accounts.home.load_mut()?;
        require!(now >= h.lock_ready, CrashoError::LockCooldown);
        require!(h.cash >= LOCK_COST, CrashoError::Broke);
        h.cash -= LOCK_COST;
        h.lock_until = now + lock_secs(h.upgrades[2], h.upgrades[3]);
        h.lock_ready = h.lock_until + LOCK_COOLDOWN;
        r.gate_until[seat] = game::gate_until(&h);
        game::award(&mut r, seat, game::LOCK_PTS, game::Source::Lock);
        emit!(LockedUp { room: room_key, seat: seat as u8, until: h.lock_until });
        Ok(())
    }

    /// Bank your pile: the income your brainrots dropped (from anywhere in town).
    pub fn collect(ctx: Context<ActMut>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let seat = ctx.accounts.avatar.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        let mut h = ctx.accounts.home.load_mut()?;
        game::collect_pile(&mut r, &mut h, seat);
        Ok(())
    }

    /// At the Pawn Shop: sell one settled copy from a pad or the Bench (`src`: pad 0..12, Bench 12..20) for 40 x its
    /// base rate, straight to the bank.
    pub fn sell(ctx: Context<ActMut>, src: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &ctx.accounts.avatar;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        require!(a.level == 0 && within((a.x, a.z), PAWN_SHOP, SHOP_RADIUS), CrashoError::NotAtShop);
        let mut h = ctx.accounts.home.load_mut()?;
        let i = src as usize;
        require!(i < economy::SRC_COLD, CrashoError::Empty);
        let (id, _) = economy::settled(&h, i, now).ok_or(CrashoError::Empty)?;
        let value = sell_value(id);
        economy::take(&mut h, i);
        h.cash += value;
        game::award(&mut r, seat, game::SALE_PTS, game::Source::Sale);
        emit!(Sold { room: room_key, seat: seat as u8, creature: id, value });
        Ok(())
    }

    /// At the Pawn Shop: three distinct settled copies of one tier (pads or Bench) and 10 x their mean base rate go in;
    /// one copy of the next tier comes out, rolled by MagicBlock's rollup VRF (moonswap_callback places it).
    pub fn moonswap(ctx: Context<Roll>, srcs: [u8; 3], caller_seed: [u8; 32]) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        require_keys_eq!(ctx.accounts.oracle_queue.key(), ctx.accounts.config.er_vrf_queue, CrashoError::InvalidQueue);
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let home_key = ctx.accounts.home.key();
        let seat = ctx.accounts.avatar.seat as usize;
        {
            let mut r = ctx.accounts.room.load_mut()?;
            safety::playing(&r, Clock::get()?.unix_timestamp)?;
            check_home(&r, seat, &home_key)?;
            let a = &ctx.accounts.avatar;
            require!(a.level == 0 && within((a.x, a.z), PAWN_SHOP, SHOP_RADIUS), CrashoError::NotAtShop);
            let mut h = ctx.accounts.home.load_mut()?;
            require!(h.vrf_kind == 0, CrashoError::VrfInflight);
            require!(srcs.iter().all(|&x| (x as usize) < economy::SRC_COLD), CrashoError::BadSwap);
            let (out_tier, fee) = economy::moonswap_quote(&h, srcs, now).ok_or(CrashoError::BadSwap)?;
            require!(h.cash >= fee, CrashoError::Broke);
            let inputs = srcs.map(|x| economy::settled(&h, x as usize, now).map(|c| c.0).unwrap_or(0));
            for x in srcs {
                economy::take(&mut h, x as usize);
            }
            h.cash -= fee;
            // The exact fee survives a lost callback in the first four reserved Home bytes.
            h._pad[..4].copy_from_slice(&(fee as u32).to_le_bytes());
            h.vrf_kind = 1;
            h.swap_tier = out_tier;
            game::award(&mut r, seat, economy::MOONSWAP_PTS, game::Source::Swap);
            emit!(MoonswapPaid { room: room_key, seat: seat as u8, inputs, fee, out_tier });
        }
        let ix = vrf_request(
            ctx.accounts.signer.key(),
            ctx.accounts.oracle_queue.key(),
            instruction::MoonswapCallback::DISCRIMINATOR.to_vec(),
            hashv(&[&caller_seed, home_key.as_ref(), &Clock::get()?.slot.to_le_bytes()]).to_bytes(),
            room_key,
            Some(home_key),
        );
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.signer.to_account_info(), &ix)?;
        Ok(())
    }

    pub fn moonswap_callback(ctx: Context<HomeCallback>, randomness: [u8; 32]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut h = ctx.accounts.home.load_mut()?;
        require!(h.in_room == room_key && h.vrf_kind == 1, CrashoError::WrongStatus);
        h.vrf_kind = 0;
        h._pad[..4].fill(0);
        let id = species_of(h.swap_tier, u64::from_le_bytes(randomness[..8].try_into().unwrap()));
        let to = land(&mut h, id, now);
        let pts = economy::discover(&mut h, id);
        let seat = h.seat;
        drop(h);
        award_if_live(&ctx.accounts.room, seat, pts, game::Source::Discovery)?;
        emit!(MoonswapLanded {
            room: room_key,
            seat,
            creature: id,
            to
        });
        Ok(())
    }

    /// One welcome draw. Recurring drops use the shared street and normal grab instruction.
    pub fn claim_airdrop(ctx: Context<Roll>, caller_seed: [u8; 32]) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        require_keys_eq!(ctx.accounts.oracle_queue.key(), ctx.accounts.config.er_vrf_queue, CrashoError::InvalidQueue);
        let room_key = ctx.accounts.room.key();
        let home_key = ctx.accounts.home.key();
        {
            let r = ctx.accounts.room.load()?;
            safety::playing(&r, Clock::get()?.unix_timestamp)?;
            check_home(&r, ctx.accounts.avatar.seat as usize, &home_key)?;
            let mut h = ctx.accounts.home.load_mut()?;
            require!(h.vrf_kind == 0, CrashoError::VrfInflight);
            require!(economy::airdrop_due(&h), CrashoError::NotDue);
            h.vrf_kind = 2;
            h.airdrop_next = (h.active_s as i64 / economy::AIRDROP_EVERY + 1) * economy::AIRDROP_EVERY;
        }
        let ix = vrf_request(
            ctx.accounts.signer.key(),
            ctx.accounts.oracle_queue.key(),
            instruction::AirdropCallback::DISCRIMINATOR.to_vec(),
            hashv(&[&caller_seed, home_key.as_ref(), &Clock::get()?.slot.to_le_bytes()]).to_bytes(),
            room_key,
            Some(home_key),
        );
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.signer.to_account_info(), &ix)?;
        Ok(())
    }

    pub fn airdrop_callback(ctx: Context<HomeCallback>, randomness: [u8; 32]) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut h = ctx.accounts.home.load_mut()?;
        require!(h.in_room == room_key && h.vrf_kind == 2, CrashoError::WrongStatus);
        h.vrf_kind = 0;
        let t = economy::airdrop_tier(true, u64::from_le_bytes(randomness[..8].try_into().unwrap()));
        let id = species_of(t, u64::from_le_bytes(randomness[8..16].try_into().unwrap()));
        let to = land(&mut h, id, now);
        h.airdrops += 1;
        let pts = economy::discover(&mut h, id);
        let (seat, n) = (h.seat, h.airdrops);
        drop(h);
        award_if_live(&ctx.accounts.room, seat, pts, game::Source::Discovery)?;
        award_if_live(&ctx.accounts.room, seat, economy::AIRDROP_PTS, game::Source::Welcome)?;
        emit!(AirdropLanded {
            room: room_key,
            seat,
            creature: id,
            to,
            n
        });
        Ok(())
    }

    /// At home: Rug Insurance on one of your settled pads for 8 x its base rate, 300 s; a completed theft before it
    /// runs out pays you 40 x its base rate.
    pub fn insure(ctx: Context<ActMut>, pad: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &ctx.accounts.avatar;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        require!(at_base((a.x, a.z), seat), CrashoError::NotAtHome);
        let mut h = ctx.accounts.home.load_mut()?;
        let i = pad as usize;
        require!(i < MAX_PADS, CrashoError::Empty);
        let (id, owned) = economy::settled(&h, i, now).ok_or(CrashoError::Empty)?;
        require!(!owned, CrashoError::OwnedForGood);
        require!(h.pads[i].insured_until <= now, CrashoError::AlreadyInsured);
        let premium = economy::premium(id);
        require!(h.cash >= premium, CrashoError::Broke);
        h.cash -= premium;
        h.pads[i].insured_until = now + economy::INSURE_SECS;
        if h.insured_scored == 0 {
            h.insured_scored = 1;
            game::award(&mut r, seat, economy::FIRST_INSURE_PTS, game::Source::Insure);
        }
        emit!(Insured { room: room_key, seat: seat as u8, pad, premium, until: now + economy::INSURE_SECS });
        Ok(())
    }

    /// At home: park a settled pad copy in a free Cold Wallet bay (half-rate income, can't be raided or Sent).
    pub fn to_cold(ctx: Context<ActMut>, pad: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &ctx.accounts.avatar;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        require!(at_base((a.x, a.z), seat), CrashoError::NotAtHome);
        let mut h = ctx.accounts.home.load_mut()?;
        let i = pad as usize;
        require!(i < MAX_PADS, CrashoError::Empty);
        let (id, owned) = economy::settled(&h, i, now).ok_or(CrashoError::Empty)?;
        let bay = h.cold.iter().position(|&c| c == 0).ok_or(CrashoError::BaseFull)?;
        h.cold[bay] = id | if owned { economy::OWNED_BIT } else { 0 };
        h.replace(i, Pad::default());
        if h.cold_scored == 0 {
            h.cold_scored = 1;
            game::award(&mut r, seat, economy::FIRST_COLD_PTS, game::Source::Cold);
        }
        emit!(Stored { room: room_key, seat: seat as u8, from: pad, to: (economy::SRC_COLD + bay) as u8 });
        Ok(())
    }

    /// At home: bring a copy from the Bench (`src` 12..20) or the Cold Wallet (20..22) onto built pad `pad`; if that
    /// pad holds a settled copy they swap places.
    pub fn unstore(ctx: Context<ActMut>, src: u8, pad: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let r = ctx.accounts.room.load()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &ctx.accounts.avatar;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        require!(at_base((a.x, a.z), seat), CrashoError::NotAtHome);
        let mut h = ctx.accounts.home.load_mut()?;
        let (s, p) = (src as usize, pad as usize);
        require!((economy::SRC_BENCH..economy::SRC_END).contains(&s), CrashoError::Empty);
        require!(p < pad_cap(h.upgrades[2]), CrashoError::NotBuilt);
        let (id, owned) = economy::settled(&h, s, now).ok_or(CrashoError::Empty)?;
        let back = if h.pads[p].creature != 0 {
            let (bid, bowned) = economy::settled(&h, p, now).ok_or(CrashoError::Claimed)?;
            bid | if bowned { economy::OWNED_BIT } else { 0 }
        } else {
            0
        };
        economy::take(&mut h, s);
        // a voluntary move never grants fresh protection; Owned stays Owned
        h.replace(p, Pad { creature: id, placed_at: now - FRESH_SAFE, held_since: now, owned: owned as u8, ..Default::default() });
        if back != 0 {
            if s < economy::SRC_COLD {
                h.bench[s - economy::SRC_BENCH] = back;
            } else {
                h.cold[s - economy::SRC_COLD] = back;
            }
        }
        emit!(Stored { room: room_key, seat: seat as u8, from: src, to: pad });
        Ok(())
    }

    /// At home, empty-handed, with no raid on your pads: meet the next card (GD §5) and reset for x1.5 income.
    pub fn next_cycle(ctx: Context<ActMut>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &ctx.accounts.avatar;
        let seat = a.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        require!(at_base((a.x, a.z), seat), CrashoError::NotAtHome);
        require!(a.carrying == 0 && a.yoink_seat == 0, CrashoError::HandsFull);
        let mut h = ctx.accounts.home.load_mut()?;
        require!(h.pads.iter().all(|p| p.lifted == 0 && p.claim == 0) && h.vrf_kind == 0, CrashoError::Claimed);
        require!(economy::card_ready(&h, now), CrashoError::CardNotMet);
        economy::next_cycle(&mut h);
        let rr = h.cycle;
        r.gate_until[seat] = game::gate_until(&h);
        game::award(&mut r, seat, economy::CYCLE_PTS * rr as u32, game::Source::Cycle);
        emit!(NextCycle { room: room_key, seat: seat as u8, r: rr });
        Ok(())
    }

    /// Send It: 2x / 5x / 10x income for 2 minutes, entered at the coin's live oracle price; one contract per Home at
    /// a time. If the real coin drops 0.5% / 0.2% / 0.1% in that window, anyone can liquidate it.
    pub fn send_it(ctx: Context<SendIt>, pad: u8, lev: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        require!(liq_threshold_bps(lev).is_some(), CrashoError::BadLeverage);
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let r = ctx.accounts.room.load()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let seat = ctx.accounts.avatar.seat as usize;
        check_home(&r, seat, &ctx.accounts.home.key())?;
        let mut h = ctx.accounts.home.load_mut()?;
        let p = h.pads.get(pad as usize).copied().ok_or(CrashoError::Empty)?;
        require!(p.creature != 0 && p.lifted == 0, CrashoError::Empty);
        require!(h.pads.iter().all(|q| q.creature == 0 || q.lev == 0), CrashoError::AlreadySent);
        require!(h.send_ready >= 0 && now >= h.send_ready, CrashoError::SendItCooldown);
        let c = coin(p.creature) as usize;
        let m = ctx.accounts.market.load()?;
        // GD: only with a fresh, complete 60 s window for that coin
        require!(market::window_ok(&m, c, now), CrashoError::NoPrice);
        let slot = &mut h.pads[pad as usize];
        safety::arm(slot, lev, now, m.ts[c]);
        emit!(SentIt {
            room: room_key,
            seat: seat as u8,
            pad,
            lev,
            entry: 0
        });
        Ok(())
    }

    /// Anyone: a sent brainrot whose real coin fell past its threshold is LIQUIDATED: it jumps off its Home and runs
    /// down the street, where anyone can grab it.
    pub fn liquidate(ctx: Context<Liquidate>, seat: u8, pad: u8) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        check_home(&r, seat as usize, &ctx.accounts.home.key())?;
        let mut h = ctx.accounts.home.load_mut()?;
        let p = h.pads.get(pad as usize).copied().ok_or(CrashoError::Empty)?;
        require!(safety::can_liquidate(&p, now), CrashoError::NotLiquidated);
        let c = coin(p.creature) as usize;
        let px = {
            let m = ctx.accounts.market.load()?;
            market::live(&m, c, now)
        }
        .ok_or(error!(CrashoError::NoPrice))?;
        require!(liquidated(p.lev_entry, px, p.lev), CrashoError::NotLiquidated);
        game::liquidate_pad(&mut r, &mut h, seat as usize, pad as usize, now, room_key, px);
        Ok(())
    }

    /// Catch a runaway (a liquidated brainrot loose on the street): on foot, near where its path has it now, with a
    /// free hand. It becomes ordinary cargo.
    pub fn grab_runaway(ctx: Context<ActMut>, index: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &mut ctx.accounts.avatar;
        check_home(&r, a.seat as usize, &ctx.accounts.home.key())?;
        let carry_lvl = ctx.accounts.home.load()?.upgrades[1];
        let i = index as usize;
        require!(i < r.runaways.len() && r.runaways[i].creature != 0, CrashoError::Empty);
        safety::grab(a, Clock::get()?.slot, ctx.accounts.config.slot_ms as u64)?;
        let rw = r.runaways[i];
        require!(now >= rw.start && now - rw.start <= RUNAWAY_LIFE, CrashoError::Empty);
        let (at, loose) = runaway_pos((rw.x, rw.z), now - rw.start);
        require!(loose && a.level == 0 && within((a.x, a.z), at, GRAB_RADIUS), CrashoError::TooFar);
        require!((a.carrying as usize) < carry_cap(carry_lvl), CrashoError::HandsFull);
        r.replace_runaway(i, Runaway::default());
        let k = a.carrying as usize;
        a.carry[k] = rw.creature;
        a.carry_from[k] = 0;
        a.carry_pad[k] = 0;
        a.carry_flags[k] = 0;
        a.carrying += 1;
        game::award(&mut r, a.seat as usize, game::RUNAWAY_PTS, game::Source::Rescue);
        emit!(RunawayCaught {
            room: room_key,
            seat: a.seat,
            runaway: rw.id,
            creature: rw.creature
        });
        Ok(())
    }

    /// At your Home only, with Wen from the bank (price x1.6 per level): 0 Run Speed, 1 Carry, 2 next floor (floors 2
    /// and 3), 3 Lock Time.
    pub fn upgrade(ctx: Context<ActMut>, kind: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let k = kind as usize;
        require!(k < 4, CrashoError::Maxed);
        let mut r = ctx.accounts.room.load_mut()?;
        safety::playing(&r, Clock::get()?.unix_timestamp)?;
        let a = &ctx.accounts.avatar;
        check_home(&r, a.seat as usize, &ctx.accounts.home.key())?;
        require!(at_base((a.x, a.z), a.seat as usize), CrashoError::NotAtHome);
        let mut h = ctx.accounts.home.load_mut()?;
        require!(h.upgrades[k] < economy::UPGRADE_MAX[k], CrashoError::Maxed);
        let cost = economy::upgrade_cost(k, h.upgrades[k]);
        require!(h.cash >= cost, CrashoError::Broke);
        h.cash -= cost;
        h.upgrades[k] += 1;
        game::award(&mut r, a.seat as usize, economy::UPGRADE_PTS[k], game::Source::Upgrade);
        Ok(())
    }

    // ============================================================ Solana: after the bell

    /// Magic Action or signed host fallback after undelegation: every human Profile records the
    /// match. All human profiles must be passed, in seat order.
    pub fn settle_room<'info>(ctx: Context<'_, '_, 'info, 'info, SettleRoom<'info>>) -> Result<()> {
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::ENDED, CrashoError::WrongStatus);
        let humans = r.humans as usize;
        let rem = ctx.remaining_accounts;
        use anchor_lang::solana_program::sysvar::instructions::{load_current_index_checked, load_instruction_at_checked};
        let ixs = &ctx.accounts.instructions;
        let top = load_instruction_at_checked(load_current_index_checked(ixs)? as usize, ixs)?;
        let c = &ctx.accounts.config;
        safety::settlement(
            c.host,
            c.er_validator,
            &top,
            anchor_lang::solana_program::instruction::get_stack_height(),
        )?;
        require!(rem.len() >= 2*humans+2, CrashoError::WrongWeek);
        let info = &rem[humans];
        let wl = AccountLoader::<Week>::try_from(info)?;
        let mut w = wl.load_mut()?;
        require!(w.n==board_week(&r) && info.key()==Pubkey::find_program_address(&[WEEK_SEED,&w.n.to_le_bytes()],&crate::ID).0,CrashoError::WrongWeek);
        for c in 0..r.coin_wen.len() {
            w.coin_wen[c] = w.coin_wen[c].saturating_add(r.coin_wen[c]);
        }
        let receipt_info = &rem[humans+1];
        let key = ctx.accounts.room.key();
        require_keys_eq!(receipt_info.key(), Pubkey::find_program_address(&[b"awards",key.as_ref()],&crate::ID).0);
        let mut receipt: Account<Entitlements> = Account::try_from(receipt_info)?;
        require!(receipt.room==key && receipt.policy==2, CrashoError::WrongStatus);
        receipt.policy = if humans==1 {4} else {3};
        receipt.week = week_of(r.ends_at);
        {
            let mut bytes=receipt_info.try_borrow_mut_data()?;
            let clock=Clock::get()?;
            bytes[481..489].copy_from_slice(&(clock.unix_timestamp+600).to_le_bytes());
            if bytes.len()>=545 {
                bytes[489..497].copy_from_slice(&r.seed[..8]);
                bytes[537..545].copy_from_slice(&clock.slot.to_le_bytes());
            }
        }
        for i in 0..humans {
            let info = &rem[humans+2+i];
            require_keys_eq!(info.key(), rewards::total_key(r.players[i],w.n));
            let mut total: Account<OwnerWeek> = Account::try_from(info)?;
            if total.settled == 0 {
                total.total = w.top.iter().find(|e| e.owner == r.players[i]).map_or(0,|e|e.points);
            }
            receipt.awards[i] = rewards::award(&r,i,&mut total);
            if receipt.awards[i].delta>0 { week_add(&mut w, r.players[i], total.total); }
            total.exit(&crate::ID)?;
        }
        receipt.exit(&crate::ID)?;
        w.rooms += 1;
        for (i, info) in rem[..humans].iter().enumerate() {
            let mut p: Account<Profile> = Account::try_from(info)?;
            let expected = Pubkey::create_program_address(&[PROFILE_SEED, r.players[i].as_ref(), &[p.bump]], &crate::ID)
                .map_err(|_| error!(CrashoError::WrongProfile))?;
            require!(info.key() == expected && p.owner == r.players[i], CrashoError::WrongProfile);
            let score = r.score[i];
            p.games += 1;
            if r.winner as usize == i {
                p.wins += 1;
            }
            p.best_worth = p.best_worth.max(score);
            p.total_worth += score;
            p.yoinks += r.yoinks[i] as u32;
            p.rugged += r.rugged[i] as u32;
            p.liquidated += r.liquidated[i] as u32;
            p.exit(&crate::ID)?;
        }
        r.status = room_status::SETTLED;
        Ok(())
    }

    /// Initialize the canonical collection once on Solana.
    pub fn create_collection(ctx: Context<CreateCollection>) -> Result<()> {
        let a = &ctx.accounts;
        anchor_lang::solana_program::program::invoke_signed(
            &ownership::create_collection(a.collection.key(), a.admin.key()),
            &[a.collection.to_account_info(), a.admin.to_account_info(), a.system_program.to_account_info(), a.core.to_account_info()],
            &[&[ownership::COLLECTION, &[ctx.bumps.collection]]],
        )?;
        Ok(())
    }

    /// Solana only. Base ownership and in_room both have to be clear before export.
    pub fn claim_owned(ctx: Context<ClaimOwned>, src: u8, id: u8, seq: u32) -> Result<()> {
        let a = &ctx.accounts;
        let owner = a.owner.key();
        a.home
            .load_mut()?
            .consume_owned(owner, src, id, seq, Clock::get()?.unix_timestamp)?;
        let ix = ownership::create(a.asset.key(), owner, a.payer.key(), a.collection.key(), id);
        anchor_lang::solana_program::program::invoke_signed(
            &ix,
            &[
                a.asset.to_account_info(),
                a.collection.to_account_info(),
                a.payer.to_account_info(),
                a.owner.to_account_info(),
                a.system_program.to_account_info(),
                a.core.to_account_info(),
            ],
            &[&[b"owned-v1", owner.as_ref(), &seq.to_le_bytes(), &[ctx.bumps.asset]],
              &[ownership::COLLECTION, &[ctx.bumps.collection]]],
        )?;
        Ok(())
    }

    /// Lock an authentic Core asset and credit exactly one playable Owned copy.
    pub fn import_owned(ctx: Context<BridgeOwned>, id: u8, cold: bool) -> Result<()> {
        let a = &ctx.accounts;
        ownership::validate_asset(&a.asset.try_borrow_data()?, a.owner.key(), a.collection.key(), id)?;
        ownership::store_owned(&mut *a.home.load_mut()?, a.owner.key(), id, cold)?;
        a.transfer(false, ctx.bumps.vault)
    }

    /// Return the original vaulted asset instead of minting a new one. Owned
    /// copies of the same species in one Home are interchangeable.
    pub fn withdraw_owned(ctx: Context<BridgeOwned>, src: u8, id: u8) -> Result<()> {
        let a = &ctx.accounts;
        ownership::validate_asset(&a.asset.try_borrow_data()?, a.vault.key(), a.collection.key(), id)?;
        {
            let mut h = a.home.load_mut()?;
            require!(h.owner == a.owner.key() && h.bot == 0, CrashoError::Unauthorized);
            require!(h.in_room == Pubkey::default(), CrashoError::HomeBusy);
            require!(economy::settled(&h, src as usize, Clock::get()?.unix_timestamp) == Some((id, true)),
                CrashoError::ClaimUnavailable);
            economy::take(&mut h, src as usize);
        }
        a.transfer(true, ctx.bumps.vault)
    }

    /// Solana, anyone: a Home at rest keeps its hold-to-own clocks; this marks every copy whose tenure is long enough
    /// as Owned (in a match the crank checks on alternate ticks).
    pub fn mature_home(ctx: Context<MatureHome>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let mut h = ctx.accounts.home.load_mut()?;
        require!(h.in_room == Pubkey::default(), CrashoError::HomeBusy);
        let seat = h.seat;
        for id in economy::mature(&mut h, now) {
            emit!(Owned {
                room: Pubkey::default(),
                seat,
                creature: id
            });
        }
        Ok(())
    }

    /// Solana, anyone (the host sponsors it): opens week `n`'s season table (the current or next week only).
    pub fn open_week(ctx: Context<OpenWeek>, n: u64) -> Result<()> {
        let now_week = week_of(Clock::get()?.unix_timestamp);
        require!([now_week,now_week+1,now_week+SOLO,now_week+1+SOLO].contains(&n), CrashoError::WrongStatus);
        let mut w = ctx.accounts.week.load_init()?;
        w.n = n;
        w.bump = ctx.bumps.week;
        Ok(())
    }

    /// Remaining accounts: initialized bot Homes (writable), then joined human Homes (read only), each in seat order.
    pub fn close_room<'info>(ctx: Context<'_, '_, 'info, 'info, CloseRoom<'info>>, _id: u64) -> Result<()> {
        let r = ctx.accounts.room.load()?;
        require!(r.status == room_status::SETTLED, CrashoError::WrongStatus);
        // A room closes once. Release only the unearned portion, even if a redemption already landed.
        let a=&ctx.accounts;
        if a.receipt.policy >= 2 && r.humans>1 {
            let earned:u64=a.receipt.awards.iter().map(|x|x.units as u64).sum();
            ctx.accounts.pool.release(9u64.checked_sub(earned).ok_or(CrashoError::WrongStatus)?)?;
        }
        let bot_seats: Vec<usize> = (0..SEATS)
            .filter(|&i| r.bots & (1 << i) != 0 && r.homes[i] != Pubkey::default())
            .collect();
        let mut humans = ctx.remaining_accounts.iter().skip(bot_seats.len());
        for (i, key) in r.homes.iter().enumerate() {
            if r.bots & (1 << i) != 0 || *key == Pubkey::default() {
                continue;
            }
            let info = humans.next().ok_or(CrashoError::WrongHome)?;
            require_keys_eq!(info.key(), *key, CrashoError::WrongHome);
            safety::detached(info.owner, &info.try_borrow_data()?, &ctx.accounts.room.key())?;
        }
        require!(
            ctx.remaining_accounts.len() >= bot_seats.len() && humans.next().is_none(),
            CrashoError::WrongHome
        );
        let host = ctx.accounts.host.to_account_info();
        // PDA constraints pin every address. Allow an absent secret on a partially opened room.
        let a = &ctx.accounts;
        if a.secret.owner == &crate::ID && r.nonce >> 24 != 0 {
            replay::append(&a.secret.to_account_info(),&[6,(r.nonce>>24) as u8-1])?;
        }
        let retain = a.secret.owner == &crate::ID && replay::publish(&a.secret.to_account_info())?;
        for part in [&a.a0, &a.a1, &a.a2, &a.a3, &a.a4, &a.a5, &a.a6, &a.a7, &a.secret] {
            if retain && part.key() == a.secret.key() {
                continue;
            }
            if part.owner == &crate::ID {
                close_account(&part.to_account_info(), &host)?;
            } else {
                require!(part.data_is_empty() && part.owner == &System::id(), CrashoError::WrongStatus);
            }
        }
        for (info, &seat) in ctx.remaining_accounts.iter().zip(&bot_seats) {
            require_keys_eq!(info.key(), r.homes[seat], CrashoError::WrongHome);
            require_keys_eq!(*info.owner, crate::ID, CrashoError::WrongHome);
            {
                let h = AccountLoader::<Home>::try_from(info)?;
                require!(h.load()?.bot == 1, CrashoError::WrongHome);
            }
            close_account(info, &host)?;
        }
        Ok(())
    }
}

// ================================================================ helpers

/// The Home passed for `seat` must be the one the room seated there.
fn check_home(r: &Room, seat: usize, key: &Pubkey) -> Result<()> {
    require!(seat < SEATS && r.homes[seat] == *key, CrashoError::WrongHome);
    Ok(())
}

/// Loads a live room's 8 avatars and 8 Homes (`rem`: avatars, then Homes, in seat order), runs `f` over them and
/// writes only the avatars flagged by the returned seat mask. Homes are zero-copy.
fn play_tick<'info, F>(room: &AccountLoader<'info, Room>, rem: &'info [AccountInfo<'info>], f: F) -> Result<()>
where
    F: FnOnce(&mut Room, &mut [Avatar], &mut [&mut Home]) -> u8,
{
    require!(rem.len() == 2 * SEATS, CrashoError::WrongAvatar);
    let room_key = room.key();
    let mut avatars = load_avatars(&rem[..SEATS], &room_key)?;
    let loaders = rem[SEATS..].iter().map(AccountLoader::<Home>::try_from).collect::<Result<Vec<_>>>()?;
    let dirty = {
        let mut r = room.load_mut()?;
        for (i, l) in loaders.iter().enumerate() {
            require_keys_eq!(l.key(), r.homes[i], CrashoError::WrongHome);
            require_keys_eq!(l.load()?.in_room, room_key, CrashoError::WrongHome);
        }
        let mut refs = loaders.iter().map(|l| l.load_mut()).collect::<Result<Vec<_>>>()?;
        let mut homes: Vec<&mut Home> = refs.iter_mut().map(|h| &mut **h).collect();
        f(&mut r, &mut avatars, &mut homes)
    };
    store_avatars(&rem[..SEATS], &avatars, dirty)
}

fn read_i64(data: &[u8], at: usize) -> i64 {
    i64::from_le_bytes(data[at..at + 8].try_into().unwrap())
}

/// (status, created, ends_at) of a room account this program still owns here, or None (already gone home / closed).
fn room_clock(info: &AccountInfo) -> Option<(u8, i64, i64)> {
    if *info.owner != crate::ID {
        return None;
    }
    let data = info.try_borrow_data().ok()?;
    if data.len() != ROOM_SPACE || data[..8] != *Room::DISCRIMINATOR {
        return None;
    }
    Some((
        data[8 + core::mem::offset_of!(Room, status)],
        read_i64(&data, 8 + core::mem::offset_of!(Room, created)),
        read_i64(&data, 8 + core::mem::offset_of!(Room, ends_at)),
    ))
}

/// A Home account (by raw data, before delegation) that has joined `room`.
fn home_is_in(info: &AccountInfo, room: &Pubkey) -> Result<()> {
    require_keys_eq!(*info.owner, crate::ID, CrashoError::WrongHome);
    let data = info.try_borrow_data()?;
    require!(data.len() == HOME_SPACE && data[..8] == *Home::DISCRIMINATOR, CrashoError::WrongHome);
    let at = 8 + core::mem::offset_of!(Home, in_room);
    require!(data[at..at + 32] == room.to_bytes(), CrashoError::WrongHome);
    Ok(())
}

/// Closes a program-owned account into `to` (rent back).
fn close_account(info: &AccountInfo, to: &AccountInfo) -> Result<()> {
    let lamports = info.lamports();
    **to.try_borrow_mut_lamports()? += lamports;
    **info.try_borrow_mut_lamports()? = 0;
    info.assign(&anchor_lang::system_program::ID);
    info.resize(0)?;
    Ok(())
}

fn pinned(c: &Config) -> Result<Pubkey> {
    require!(c.er_validator != Pubkey::default(), CrashoError::NoValidator);
    Ok(c.er_validator)
}

/// The avatar's own wallet, or a MagicBlock session key (gpl_session V2) the wallet issued for this program.
fn authorize(a: &Avatar, signer: &Pubkey, token: &Option<Account<SessionTokenV2>>) -> Result<()> {
    authorize_owner(&a.authority, signer, token)
}

fn authorize_owner(owner: &Pubkey, signer: &Pubkey, token: &Option<Account<SessionTokenV2>>) -> Result<()> {
    if signer == owner {
        return Ok(());
    }
    let t = token.as_ref().ok_or(CrashoError::NotYourSeat)?;
    safety::session(owner, signer, &t.key(), t, Clock::get()?.unix_timestamp)
}

/// The bell task's second iteration lands this long after the bell (the first runs at once, see `bell`).
const BELL_SLACK_MILLIS: i64 = 1_000;
/// Whether a bell task run should ring now: false (a clean no-op) for a room that is no longer live or for a run well
/// before the bell (the crank's immediate first iteration); an error for a run just short of the bell, so the crank
/// retries it.
fn bell_due(status: u8, now: i64, ends_at: i64) -> Result<bool> {
    if status != room_status::LIVE {
        return Ok(false);
    }
    if now >= ends_at {
        return Ok(true);
    }
    require!(ends_at - now > 10, CrashoError::NotOver);
    Ok(false)
}

fn read_avatar(info: &AccountInfo, room: &Pubkey, seat: usize) -> Result<Avatar> {
    require_keys_eq!(*info.owner, crate::ID, CrashoError::WrongAvatar);
    let a = Avatar::try_deserialize(&mut &info.try_borrow_data()?[..])?;
    require!(a.room == *room && a.seat as usize == seat, CrashoError::WrongAvatar);
    Ok(a)
}

fn check_avatars(infos: &[AccountInfo], room: &Pubkey) -> Result<()> {
    require!(infos.len() == SEATS, CrashoError::WrongAvatar);
    for (i, info) in infos.iter().enumerate() {
        read_avatar(info, room, i)?;
    }
    Ok(())
}

fn load_avatars(infos: &[AccountInfo], room: &Pubkey) -> Result<Vec<Avatar>> {
    require!(infos.len() == SEATS, CrashoError::WrongAvatar);
    infos.iter().enumerate().map(|(i, info)| read_avatar(info, room, i)).collect()
}

fn store_avatars(infos: &[AccountInfo], avatars: &[Avatar], dirty: u8) -> Result<()> {
    for (info, a) in infos.iter().zip(avatars) {
        if dirty & (1 << a.seat) == 0 {
            continue;
        }
        let mut data = info.try_borrow_mut_data()?;
        a.try_serialize(&mut &mut data[..])?;
    }
    Ok(())
}

fn vrf_request(
    payer: Pubkey,
    queue: Pubkey,
    discriminator: Vec<u8>,
    seed: [u8; 32],
    room: Pubkey,
    secret: Option<Pubkey>,
) -> Instruction {
    let mut metas = vec![SerializableAccountMeta { pubkey: room, is_signer: false, is_writable: true }];
    if let Some(sc) = secret {
        metas.push(SerializableAccountMeta { pubkey: sc, is_signer: false, is_writable: true });
    }
    create_request_randomness_ix_const(
        RequestRandomnessParams {
            payer,
            oracle_queue: queue,
            callback_program_id: crate::ID,
            callback_discriminator: discriminator,
            caller_seed: seed,
            accounts_metas: Some(metas),
            callback_args: None,
        },
        PROGRAM_IDENTITY,
    )
}

fn short(key: Pubkey, writable: bool) -> ShortAccountMeta {
    ShortAccountMeta { pubkey: key.to_bytes().into(), is_writable: writable }
}

/// The Magic Action that runs settle_room on Solana right after the room comes home.
fn settle_action<'info>(r: &Room, room: Pubkey, escrow_auth: AccountInfo<'info>) -> CallHandler<'info> {
    let config = Pubkey::find_program_address(&[CONFIG_SEED], &crate::ID).0;
    let mut accounts = vec![
        short(config, false),
        short(anchor_lang::solana_program::sysvar::instructions::ID, false),
        short(room, true),
    ];
    for i in 0..r.humans as usize {
        accounts.push(short(
            Pubkey::find_program_address(&[PROFILE_SEED, r.players[i].as_ref()], &crate::ID).0,
            true,
        ));
    }
    // the week's season table (mandatory)
    let week = Pubkey::find_program_address(&[WEEK_SEED, &board_week(r).to_le_bytes()], &crate::ID).0;
    accounts.push(short(week, true));
    accounts.push(short(Pubkey::find_program_address(&[b"awards",room.as_ref()],&crate::ID).0,true));
    for &owner in &r.players[..r.humans as usize] {
        accounts.push(short(rewards::total_key(owner, board_week(r)), true));
    }
    CallHandler {
        destination_program: crate::ID,
        accounts,
        args: ActionArgs::new(anchor_lang::InstructionData::data(&crate::instruction::SettleRoom {})),
        escrow_authority: escrow_auth,
        compute_units: SETTLE_ACTION_CU,
    }
}

fn tick_metas(keys: &[Pubkey]) -> Vec<AccountMeta> {
    keys.iter()
        .enumerate()
        .map(|(i, &key)| match i {
            1 | 3 | 5 | 7..=11 => AccountMeta::new_readonly(key, false),
            _ => AccountMeta::new(key, false),
        })
        .collect()
}

fn reseed_task(room: Pubkey, crash: u16) -> Pubkey {
    Pubkey::new_from_array(hashv(&[b"reseed", room.as_ref(), &crash.to_le_bytes()]).to_bytes())
}

fn begin_reseed(r: &mut Room) -> Result<()> {
    let opening = r.status == room_status::SEEDED && r.reseeds == 0;
    let siren = r.status == room_status::LIVE && r.reseed_due != 0 && r.reseeds <= r.crashes;
    require!(opening || siren, CrashoError::WrongStatus);
    require!(r.vrf_pending == 0, CrashoError::VrfInflight);
    r.reseed_due = 0;
    r.vrf_pending = 1;
    Ok(())
}

fn task_id(room: &Pubkey) -> i64 {
    i64::from_le_bytes(room.to_bytes()[..8].try_into().unwrap()) & i64::MAX
}

/// A new copy (Moonswap, Airdrop) goes to the lowest free pad, then the Bench; with nowhere left it is sold on the
/// spot (never lost). Returns where: pad index, MAX_PADS + Bench slot, or 255 if sold.
fn land(h: &mut Home, id: u8, now: i64) -> u8 {
    match economy::place_new(h, id, now) {
        economy::Placed::Pad(p) => p as u8,
        economy::Placed::Bench(b) => (MAX_PADS + b) as u8,
        economy::Placed::Nowhere => {
            h.cash += sell_value(id);
            u8::MAX
        }
    }
}

/// Session points from a VRF callback count only while the room is still live.
fn award_if_live(room: &AccountLoader<Room>, seat: u8, pts: u32, source: game::Source) -> Result<()> {
    let mut r = room.load_mut()?;
    if safety::playing(&r, Clock::get()?.unix_timestamp).is_ok() {
        game::award(&mut r, seat as usize, pts, source);
    }
    Ok(())
}

/// Compare the complete owner total, including weeks spent outside the top 20.
fn week_add(w: &mut Week, owner: Pubkey, pts: u64) {
    if pts == 0 {
        return;
    }
    if let Some(e) = w.top.iter_mut().find(|e| e.owner == owner) {
        e.points = pts;
        return;
    }
    let low = (0..WEEK_TOP).min_by_key(|&i| (w.top[i].points,core::cmp::Reverse(w.top[i].owner))).unwrap_or(0);
    if w.top[low].owner == Pubkey::default() || w.top[low].points < pts || (w.top[low].points == pts && owner < w.top[low].owner) {
        w.top[low] = WeekEntry { owner, points: pts };
    }
}

fn permission_of(account: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[PERMISSION_SEED, account.as_ref()], &ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID).0
}

fn market_task_id(market: &Pubkey, part: u8) -> i64 {
    i64::from_le_bytes(hashv(&[market.as_ref(), &[part]]).to_bytes()[..8].try_into().unwrap()) & i64::MAX
}

/// Schedules a keeper-paid MagicBlock crank task running `ix` every `interval_ms` for `iterations` runs.
#[allow(deprecated)]
fn schedule<'info>(
    keeper: &Account<'info, Keeper>,
    magic_program: AccountInfo<'info>,
    task_id: i64,
    ix: Instruction,
    infos: Vec<AccountInfo<'info>>,
    interval_ms: i64,
    iterations: i64,
) -> Result<()> {
    let payer: &'info AccountInfo<'info> = Box::leak(Box::new(keeper.to_account_info()));
    let magic: &'info AccountInfo<'info> = Box::leak(Box::new(magic_program));
    let infos: &'info [AccountInfo<'info>] = Box::leak(infos.into_boxed_slice());
    ScheduleCrankCpi {
        payer,
        magic_program: magic,
        instruction_accounts: infos,
        args: ScheduleTaskArgs { task_id, execution_interval_millis: interval_ms, iterations, instructions: vec![ix] },
    }
    .invoke_signed(&[&[KEEPER_SEED, &[keeper.bump]]])
    .map_err(Into::into)
}

/// MagicBlock's crank program (validator 1.1.x runs a due task as its top-level `ExecuteCrank`) and Hydra (2.x).
const CRANK_PROGRAM_ID: Pubkey = pubkey!("Crank11111111111111111111111111111111111111");
const HYDRA_EPHEMERAL_ID: Pubkey = pubkey!("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
const HYDRA_TRIGGER: u8 = 1;
// Devnet TEE Hydra fee payer, account 1 in Trigger. Fail closed on executor rotation.
const HYDRA_EXECUTOR: Pubkey = pubkey!("EMArtfJE1Za1Ta9tjjCdXXWQjWnn3E8HmTaf7Lbhtgce");

fn crank_signer_of(keeper: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(&[b"crank-executor", keeper.as_ref()], &CRANK_PROGRAM_ID).0
}

fn hydra_crank_of(keeper: &Pubkey, room: &Pubkey) -> Pubkey {
    let seed = hashv(&[keeper.as_ref(), &task_id(room).to_le_bytes()]).to_bytes();
    Pubkey::find_program_address(&[b"crank", &seed], &HYDRA_EPHEMERAL_ID).0
}

/// Whether the running instruction is the keeper's scheduled task for `room` (from the instructions sysvar), so a
/// player can't tick a room at a moment they pick.
fn scheduled_by_keeper(ixs: &AccountInfo, keeper: &Pubkey, room: &Pubkey, stack_height: usize) -> Result<bool> {
    use anchor_lang::solana_program::sysvar::instructions::{load_current_index_checked, load_instruction_at_checked};
    let cur = load_current_index_checked(ixs)? as usize;
    let top = load_instruction_at_checked(cur, ixs)?;
    if top.program_id == CRANK_PROGRAM_ID
        && top.accounts.first().is_some_and(|m| m.is_signer)
        && top.accounts.get(1).is_some_and(|m| m.pubkey == crank_signer_of(keeper))
    {
        return Ok(true);
    }
    let wraps_this = (top.program_id == crate::ID && stack_height == 1) || top.program_id == CRANK_PROGRAM_ID;
    if !wraps_this || cur == 0 {
        return Ok(false);
    }
    let prev = load_instruction_at_checked(cur - 1, ixs)?;
    Ok(prev.program_id == HYDRA_EPHEMERAL_ID
        && prev.data == [HYDRA_TRIGGER]
        && prev.accounts.get(1).is_some_and(|m| m.pubkey == HYDRA_EXECUTOR && m.is_signer)
        && prev.accounts.first().is_some_and(|m| m.pubkey == hydra_crank_of(keeper, room)))
}

fn fee_vault_of(c: &Config) -> Pubkey {
    Pubkey::find_program_address(&[b"magic-fee-vault", c.er_validator.as_ref()], &DELEGATION_PROGRAM_ID).0
}

// ================================================================ accounts

#[derive(Accounts)]
#[instruction(owner: Pubkey)]
pub struct CreateHome<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = HOME_SPACE, seeds = [HOME_SEED, owner.as_ref()], bump)]
    pub home: AccountLoader<'info, Home>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct JoinHome<'info> {
    pub signer: Signer<'info>,
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut, seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
#[instruction(id: u64, seat: u8)]
pub struct OpenBotHome<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut, seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: AccountLoader<'info, Room>,
    #[account(init, payer = host, space = HOME_SPACE, seeds = [BOT_HOME_SEED, room.key().as_ref(), &[seat]], bump)]
    pub home: AccountLoader<'info, Home>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(id: u64, owner: Pubkey)]
pub struct DelegateHome<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [ROOM_SEED, &id.to_le_bytes()], bump, constraint = room.load()?.status == room_status::SEEDED @ CrashoError::WrongStatus)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the human's Home PDA, by seeds; must have joined this room.
    #[account(mut, del, seeds = [HOME_SEED, owner.as_ref()], bump)]
    pub home: AccountInfo<'info>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(id: u64, seat: u8)]
pub struct DelegateBotHome<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [ROOM_SEED, &id.to_le_bytes()], bump, constraint = room.load()?.status == room_status::SEEDED @ CrashoError::WrongStatus)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the bot seat's Home PDA, by seeds.
    #[account(mut, del, seeds = [BOT_HOME_SEED, room.key().as_ref(), &[seat]], bump)]
    pub home: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct AbortRoomBase<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
}

#[commit]
#[derive(Accounts)]
pub struct OwnerReleaseHome<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,
    /// CHECK: must match home.in_room and a verifiable Room clock.
    pub room: UncheckedAccount<'info>,
    #[account(mut, seeds = [HOME_SEED, home.load()?.owner.as_ref()], bump = home.load()?.bump)]
    pub home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct CreateCollection<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: Core initializes this PDA and assigns its update authority to itself.
    #[account(mut, seeds = [ownership::COLLECTION], bump)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: pinned Core program.
    #[account(address = ownership::CORE, executable)]
    pub core: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(src: u8, id: u8, seq: u32)]
pub struct ClaimOwned<'info> {
    pub owner: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [HOME_SEED, owner.key().as_ref()], bump = home.load()?.bump)]
    pub home: AccountLoader<'info, Home>,
    /// CHECK: Core creates this fresh deterministic asset using our signature.
    #[account(mut, seeds = [b"owned-v1", owner.key().as_ref(), &seq.to_le_bytes()], bump)]
    pub asset: UncheckedAccount<'info>,
    /// CHECK: only the canonical collection may authorize minting.
    #[account(mut, seeds = [ownership::COLLECTION], bump, owner = ownership::CORE)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: pinned Metaplex Core executable
    #[account(address = ownership::CORE, executable)]
    pub core: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BridgeOwned<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(mut, seeds = [HOME_SEED, owner.key().as_ref()], bump = home.load()?.bump)]
    pub home: AccountLoader<'info, Home>,
    /// CHECK: Core owner, collection and canonical metadata verified before transfer.
    #[account(mut, owner = ownership::CORE)]
    pub asset: UncheckedAccount<'info>,
    /// CHECK: canonical collection.
    #[account(seeds = [ownership::COLLECTION], bump, owner = ownership::CORE)]
    pub collection: UncheckedAccount<'info>,
    /// CHECK: only this wallet's Home may debit this vault.
    #[account(seeds = [ownership::VAULT, owner.key().as_ref()], bump)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: pinned Core program.
    #[account(address = ownership::CORE, executable)]
    pub core: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

impl<'info> BridgeOwned<'info> {
    fn transfer(&self, withdraw: bool, bump: u8) -> Result<()> {
        let owner = self.owner.key();
        let vault = self.vault.key();
        let (from, to) = if withdraw { (vault, owner) } else { (owner, vault) };
        let seeds: &[&[u8]] = &[ownership::VAULT, owner.as_ref(), &[bump]];
        let signer = [seeds];
        anchor_lang::solana_program::program::invoke_signed(
            &ownership::transfer(self.asset.key(), self.collection.key(), owner, from, to),
            &[self.asset.to_account_info(), self.collection.to_account_info(), self.owner.to_account_info(),
              self.vault.to_account_info(), self.system_program.to_account_info(), self.core.to_account_info()],
            if withdraw { &signer } else { &[] },
        )?;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct UnjoinHome<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: the room the Home joined (may already be closed); checked against home.in_room.
    pub room: UncheckedAccount<'info>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(seeds=[crate::ID.as_ref()], bump, seeds::program=anchor_lang::solana_program::bpf_loader_upgradeable::ID,
        constraint=program_data.upgrade_authority_address==Some(admin.key()) @ CrashoError::Unauthorized)]
    pub program_data: Account<'info, ProgramData>,
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    #[account(init_if_needed, payer=admin, space=8+PendingConfig::INIT_SPACE, seeds=[b"pending"], bump)]
    pub pending: Account<'info, PendingConfig>,
    pub system_program: Program<'info,System>,
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CrashoError::Unauthorized)]
    pub config: Account<'info, Config>,
}

#[derive(Accounts)]
pub struct InitKeeper<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CrashoError::Unauthorized)]
    pub config: Account<'info, Config>,
    #[account(init, payer = admin, space = 8 + Keeper::INIT_SPACE, seeds = [KEEPER_SEED], bump)]
    pub keeper: Account<'info, Keeper>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateKeeper<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CrashoError::Unauthorized)]
    pub config: Account<'info, Config>,
    /// CHECK: the keeper PDA, by seeds.
    #[account(mut, del, seeds = [KEEPER_SEED], bump)]
    pub keeper: AccountInfo<'info>,
}

#[derive(Accounts)]
#[instruction(owner: Pubkey)]
pub struct CreateProfile<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = 8 + Profile::INIT_SPACE, seeds = [PROFILE_SEED, owner.as_ref()], bump)]
    pub profile: Account<'info, Profile>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Rename<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [PROFILE_SEED, owner.key().as_ref()], bump = profile.bump, has_one = owner @ CrashoError::Unauthorized)]
    pub profile: Account<'info, Profile>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct OpenRoom<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(init, payer = host, space = ROOM_SPACE, seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: AccountLoader<'info, Room>,
    #[account(init, payer=host, space=72+Entitlements::INIT_SPACE, seeds=[b"awards",room.key().as_ref()], bump)]
    pub receipt: Box<Account<'info, Entitlements>>,
    pub system_program: Program<'info, System>,
    #[account(init_if_needed, payer=host, seeds=[b"pool"], bump, space=8+Pool::INIT_SPACE)]
    pub pool: Box<Account<'info,Pool>>,
    #[account(seeds=[b"policy"], bump)]
    pub policy: Box<Account<'info,Policy>>,
    /// CHECK: canonical policy ATA, SPL state checked at admission.
    pub vault: UncheckedAccount<'info>,
    /// CHECK: pinned zero-decimal mint, no issuance or freeze authority.
    pub mint: UncheckedAccount<'info>,
    #[account(seeds=[b"release",&release.digest],bump)]
    pub release: Box<Account<'info,Release>>,
    #[account(seeds=[crate::ID.as_ref()],bump,seeds::program=anchor_lang::solana_program::bpf_loader_upgradeable::ID)]
    pub program_data: Box<Account<'info,ProgramData>>,
}

#[derive(Accounts)]
pub struct RoomRunners<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Account<'info, Keeper>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[0]], bump)]
    pub a0: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[1]], bump)]
    pub a1: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[2]], bump)]
    pub a2: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[3]], bump)]
    pub a3: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[4]], bump)]
    pub a4: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[5]], bump)]
    pub a5: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[6]], bump)]
    pub a6: AccountInfo<'info>,
    /// CHECK: created by Magic, serialized and checked by CRASHO.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[7]], bump)]
    pub a7: AccountInfo<'info>,
    /// CHECK: the EphSystem rent vault is fixed.
    #[account(mut, address = pubkey!("MagicVau1t999999999999999999999999999999999"))]
    pub ephemeral_vault: AccountInfo<'info>,
    /// CHECK: pin the dedicated Magic Account builtin.
    #[account(address = pubkey!("EphSystem1111111111111111111111111111111111"))]
    pub magic_account_program: AccountInfo<'info>,
}

// magicblock-magic-program-api 2.0 MagicAccountInstruction bincode.
// The SDK feature pins solana-address ~2.6, incompatible with Hydra's 2.7.
impl<'info> RoomRunners<'info> {
    fn magic(&self, runner: &AccountInfo<'info>, seat:u8, bump:u8, create:Option<u32>) -> Result<()> {
        let mut data=Vec::with_capacity(8);
        if let Some(len)=create {
            data.extend(0u32.to_le_bytes());
            data.extend(len.to_le_bytes());
        } else { data.extend(2u32.to_le_bytes()); }
        let room=self.room.key();
        let seeds:&[&[&[u8]]]=&[&[KEEPER_SEED,&[self.keeper.bump]],&[AVATAR_SEED,room.as_ref(),&[seat],&[bump]]];
        let ix=Instruction{program_id:self.magic_account_program.key(),data,accounts:vec![
            AccountMeta::new(self.keeper.key(),true),AccountMeta::new(runner.key(),create.is_some()),AccountMeta::new(self.ephemeral_vault.key(),false)
        ]};
        anchor_lang::solana_program::program::invoke_signed(&ix,&[self.keeper.to_account_info(),runner.clone(),self.ephemeral_vault.clone()],
            if create.is_some(){seeds}else{&seeds[..1]})?;
        Ok(())
    }
}

#[vrf]
#[derive(Accounts)]
pub struct RequestSeed<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the MagicBlock VRF queue, checked in the handler.
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct SecretCallback<'info> {
    /// MagicBlock VRF's scoped identity for this program: only the VRF program can sign as it.
    #[account(address = VRF_IDENTITY)]
    pub vrf_program_identity: Signer<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
}

/// A player action that asks MagicBlock's rollup VRF for a roll (Moonswap, Airdrop).
#[vrf]
#[derive(Accounts)]
pub struct Roll<'info> {
    #[account(mut)]
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
    /// CHECK: the rollup VRF queue, checked in the handler.
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct HomeCallback<'info> {
    /// MagicBlock VRF's scoped identity for this program: only the VRF program can sign as it.
    #[account(address = VRF_IDENTITY)]
    pub vrf_program_identity: Signer<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct OpenSecret<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: AccountLoader<'info, Room>,
    #[account(init, payer = host, space = replay::space(config.match_secs), seeds = [SECRET_SEED, room.key().as_ref()], bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(id: u64)]
pub struct DelegateSecret<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: the room PDA, by seeds.
    #[account(seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: UncheckedAccount<'info>,
    /// CHECK: the room's secret PDA, by seeds.
    #[account(mut, del, seeds = [SECRET_SEED, room.key().as_ref()], bump)]
    pub secret: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct SealSecret<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    /// CHECK: the secret's MagicBlock permission PDA.
    #[account(mut, address = permission_of(&secret.key()))]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: MagicBlock permission program.
    #[account(address = ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    /// CHECK: MagicBlock ephemeral vault.
    #[account(mut, address = ephemeral_rollups_sdk::consts::EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: MagicBlock magic program.
    #[account(address = ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct ReleaseSecret<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: the finished room (on the rollup, or already home on Solana).
    pub room: UncheckedAccount<'info>,
    /// CHECK: the room's secret PDA, by seeds.
    #[account(mut, seeds = [SECRET_SEED, room.key().as_ref()], bump)]
    pub secret: AccountInfo<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct SeedCallback<'info> {
    /// MagicBlock VRF's scoped identity for this program: only the VRF program can sign as it.
    #[account(address = VRF_IDENTITY)]
    pub vrf_program_identity: Signer<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
}

#[vrf]
#[derive(Accounts)]
pub struct CrankReseed<'info> {
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    /// CHECK: the scheduled task's trigger.
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
    /// CHECK: the configured rollup queue.
    #[account(mut, address = config.er_vrf_queue)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf]
#[derive(Accounts)]
pub struct RequestReseed<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    /// CHECK: the rollup VRF queue, checked in the handler.
    #[account(mut)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(id: u64)]
pub struct DelegateRoom<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: the room PDA, by seeds; must be seeded.
    #[account(mut, del, seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: AccountInfo<'info>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(id: u64, seat: u8)]
pub struct DelegateAvatar<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [ROOM_SEED, &id.to_le_bytes()], bump, constraint = room.load()?.status == room_status::SEEDED @ CrashoError::WrongStatus)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the avatar PDA, by seeds.
    #[account(mut, del, seeds = [AVATAR_SEED, room.key().as_ref(), &[seat]], bump)]
    pub avatar: AccountInfo<'info>,
}

/// Rollup: start a room; `remaining_accounts` are its 8 avatars, then its 8 Homes, in seat order.
#[vrf]
#[derive(Accounts)]
pub struct StartRoom<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    pub week: AccountLoader<'info, Week>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [MARKET_SEED], bump = market.load()?.bump)]
    pub market: AccountLoader<'info, Market>,
    #[account(seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    /// CHECK: MagicBlock's magic program (schedules the crank).
    #[account(address = ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: the instructions sysvar (the ticks read it).
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
    /// CHECK: the configured rollup queue.
    #[account(mut, address = config.er_vrf_queue)]
    pub oracle_queue: UncheckedAccount<'info>,
}

/// Rollup, host: the bell for a live room; `remaining_accounts` are its 8 avatars, then its 8 Homes, in seat order.
#[derive(Accounts)]
pub struct ArmBell<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    /// CHECK: the pinned validator's magic fee vault (the keeper is a delegated fee payer).
    #[account(mut, seeds = [b"magic-fee-vault", config.er_validator.as_ref()], bump, seeds::program = DELEGATION_PROGRAM_ID)]
    pub magic_fee_vault: UncheckedAccount<'info>,
    /// CHECK: MagicBlock's magic context.
    #[account(mut, address = ephemeral_rollups_sdk::consts::MAGIC_CONTEXT_ID)]
    pub magic_context: UncheckedAccount<'info>,
    /// CHECK: MagicBlock's magic program (schedules the crank).
    #[account(address = ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: the instructions sysvar (the bell reads it).
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
}

/// The crank's tick. Account order is the order start_room schedules; the 8 avatars and 8 Homes follow.
#[vrf]
#[derive(Accounts)]
pub struct Tick<'info> {
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [MARKET_SEED], bump = market.load()?.bump)]
    pub market: AccountLoader<'info, Market>,
    #[account(mut, seeds = [SECRET_SEED, room.key().as_ref()], bump = secret.load()?.bump)]
    pub secret: AccountLoader<'info, RoomSecret>,
    /// CHECK: checked instructions sysvar for the scheduled crank.
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
    /// CHECK: the configured rollup queue.
    #[account(mut, address = config.er_vrf_queue)]
    pub oracle_queue: UncheckedAccount<'info>,
    /// CHECK: schedules the one-shot task.
    #[account(address = ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct Bell<'info> {
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the pinned validator's magic fee vault.
    #[account(mut, address = fee_vault_of(&config))]
    pub magic_fee_vault: UncheckedAccount<'info>,
    /// CHECK: the instructions sysvar: tick runs only as the keeper's scheduled task for this room.
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct EndRoom<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
}

#[commit]
#[derive(Accounts)]
pub struct ReleaseAvatars<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: the finished room (on the rollup, or already home on Solana); the avatars must belong to it.
    pub room: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct InitMarket<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CrashoError::Unauthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(init, payer = admin, space = MARKET_SPACE, seeds = [MARKET_SEED], bump)]
    pub market: AccountLoader<'info, Market>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateMarket<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CrashoError::Unauthorized)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: the market PDA, by seeds.
    #[account(mut, del, seeds = [MARKET_SEED], bump)]
    pub market: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct MarketTick<'info> {
    #[account(mut, seeds = [MARKET_SEED], bump = market.load()?.bump)]
    pub market: AccountLoader<'info, Market>,
}

#[derive(Accounts)]
pub struct ScheduleMarket<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(seeds = [MARKET_SEED], bump = market.load()?.bump)]
    pub market: AccountLoader<'info, Market>,
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    /// CHECK: MagicBlock's magic program (schedules the crank).
    #[account(address = ephemeral_rollups_sdk::consts::MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

/// A move: writes only the avatar (its Home is read for Run Speed).
#[derive(Accounts)]
pub struct Act<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    /// The avatar's Home (checked against room.homes).
    pub home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

/// A player action on the room and their own Home.
#[derive(Accounts)]
pub struct ActMut<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

/// Placing: your Home, plus the victim's Home when you deliver a yoinked brainrot.
#[derive(Accounts)]
pub struct Place<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    #[account(mut)]
    pub victim_home: Option<AccountLoader<'info, Home>>,
    #[account(mut)]
    pub victim_avatar: Option<Box<Account<'info, Avatar>>>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

/// A raid on another seat's Home: start, finish or cancel a hold.
#[derive(Accounts)]
pub struct Raid<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    /// The raider's own Home (read for Carry).
    pub home: AccountLoader<'info, Home>,
    #[account(mut)]
    pub victim_home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct Tag<'info> {
    pub signer: Signer<'info>,
    /// Mutable: a tag awards points to the room's scoreboard.
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[thief.seat]], bump = thief.bump)]
    pub thief: Box<Account<'info, Avatar>>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct SendIt<'info> {
    pub signer: Signer<'info>,
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    #[account(seeds = [MARKET_SEED], bump = market.load()?.bump)]
    pub market: AccountLoader<'info, Market>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct Liquidate<'info> {
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
    #[account(seeds = [MARKET_SEED], bump = market.load()?.bump)]
    pub market: AccountLoader<'info, Market>,
}

#[derive(Accounts)]
pub struct MatureHome<'info> {
    #[account(mut)]
    pub home: AccountLoader<'info, Home>,
}

#[derive(Accounts)]
#[instruction(n: u64)]
pub struct OpenWeek<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = WEEK_SPACE, seeds = [WEEK_SEED, &n.to_le_bytes()], bump)]
    pub week: AccountLoader<'info, Week>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleRoom<'info> {
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: direct host signature or pinned validator through the delegation program.
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CloseRoom<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = host @ CrashoError::NotHost)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut, close = host, seeds = [ROOM_SEED, &id.to_le_bytes()], bump)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [SECRET_SEED, room.key().as_ref()], bump)]
    pub secret: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[0]], bump)]
    pub a0: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[1]], bump)]
    pub a1: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[2]], bump)]
    pub a2: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[3]], bump)]
    pub a3: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[4]], bump)]
    pub a4: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[5]], bump)]
    pub a5: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[6]], bump)]
    pub a6: UncheckedAccount<'info>,
    /// CHECK: exact room PDA. The handler checks ownership before closing old or new layouts.
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[7]], bump)]
    pub a7: UncheckedAccount<'info>,
    #[account(mut,seeds=[b"pool"],bump)]
    pub pool: Box<Account<'info,Pool>>,
    #[account(seeds=[b"awards",room.key().as_ref()],bump)]
    pub receipt: Box<Account<'info,Entitlements>>,

}

#[cfg(test)]
mod bell_tests {
    use super::*;

    #[test]
    fn bell_task_first_run_is_a_noop_and_the_second_rings() {
        let ends = 1_000_300;
        // The crank's immediate first iteration, 300 s early: a clean no-op, not an error.
        assert!(!bell_due(room_status::LIVE, 1_000_000, ends).unwrap());
        // The second iteration lands at or after the bell: rings.
        assert!(bell_due(room_status::LIVE, ends, ends).unwrap());
        assert!(bell_due(room_status::LIVE, ends + 1, ends).unwrap());
        // Just short of the bell (rollup clock lag): an error, so the crank retries.
        assert!(bell_due(room_status::LIVE, ends - 1, ends).is_err());
        // Already ended by the host's fallback: no-op.
        assert!(!bell_due(room_status::LIVE + 1, ends + 30, ends).unwrap());
    }
}

fn closed_rescue(signer: Pubkey, owner: Pubkey, program: Pubkey, empty: bool, lamports: u64, room: Pubkey) -> bool {
    room != Pubkey::default() && signer == owner && program == anchor_lang::system_program::ID && empty && lamports == 0
}
#[test]
fn owner_rescues_only_closed_base_pda() {
    let o = Pubkey::new_unique();
    let r = Pubkey::new_unique();
    let sys = anchor_lang::system_program::ID;
    assert!(closed_rescue(o, o, sys, true, 0, r));
    assert!(!closed_rescue(r, o, sys, true, 0, r));
    assert!(!closed_rescue(o, o, DELEGATION_PROGRAM_ID, true, 0, r));
    assert!(!closed_rescue(o, o, sys, false, 0, r));
    assert!(!closed_rescue(o, o, sys, true, 0, Pubkey::default()));
    assert!(!closed_rescue(o, o, sys, true, 1, r));
}

#[test]
fn one_request_per_siren_even_with_fallback() {
    use bytemuck::Zeroable;
    let mut r = Room::zeroed();
    r.status = room_status::SEEDED;
    begin_reseed(&mut r).unwrap();
    assert!(begin_reseed(&mut r).is_err());
    r.reseeds = 1;
    r.status = room_status::LIVE;
    r.vrf_pending = 0;
    assert!(begin_reseed(&mut r).is_err());
    r.crashes = 1;
    r.reseed_due = 1;
    r.vrf_pending = 1;
    assert!(begin_reseed(&mut r).is_err());
    r.vrf_pending = 0;
    begin_reseed(&mut r).unwrap();
    assert_eq!((r.reseed_due, r.vrf_pending), (0, 1));
    assert!(begin_reseed(&mut r).is_err());
}

#[test]
fn user_built_trigger_and_tick_is_not_the_keeper() {
    use anchor_lang::solana_program::sysvar::instructions::{
        construct_instructions_data, BorrowedAccountMeta, BorrowedInstruction, ID as IXS,
    };
    let keeper = Pubkey::new_unique();
    let room = Pubkey::new_unique();
    let crank = hydra_crank_of(&keeper, &room);
    let check = |executor: Pubkey, signer: bool| {
        let mut data = construct_instructions_data(&[
            BorrowedInstruction {
                program_id: &HYDRA_EPHEMERAL_ID,
                accounts: vec![
                    BorrowedAccountMeta { pubkey: &crank, is_signer: false, is_writable: true },
                    BorrowedAccountMeta { pubkey: &executor, is_signer: signer, is_writable: true },
                    BorrowedAccountMeta { pubkey: &IXS, is_signer: false, is_writable: false },
                ],
                data: &[HYDRA_TRIGGER],
            },
            BorrowedInstruction { program_id: &crate::ID, accounts: vec![], data: instruction::Tick::DISCRIMINATOR },
        ]);
        let end = data.len();
        data[end - 2..].copy_from_slice(&1u16.to_le_bytes());
        let mut lamports = 1;
        let sysvar = AccountInfo::new(&IXS, false, false, &mut lamports, &mut data, &crate::ID, false, 0);
        scheduled_by_keeper(&sysvar, &keeper, &room, 1).unwrap()
    };
    assert!(!check(Pubkey::new_unique(), true));
    assert!(!check(HYDRA_EXECUTOR, false));
    assert!(check(HYDRA_EXECUTOR, true));
}
