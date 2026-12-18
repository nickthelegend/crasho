//! CRASHO on MagicBlock.
//!
//! A match is a `Room` and eight `Avatar`s. The matchmaker opens the room on Solana, MagicBlock VRF seeds it, and the
//! room and its avatars are delegated to an Ephemeral Rollup. There every move, grab, yoink, lock and Send It is a
//! gasless rollup transaction (signed by the player's wallet or a MagicBlock session key), and a MagicBlock crank ticks
//! the room twice a second: income, listings, the Crash (its wave height driven by the live SOL price from MagicBlock's
//! oracle), Green Candle Rain, the Rug Vault door. Every Crash re-rolls the seed with the rollup's VRF. At the bell the
//! crank commits and undelegates everything, and a Magic Action settles each player's Profile on Solana.

use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use anchor_lang::Discriminator;
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
#[allow(deprecated)]
use ephemeral_rollups_sdk::crank::{CancelCrankCpi, ScheduleCrankCpi, ScheduleTaskArgs};
use ephemeral_rollups_sdk::ephem::{CallHandler, MagicIntentBundleBuilder};
use ephemeral_rollups_sdk::vrf::anchor::{vrf, vrf_callback};
use ephemeral_rollups_sdk::vrf::instructions::{create_request_randomness_ix_const, RequestRandomnessParams};
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;
use ephemeral_rollups_sdk::{ActionArgs, ShortAccountMeta};
use session_keys::SessionTokenV2;
use solana_sha256_hasher::hashv;

pub mod catalog;
pub mod error;
pub mod logic;
pub mod price;
pub mod state;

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
/// After the bell the crank keeps running this long, in case a tick is missed.
pub const TICK_GRACE_SECS: i64 = 20;
/// The host can end a room itself this long after its bell if the crank never did.
pub const END_GRACE_SECS: i64 = 15;
pub const SETTLE_ACTION_CU: u32 = 200_000;
/// Send It needs a price published within this many seconds.
pub const SEND_IT_MAX_AGE: i64 = 10;
/// A coin whose feed hasn't moved for this long counts as "market closed" (mood x1).
pub const MARKET_CLOSED_AFTER: i64 = 120;

// ---------------------------------------------------------------- events (clients subscribe to rollup logs)

#[event]
pub struct RoomOpened { pub room: Pubkey, pub id: u64, pub mode: u8, pub humans: u8 }
#[event]
pub struct RoomSeeded { pub room: Pubkey, pub on_rollup: bool }
#[event]
pub struct RoomStarted { pub room: Pubkey, pub ends_at: i64 }
#[event]
pub struct Listed { pub room: Pubkey, pub creatures: [u8; STREET_SLOTS] }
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
pub struct CrashSiren { pub room: Pubkey, pub at: i64, pub top: i32, pub mega: bool, pub sol_move_bps: i64 }
#[event]
pub struct GreenCandleRain { pub room: Pubkey, pub until: i64, pub sol_move_bps: i64 }
#[event]
pub struct Liquidated { pub room: Pubkey, pub seat: u8, pub creature: u8, pub lev: u8, pub entry: u64, pub price: u64 }
#[event]
pub struct SentIt { pub room: Pubkey, pub seat: u8, pub pad: u8, pub lev: u8, pub entry: u64 }
#[event]
pub struct Sold { pub room: Pubkey, pub seat: u8, pub creature: u8, pub value: u64 }
#[event]
pub struct GameOver { pub room: Pubkey, pub winner: u8, pub worth: [u64; 8] }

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
    pub fn update_config(
        ctx: Context<AdminOnly>,
        host: Pubkey,
        er_validator: Pubkey,
        vrf_queue: Pubkey,
        er_vrf_queue: Pubkey,
        match_secs: u32,
        slot_ms: u16,
        dev_hour: bool,
    ) -> Result<()> {
        let c = &mut ctx.accounts.config;
        c.host = host;
        c.er_validator = er_validator;
        c.vrf_queue = vrf_queue;
        c.er_vrf_queue = er_vrf_queue;
        c.match_secs = match_secs.clamp(60, 3_600);
        c.slot_ms = slot_ms.clamp(10, 1_000);
        c.dev_hour = dev_hour;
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
    pub fn open_room(ctx: Context<OpenRoom>, id: u64, mode: u8, players: Vec<Pubkey>) -> Result<()> {
        require!(!players.is_empty() && players.len() <= SEATS, CrashoError::BadSeats);
        require!(mode <= 1, CrashoError::WrongStatus);
        let host = ctx.accounts.host.key();
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        ctx.accounts.config.rooms = ctx.accounts.config.rooms.max(id + 1);
        let mut r = ctx.accounts.room.load_init()?;
        r.id = id;
        r.bump = ctx.bumps.room;
        r.status = room_status::OPEN;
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
        let players_all = r.players;
        let bots = r.bots;
        drop(r);
        let bumps = [
            ctx.bumps.a0, ctx.bumps.a1, ctx.bumps.a2, ctx.bumps.a3, ctx.bumps.a4, ctx.bumps.a5, ctx.bumps.a6, ctx.bumps.a7,
        ];
        let avatars = [
            &mut ctx.accounts.a0, &mut ctx.accounts.a1, &mut ctx.accounts.a2, &mut ctx.accounts.a3,
            &mut ctx.accounts.a4, &mut ctx.accounts.a5, &mut ctx.accounts.a6, &mut ctx.accounts.a7,
        ];
        for (i, a) in avatars.into_iter().enumerate() {
            a.room = room_key;
            a.seat = i as u8;
            a.authority = players_all[i];
            a.bot = bots & (1 << i) != 0;
            a.x = BASES[i].0;
            a.z = BASES[i].1;
            a.bump = bumps[i];
        }
        emit!(RoomOpened { room: room_key, id, mode, humans: players.len() as u8 });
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

    // ============================================================ Rollup: the match

    /// Starts a seeded room and schedules its MagicBlock crank (tick every 500 ms until the bell, plus a grace).
    pub fn start_room<'info>(ctx: Context<'_, '_, 'info, 'info, StartRoom<'info>>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let c = &ctx.accounts.config;
        require_keys_eq!(ctx.accounts.host.key(), c.host, CrashoError::NotHost);
        require_keys_eq!(ctx.accounts.sol_feed.key(), c.sol_feed, CrashoError::FeedMismatch);
        let room_key = ctx.accounts.room.key();
        check_avatars(ctx.remaining_accounts, &room_key)?;
        let sol = price::read(&ctx.accounts.sol_feed.to_account_info(), &c.sol_feed)?;
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::SEEDED, CrashoError::WrongStatus);
        r.status = room_status::LIVE;
        r.started = now;
        r.ends_at = now + c.match_secs as i64;
        r.crash_at = now + FIRST_CRASH;
        r.next_listing = now;
        r.last_income = now;
        r.sol = sol.into();
        r.sol_1m = sol.into();
        r.sol_5m = sol.into();
        r.coin_price[0] = sol.0;
        r.coin_ts[0] = sol.1;
        r.coin_ref[0] = sol.0;
        r.coin_ref_ts[0] = sol.1;
        let iterations = ((c.match_secs as i64 + TICK_GRACE_SECS) * 1000 / TICK_MILLIS as i64).max(1);
        emit!(RoomStarted { room: room_key, ends_at: r.ends_at });
        drop(r);

        let a = &ctx.accounts;
        let mut metas = vec![
            AccountMeta::new(a.keeper.key(), false),
            AccountMeta::new_readonly(a.config.key(), false),
            AccountMeta::new(room_key, false),
            AccountMeta::new_readonly(a.sol_feed.key(), false),
            AccountMeta::new(a.magic_fee_vault.key(), false),
            AccountMeta::new_readonly(a.instructions.key(), false),
            // #[commit] appends magic_program, then magic_context
            AccountMeta::new_readonly(a.magic_program.key(), false),
            AccountMeta::new(a.magic_context.key(), false),
        ];
        let mut infos = vec![
            a.keeper.to_account_info(),
            a.config.to_account_info(),
            a.room.to_account_info(),
            a.sol_feed.to_account_info(),
            a.magic_fee_vault.to_account_info(),
            a.instructions.to_account_info(),
            a.magic_program.to_account_info(),
            a.magic_context.to_account_info(),
        ];
        for av in ctx.remaining_accounts.iter() {
            metas.push(AccountMeta::new(av.key(), false));
            infos.push(av.clone());
        }
        schedule_task(&a.keeper, a.magic_program.to_account_info(), room_key, metas, infos, iterations)
    }

    /// Run only by the keeper's scheduled crank: income, listings, the Crash, rain, the vault door; at the bell, the
    /// room goes home with the settle Magic Action.
    pub fn tick<'info>(ctx: Context<'_, '_, 'info, 'info, Tick<'info>>) -> Result<()> {
        let room_key = ctx.accounts.room.key();
        let height = anchor_lang::solana_program::instruction::get_stack_height();
        require!(
            scheduled_by_keeper(&ctx.accounts.instructions.to_account_info(), &ctx.accounts.keeper.key(), &room_key, height)?,
            CrashoError::NotScheduler
        );
        if ctx.accounts.room.load()?.status != room_status::LIVE {
            return Ok(());
        }
        let now = Clock::get()?.unix_timestamp;
        ctx.accounts.keeper.ticks += 1;
        let sol = price::read(&ctx.accounts.sol_feed.to_account_info(), &ctx.accounts.config.sol_feed).ok();
        let dev_hour = ctx.accounts.config.dev_hour;
        let mut avatars = load_avatars(ctx.remaining_accounts, &room_key)?;
        let over = {
            let mut r = ctx.accounts.room.load_mut()?;
            run_tick(&mut r, room_key, &mut avatars, sol, now, dev_hour)
        };
        store_avatars(ctx.remaining_accounts, &avatars)?;
        if !over {
            return Ok(());
        }
        ctx.accounts.keeper.finished += 1;
        let action = { let r = ctx.accounts.room.load()?; settle_action(&r, room_key, ctx.accounts.keeper.to_account_info()) };
        ctx.accounts.keeper.exit(&crate::ID)?;
        cancel_ticks(
            &ctx.accounts.keeper,
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
            &room_key,
        )?;
        // only the room goes home here: the room and its 8 avatars in one commit need 82 account locks (limit 64);
        // the host sends the avatars home afterwards with release_avatars
        let home = vec![ctx.accounts.room.to_account_info()];
        let keeper = ctx.accounts.keeper.to_account_info();
        MagicIntentBundleBuilder::new(keeper, ctx.accounts.magic_context.to_account_info(), ctx.accounts.magic_program.to_account_info())
            .magic_fee_vault(ctx.accounts.magic_fee_vault.to_account_info())
            .commit_and_undelegate(&home)
            .add_post_undelegate_actions([action])
            .build_and_invoke_signed(&[&[KEEPER_SEED, &[ctx.accounts.keeper.bump]]])?;
        Ok(())
    }

    /// The host ends a room whose crank never rang the bell (END_GRACE_SECS late).
    pub fn end_room<'info>(ctx: Context<'_, '_, 'info, 'info, EndRoom<'info>>) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        check_avatars(ctx.remaining_accounts, &room_key)?;
        {
            let mut r = ctx.accounts.room.load_mut()?;
            require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
            require!(now >= r.ends_at + END_GRACE_SECS, CrashoError::NotOver);
            finish(&mut r, room_key);
        }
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

    /// Rollup, host only: after the bell, sends up to 4 of a finished room's avatars (`remaining_accounts`) home to
    /// Solana, so close_room can reclaim their rent.
    pub fn release_avatars<'info>(ctx: Context<'_, '_, 'info, 'info, ReleaseAvatars<'info>>) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        let n = ctx.remaining_accounts.len();
        require!((1..=4).contains(&n), CrashoError::WrongAvatar);
        let room_key = ctx.accounts.room.key();
        {
            // while the room is still on the rollup, it must have rung its bell
            let data = ctx.accounts.room.try_borrow_data()?;
            if *ctx.accounts.room.owner == crate::ID && data.len() == ROOM_SPACE && data[..8] == *Room::DISCRIMINATOR {
                require!(data[8 + core::mem::offset_of!(Room, status)] >= room_status::ENDED, CrashoError::NotOver);
            }
        }
        for info in ctx.remaining_accounts.iter() {
            require_keys_eq!(*info.owner, crate::ID, CrashoError::WrongAvatar);
            let a = Avatar::try_deserialize(&mut &info.try_borrow_data()?[..])?;
            require_keys_eq!(a.room, room_key, CrashoError::WrongAvatar);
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

    /// Re-rolls the room's seed with MagicBlock VRF on the rollup (the host asks at every Crash siren).
    pub fn request_reseed(ctx: Context<RequestReseed>, caller_seed: [u8; 32]) -> Result<()> {
        require_keys_eq!(ctx.accounts.host.key(), ctx.accounts.config.host, CrashoError::NotHost);
        require_keys_eq!(ctx.accounts.oracle_queue.key(), ctx.accounts.config.er_vrf_queue, CrashoError::InvalidQueue);
        let room = ctx.accounts.room.key();
        {
            let mut r = ctx.accounts.room.load_mut()?;
            require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
            require!(r.vrf_pending == 0, CrashoError::VrfInflight);
            r.vrf_pending = 1;
        }
        let ix = vrf_request(
            ctx.accounts.host.key(),
            ctx.accounts.oracle_queue.key(),
            instruction::ReseedCallback::DISCRIMINATOR.to_vec(),
            hashv(&[&caller_seed, room.as_ref(), &Clock::get()?.slot.to_le_bytes()]).to_bytes(),
            room,
        );
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.host.to_account_info(), &ix)?;
        Ok(())
    }

    pub fn reseed_callback(ctx: Context<SeedCallback>, randomness: [u8; 32]) -> Result<()> {
        let room = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE && r.vrf_pending != 0, CrashoError::WrongStatus);
        r.vrf_pending = 0;
        r.seed = hashv(&[&r.seed, &randomness]).to_bytes();
        r.reseeds += 1;
        emit!(RoomSeeded { room, on_rollup: true });
        Ok(())
    }

    /// Anyone: copies live MagicBlock oracle prices (the feeds in `remaining_accounts`) into the room for mood.
    pub fn refresh_prices<'info>(ctx: Context<'_, '_, 'info, 'info, RefreshPrices<'info>>) -> Result<()> {
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        for feed in ctx.remaining_accounts.iter() {
            let Some(i) = FEEDS.iter().position(|f| *f == feed.key()) else {
                return err!(CrashoError::FeedMismatch);
            };
            let new = price::read(feed, &FEEDS[i])?;
            let (latest, reference) = price::roll((r.coin_price[i], r.coin_ts[i]), (r.coin_ref[i], r.coin_ref_ts[i]), new, 60);
            r.coin_price[i] = latest.0;
            r.coin_ts[i] = latest.1;
            r.coin_ref[i] = reference.0;
            r.coin_ref_ts[i] = reference.1;
        }
        Ok(())
    }

    /// Run: moves your avatar to (x, z), standing on high ground or not. Faster than you can run is refused.
    pub fn step(ctx: Context<Act>, x: i32, z: i32, high: bool) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let r = ctx.accounts.room.load()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let slot = Clock::get()?.slot;
        let slot_ms = ctx.accounts.config.slot_ms as i64;
        let a = &mut ctx.accounts.avatar;
        let seat = a.seat as usize;
        let dt_ms = if a.last_slot == 0 { 2_000 } else { (slot.saturating_sub(a.last_slot) as i64) * slot_ms };
        let loot = a.carry_from[..a.carrying as usize].iter().any(|&f| f != 0);
        let left = spend_stride(a.stride as i64, (a.x, a.z), (x, z), dt_ms, r.bases[seat].upgrades[0], loot)
            .ok_or(error!(CrashoError::TooFast))?;
        a.stride = left as i32;
        a.x = x;
        a.z = z;
        a.high = high && on_high_ground((x, z));
        a.last_slot = slot;
        a.steps += 1;
        Ok(())
    }

    /// Grab a listed brainrot from a street pad (the Rug Vault only while its door is open).
    pub fn grab(ctx: Context<ActMut>, slot: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        let a = &mut ctx.accounts.avatar;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let s = slot as usize;
        require!(s < STREET_SLOTS, CrashoError::Empty);
        let id = r.street[s].creature;
        require!(id != 0, CrashoError::Empty);
        require!(within((a.x, a.z), SLOTS[s], GRAB_RADIUS), CrashoError::TooFar);
        require!(s != VAULT_SLOT || now < r.vault_open_until, CrashoError::VaultShut);
        require!((a.carrying as usize) < carry_cap(r.bases[a.seat as usize].upgrades[1]), CrashoError::HandsFull);
        r.street[s] = Listing::default();
        let k = a.carrying as usize;
        a.carry[k] = id;
        a.carry_from[k] = 0;
        a.carrying += 1;
        emit!(Grabbed { room: room_key, seat: a.seat, creature: id, slot });
        Ok(())
    }

    /// At your base: put the last brainrot you carry on a free pad. A yoinked one is now yours (YOU GOT RUGGED!).
    pub fn place(ctx: Context<ActMut>, spot: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        let a = &mut ctx.accounts.avatar;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let seat = a.seat as usize;
        require!(a.carrying > 0, CrashoError::NothingCarried);
        require!(at_base((a.x, a.z), seat), CrashoError::TooFar);
        let cap = pad_cap(r.bases[seat].upgrades[2]);
        // `spot` picks the spot (spots 0-3 ground floor, 4-7 floor 2, 8-11 the top floor); 255 = the first free one
        let pad = if spot == u8::MAX {
            r.bases[seat].pads[..cap].iter().position(|p| p.creature == 0).ok_or(CrashoError::BaseFull)?
        } else {
            let p = spot as usize;
            require!(p < cap, CrashoError::Maxed);
            require!(r.bases[seat].pads[p].creature == 0, CrashoError::BaseFull);
            p
        };
        let k = a.carrying as usize - 1;
        let (id, from) = (a.carry[k], a.carry_from[k]);
        a.carry[k] = 0;
        a.carry_from[k] = 0;
        a.carrying -= 1;
        r.bases[seat].pads[pad] = Pad { creature: id, placed_at: now, ..Default::default() };
        if from != 0 {
            let victim = from as usize - 1;
            // revenge: you robbed the seat that robbed you, within the window
            let b = &r.bases[seat];
            let revenge = b.robbed_by == from && now - b.robbed_at <= REVENGE_WINDOW;
            // bounty: the richest base pays +25%
            let richest = (0..SEATS).max_by_key(|&i| r.bases[i].cash).unwrap_or(0) == victim;
            let mut bonus = 0;
            if revenge {
                bonus += sell_value(id) * 2;
            }
            if richest {
                bonus += sell_value(id) / 4;
            }
            r.bases[seat].cash += bonus;
            r.bases[seat].earned += bonus;
            r.bases[seat].yoinks += 1;
            r.bases[victim].rugged += 1;
            emit!(Rugged { room: room_key, thief: seat as u8, victim: victim as u8, creature: id, bonus });
        }
        emit!(Placed { room: room_key, seat: seat as u8, creature: id, pad: pad as u8 });
        Ok(())
    }

    /// Start lifting a brainrot off a rival's pad: stand in their base and hold (yoink_finish after 1.5 s).
    pub fn yoink_start(ctx: Context<Act>, victim: u8, pad: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let r = ctx.accounts.room.load()?;
        let a = &mut ctx.accounts.avatar;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        check_yoinkable(&r, a, victim as usize, pad as usize, now)?;
        a.yoink_seat = victim + 1;
        a.yoink_pad = pad;
        a.yoink_slot = Clock::get()?.slot;
        Ok(())
    }

    /// Finish the yoink: still there after holding 1.5 s (+0.75 s per floor up), the brainrot is on your head. Their base locks itself 20 s.
    pub fn yoink_finish(ctx: Context<ActMut>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let slot = Clock::get()?.slot;
        let slot_ms = ctx.accounts.config.slot_ms as i64;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        let a = &mut ctx.accounts.avatar;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        require!(a.yoink_seat != 0, CrashoError::NoYoink);
        let (victim, pad) = (a.yoink_seat as usize - 1, a.yoink_pad as usize);
        require!((slot.saturating_sub(a.yoink_slot) as i64) * slot_ms >= yoink_hold_ms(pad), CrashoError::HoldLonger);
        check_yoinkable(&r, a, victim, pad, now)?;
        let id = r.bases[victim].pads[pad].creature;
        r.bases[victim].pads[pad] = Pad::default();
        let vb = &mut r.bases[victim];
        vb.lock_until = vb.lock_until.max(now + ROBBED_LOCK);
        vb.robbed_by = a.seat + 1;
        vb.robbed_at = now;
        let k = a.carrying as usize;
        a.carry[k] = id;
        a.carry_from[k] = victim as u8 + 1;
        a.carrying += 1;
        a.yoink_seat = 0;
        emit!(Yoinked { room: room_key, thief: a.seat, victim: victim as u8, creature: id });
        Ok(())
    }

    /// Catch a thief carrying your brainrot before they get home: it flies back to your base.
    pub fn tag(ctx: Context<Tag>, thief: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let me = &ctx.accounts.avatar;
        let t = &mut ctx.accounts.thief;
        require!(t.room == room_key && t.seat == thief && thief != me.seat, CrashoError::WrongAvatar);
        require!(within((me.x, me.z), (t.x, t.z), TAG_RADIUS), CrashoError::TooFar);
        let mine = me.seat + 1;
        let k = t.carry_from[..t.carrying as usize].iter().position(|&f| f == mine).ok_or(CrashoError::NothingToTag)?;
        let id = take_carry(t, k);
        return_home(&mut r, me.seat as usize, id, now);
        emit!(Tagged { room: room_key, owner: me.seat, thief, creature: id });
        Ok(())
    }

    /// Diamond Lock: a laser gate over your base for 60 s (+15 s per Lock Time level), then a 120 s cooldown.
    pub fn lock(ctx: Context<ActMut>) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let now = Clock::get()?.unix_timestamp;
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let b = &mut r.bases[ctx.accounts.avatar.seat as usize];
        require!(now >= b.lock_ready, CrashoError::LockCooldown);
        b.lock_until = b.lock_until.max(now + LOCK_SECS + LOCK_PER_LVL * b.upgrades[3] as i64);
        b.lock_ready = b.lock_until + LOCK_COOLDOWN;
        Ok(())
    }

    /// Pawn Shop: sell a brainrot off your base for 40x its base Wen/s.
    pub fn sell(ctx: Context<ActMut>, pad: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let seat = ctx.accounts.avatar.seat as usize;
        let p = r.bases[seat].pads.get(pad as usize).copied().ok_or(CrashoError::Empty)?;
        require!(p.creature != 0, CrashoError::Empty);
        let value = sell_value(p.creature);
        r.bases[seat].pads[pad as usize] = Pad::default();
        r.bases[seat].cash += value;
        emit!(Sold { room: room_key, seat: seat as u8, creature: p.creature, value });
        Ok(())
    }

    /// Send It: 2x / 5x / 10x income for 2 minutes, entered at the coin's live oracle price. If the real coin drops
    /// 0.5% / 0.2% / 0.1% in that window, anyone can liquidate it.
    pub fn send_it(ctx: Context<SendIt>, pad: u8, lev: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        require!(liq_threshold_bps(lev).is_some(), CrashoError::BadLeverage);
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let seat = ctx.accounts.avatar.seat as usize;
        let p = r.bases[seat].pads.get(pad as usize).copied().ok_or(CrashoError::Empty)?;
        require!(p.creature != 0, CrashoError::Empty);
        require!(now >= p.lev_until, CrashoError::AlreadySent);
        let c = coin(p.creature) as usize;
        let (px, ts) = price::read(&ctx.accounts.feed.to_account_info(), &FEEDS[c])?;
        require!(now - ts <= SEND_IT_MAX_AGE, CrashoError::NoPrice);
        let slot = &mut r.bases[seat].pads[pad as usize];
        slot.lev = lev;
        slot.lev_until = now + 120;
        slot.lev_entry = px;
        emit!(SentIt { room: room_key, seat: seat as u8, pad, lev, entry: px });
        Ok(())
    }

    /// Anyone: a sent brainrot whose real coin fell past its threshold is LIQUIDATED: it jumps off the base and runs
    /// down the street, where anyone can grab it.
    pub fn liquidate(ctx: Context<Liquidate>, seat: u8, pad: u8) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let room_key = ctx.accounts.room.key();
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let p = r.bases.get(seat as usize).and_then(|b| b.pads.get(pad as usize)).copied().ok_or(CrashoError::Empty)?;
        require!(p.creature != 0 && p.lev != 0 && now < p.lev_until, CrashoError::NotLiquidated);
        let c = coin(p.creature) as usize;
        let (px, ts) = price::read(&ctx.accounts.feed.to_account_info(), &FEEDS[c])?;
        require!(now - ts <= SEND_IT_MAX_AGE, CrashoError::NoPrice);
        require!(liquidated(p.lev_entry, px, p.lev), CrashoError::NotLiquidated);
        r.bases[seat as usize].pads[pad as usize] = Pad::default();
        r.bases[seat as usize].liquidated += 1;
        // it runs down to a free listing pad of its own tier, or the lowest free one
        let t = tier(p.creature);
        let free = (0..STREET_SLOTS - 1)
            .find(|&s| SLOT_TIER[s] == t && r.street[s].creature == 0)
            .or_else(|| (0..STREET_SLOTS - 1).rev().find(|&s| r.street[s].creature == 0));
        if let Some(s) = free {
            r.street[s] = Listing { creature: p.creature, listed_at: now, ..Default::default() };
        }
        emit!(Liquidated { room: room_key, seat, creature: p.creature, lev: p.lev, entry: p.lev_entry, price: px });
        Ok(())
    }

    /// Upgrades with Wen (price x1.6 per level): 0 Run Speed, 1 Carry, 2 Base Pads, 3 Lock Time.
    pub fn upgrade(ctx: Context<ActMut>, kind: u8) -> Result<()> {
        authorize(&ctx.accounts.avatar, &ctx.accounts.signer.key(), &ctx.accounts.session_token)?;
        let k = kind as usize;
        require!(k < 4, CrashoError::Maxed);
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::LIVE, CrashoError::WrongStatus);
        let b = &mut r.bases[ctx.accounts.avatar.seat as usize];
        require!(b.upgrades[k] < UPGRADE_MAX[k], CrashoError::Maxed);
        let cost = upgrade_cost(k, b.upgrades[k]);
        require!(b.cash >= cost, CrashoError::Broke);
        b.cash -= cost;
        b.upgrades[k] += 1;
        Ok(())
    }

    // ============================================================ Solana: after the bell

    /// Magic Action after the room is undelegated (anyone may also send it): every human seat's Profile records the
    /// match. All human profiles must be passed, in seat order.
    pub fn settle_room<'info>(ctx: Context<'_, '_, 'info, 'info, SettleRoom<'info>>) -> Result<()> {
        let mut r = ctx.accounts.room.load_mut()?;
        require!(r.status == room_status::ENDED, CrashoError::WrongStatus);
        require!(ctx.remaining_accounts.len() == r.humans as usize, CrashoError::WrongProfile);
        for (i, info) in ctx.remaining_accounts.iter().enumerate() {
            let mut p: Account<Profile> = Account::try_from(info)?;
            let expected = Pubkey::create_program_address(&[PROFILE_SEED, r.players[i].as_ref(), &[p.bump]], &crate::ID)
                .map_err(|_| error!(CrashoError::WrongProfile))?;
            require!(info.key() == expected && p.owner == r.players[i], CrashoError::WrongProfile);
            let b = &r.bases[i];
            let worth = net_worth(b.cash, &b.pads.map(|p| p.creature));
            p.games += 1;
            if r.winner as usize == i {
                p.wins += 1;
            }
            p.best_worth = p.best_worth.max(worth);
            p.total_worth += worth;
            p.yoinks += b.yoinks as u32;
            p.rugged += b.rugged as u32;
            p.liquidated += b.liquidated as u32;
            p.exit(&crate::ID)?;
        }
        r.status = room_status::SETTLED;
        Ok(())
    }

    /// The host reclaims a settled room's rent (room + 8 avatars).
    pub fn close_room(ctx: Context<CloseRoom>, _id: u64) -> Result<()> {
        require!(ctx.accounts.room.load()?.status == room_status::SETTLED, CrashoError::WrongStatus);
        Ok(())
    }
}

// ================================================================ the tick, as plain functions

/// One crank tick on a live room. Returns true when the bell rang (the room is finished).
pub fn run_tick(r: &mut Room, room: Pubkey, avatars: &mut [Avatar], sol: Option<(u64, i64)>, now: i64, dev_hour: bool) -> bool {
    r.ticks += 1;
    // live SOL: latest, ~1 minute and ~5 minutes ago
    if let Some(new) = sol {
        let (l, r1) = price::roll(r.sol.t(), r.sol_1m.t(), new, 60);
        let (_, r5) = price::roll(r.sol.t(), r.sol_5m.t(), new, 300);
        r.sol = l.into();
        r.sol_1m = r1.into();
        r.sol_5m = r5.into();
        r.coin_price[0] = l.0;
        r.coin_ts[0] = l.1;
        r.coin_ref[0] = r1.0;
        r.coin_ref_ts[0] = r1.1;
    }
    let move_1m = price::move_bps(r.sol.price, r.sol_1m.price);
    let move_5m = price::move_bps(r.sol.price, r.sol_5m.price);

    // income, with each coin's mood and any live Send It
    let dt = now - r.last_income;
    if dt > 0 {
        let rain = now < r.rain_until;
        for i in 0..SEATS {
            let mut add = 0u64;
            for p in r.bases[i].pads.iter() {
                if p.creature == 0 {
                    continue;
                }
                let c = coin(p.creature) as usize;
                let mood = if now - r.coin_ts[c] <= MARKET_CLOSED_AFTER {
                    mood_bps(r.coin_price[c], r.coin_ref[c])
                } else {
                    10_000
                };
                add += pad_income(p.creature, dt, mood, p.lev, now < p.lev_until);
            }
            if rain {
                add *= 2;
            }
            r.bases[i].cash += add;
            r.bases[i].earned += add;
        }
        r.last_income = now;
    }

    // Green Candle Rain: SOL up > 1% in ~5 minutes doubles income for 20 s (at most every 5 minutes)
    if move_5m >= 100 && now - r.last_rain >= 300 {
        r.rain_until = now + 20;
        r.last_rain = now;
        emit!(GreenCandleRain { room, until: r.rain_until, sol_move_bps: move_5m });
    }

    // the Crash: siren, surge, sweep; a Mega Crash (SOL down > 1% in ~5 minutes) reaches higher and lists a Whale
    if now >= r.crash_at && r.crash_top == 0 {
        let mega = move_5m <= -100;
        r.mega = mega as u8;
        r.crash_top = wave_top(move_1m, mega);
        r.crashes += 1;
        if mega {
            let rand = spawn_rand(r, VAULT_SLOT);
            r.street[VAULT_SLOT] = Listing { creature: roll_creature(&rand, VAULT_SLOT, true, dev_hour), listed_at: now, ..Default::default() };
        }
        emit!(CrashSiren { room, at: r.crash_at, top: r.crash_top, mega, sol_move_bps: move_1m });
    }
    if r.crash_top != 0 {
        if let Some(front) = wave_front(r.crash_at, now, r.crash_top) {
            for a in avatars.iter_mut() {
                if swept((a.x, a.z), a.high, front) {
                    sweep(r, a, room, now);
                }
            }
        } else if now > r.crash_at + CRASH_WARN + CRASH_RISE + CRASH_HOLD {
            r.crash_at += CRASH_EVERY;
            r.crash_top = 0;
            r.mega = 0;
        }
    }

    // the Rug Vault door opens while anyone stands on its plate
    if avatars.iter().any(|a| within((a.x, a.z), (VAULT_PLATE.0, VAULT_PLATE.1), VAULT_PLATE.2)) {
        r.vault_open_until = now + VAULT_OPEN_SECS;
    }

    // listings: every minute, empty and stale pads get a fresh brainrot
    if now >= r.next_listing {
        for s in 0..STREET_SLOTS {
            let l = r.street[s];
            if l.creature == 0 || now - l.listed_at >= LISTING_EVERY {
                let rand = spawn_rand(r, s);
                r.street[s] = Listing { creature: roll_creature(&rand, s, r.mega != 0, dev_hour), listed_at: now, ..Default::default() };
            }
        }
        r.next_listing = now + LISTING_EVERY;
        emit!(Listed { room, creatures: r.street.map(|l| l.creature) });
    }

    if now >= r.ends_at {
        finish(r, room);
        return true;
    }
    false
}

/// Spawn randomness: the VRF seed, a counter and the live SOL price (so nobody can precompute the next listing).
fn spawn_rand(r: &mut Room, slot: usize) -> [u8; 32] {
    r.nonce += 1;
    hashv(&[&r.seed, &r.nonce.to_le_bytes(), &[slot as u8], &r.sol.price.to_le_bytes(), &r.sol.ts.to_le_bytes()]).to_bytes()
}

/// Caught by the wave: everything carried is dropped (yoinked brainrots fly back to their owners) and you wash home.
fn sweep(r: &mut Room, a: &mut Avatar, room: Pubkey, now: i64) {
    let lost = a.carrying;
    while a.carrying > 0 {
        let k = a.carrying as usize - 1;
        let from = a.carry_from[k];
        let id = take_carry(a, k);
        if from != 0 {
            return_home(r, from as usize - 1, id, now);
        }
    }
    let seat = a.seat as usize;
    a.x = BASES[seat].0;
    a.z = BASES[seat].1;
    a.high = false;
    a.yoink_seat = 0;
    a.respawns += 1;
    r.bases[seat].swept += 1;
    emit!(Swept { room, seat: a.seat, lost });
}

fn take_carry(a: &mut Avatar, k: usize) -> u8 {
    let id = a.carry[k];
    let n = a.carrying as usize;
    for j in k..n - 1 {
        a.carry[j] = a.carry[j + 1];
        a.carry_from[j] = a.carry_from[j + 1];
    }
    a.carry[n - 1] = 0;
    a.carry_from[n - 1] = 0;
    a.carrying -= 1;
    id
}

/// Puts a brainrot back on its owner's first free pad (lost if the base is full).
fn return_home(r: &mut Room, seat: usize, id: u8, now: i64) {
    let cap = pad_cap(r.bases[seat].upgrades[2]);
    if let Some(p) = r.bases[seat].pads[..cap].iter().position(|p| p.creature == 0) {
        r.bases[seat].pads[p] = Pad { creature: id, placed_at: now, ..Default::default() };
    }
}

fn finish(r: &mut Room, room: Pubkey) {
    let worth: [u64; 8] = core::array::from_fn(|i| net_worth(r.bases[i].cash, &r.bases[i].pads.map(|p| p.creature)));
    r.winner = (0..SEATS).max_by_key(|&i| (worth[i], core::cmp::Reverse(i))).unwrap_or(0) as u8;
    r.status = room_status::ENDED;
    emit!(GameOver { room, winner: r.winner, worth });
}

fn check_yoinkable(r: &Room, a: &Avatar, victim: usize, pad: usize, now: i64) -> Result<()> {
    require!(victim < SEATS && pad < MAX_PADS, CrashoError::Empty);
    require!(victim != a.seat as usize, CrashoError::SelfRob);
    require!(now >= r.started + NEWBIE_SHIELD, CrashoError::Shielded);
    require!(at_base((a.x, a.z), victim), CrashoError::TooFar);
    let b = &r.bases[victim];
    require!(now >= b.lock_until, CrashoError::Locked);
    let p = b.pads[pad];
    require!(p.creature != 0, CrashoError::Empty);
    require!(now >= p.placed_at + FRESH_SAFE, CrashoError::Shielded);
    require!((a.carrying as usize) < carry_cap(r.bases[a.seat as usize].upgrades[1]), CrashoError::HandsFull);
    Ok(())
}

// ================================================================ helpers

fn pinned(c: &Config) -> Result<Pubkey> {
    require!(c.er_validator != Pubkey::default(), CrashoError::NoValidator);
    Ok(c.er_validator)
}

/// The avatar's own wallet, or a MagicBlock session key (gpl_session V2) the wallet issued for this program.
fn authorize(a: &Avatar, signer: &Pubkey, token: &Option<Account<SessionTokenV2>>) -> Result<()> {
    if *signer == a.authority {
        return Ok(());
    }
    let t = token.as_ref().ok_or(CrashoError::NotYourSeat)?;
    let (expected, _) = Pubkey::find_program_address(
        &[SessionTokenV2::SEED_PREFIX.as_bytes(), crate::ID.as_ref(), signer.as_ref(), a.authority.as_ref()],
        &session_keys::ID,
    );
    require_keys_eq!(t.key(), expected, CrashoError::NotYourSeat);
    require!(
        t.authority == a.authority && t.target_program == crate::ID && t.session_signer == *signer,
        CrashoError::NotYourSeat
    );
    require!(Clock::get()?.unix_timestamp < t.valid_until, CrashoError::NotYourSeat);
    Ok(())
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

fn store_avatars(infos: &[AccountInfo], avatars: &[Avatar]) -> Result<()> {
    for (info, a) in infos.iter().zip(avatars) {
        let mut data = info.try_borrow_mut_data()?;
        a.try_serialize(&mut &mut data[..])?;
    }
    Ok(())
}

fn vrf_request(payer: Pubkey, queue: Pubkey, discriminator: Vec<u8>, seed: [u8; 32], room: Pubkey) -> Instruction {
    create_request_randomness_ix_const(
        RequestRandomnessParams {
            payer,
            oracle_queue: queue,
            callback_program_id: crate::ID,
            callback_discriminator: discriminator,
            caller_seed: seed,
            accounts_metas: Some(vec![SerializableAccountMeta { pubkey: room, is_signer: false, is_writable: true }]),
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
    let mut accounts = vec![short(room, true)];
    for i in 0..r.humans as usize {
        accounts.push(short(Pubkey::find_program_address(&[PROFILE_SEED, r.players[i].as_ref()], &crate::ID).0, true));
    }
    CallHandler {
        destination_program: crate::ID,
        accounts,
        args: ActionArgs::new(anchor_lang::InstructionData::data(&crate::instruction::SettleRoom {})),
        escrow_authority: escrow_auth,
        compute_units: SETTLE_ACTION_CU,
    }
}

fn task_id(room: &Pubkey) -> i64 {
    i64::from_le_bytes(room.to_bytes()[..8].try_into().unwrap()) & i64::MAX
}

#[allow(deprecated)]
fn schedule_task<'info>(
    keeper: &Account<'info, Keeper>,
    magic_program: AccountInfo<'info>,
    room: Pubkey,
    metas: Vec<AccountMeta>,
    infos: Vec<AccountInfo<'info>>,
    iterations: i64,
) -> Result<()> {
    let ix = Instruction { program_id: crate::ID, accounts: metas, data: anchor_lang::InstructionData::data(&crate::instruction::Tick {}) };
    let payer: &'info AccountInfo<'info> = Box::leak(Box::new(keeper.to_account_info()));
    let magic: &'info AccountInfo<'info> = Box::leak(Box::new(magic_program));
    let infos: &'info [AccountInfo<'info>] = Box::leak(infos.into_boxed_slice());
    ScheduleCrankCpi {
        payer,
        magic_program: magic,
        instruction_accounts: infos,
        args: ScheduleTaskArgs { task_id: task_id(&room), execution_interval_millis: TICK_MILLIS as i64, iterations, instructions: vec![ix] },
    }
    .invoke_signed(&[&[KEEPER_SEED, &[keeper.bump]]])
    .map_err(Into::into)
}

#[allow(deprecated)]
fn cancel_ticks<'info>(keeper: &Account<'info, Keeper>, magic_context: AccountInfo<'info>, magic_program: AccountInfo<'info>, room: &Pubkey) -> Result<()> {
    let authority: &'info AccountInfo<'info> = Box::leak(Box::new(keeper.to_account_info()));
    let task_context: &'info AccountInfo<'info> = Box::leak(Box::new(magic_context));
    let magic: &'info AccountInfo<'info> = Box::leak(Box::new(magic_program));
    CancelCrankCpi { authority, task_context, magic_program: magic, crank_id: task_id(room) }
        .invoke_signed(&[&[KEEPER_SEED, &[keeper.bump]]])
        .map_err(Into::into)
}

/// MagicBlock's crank program (validator 1.1.x runs a due task as its top-level `ExecuteCrank`) and Hydra (2.x).
const CRANK_PROGRAM_ID: Pubkey = pubkey!("Crank11111111111111111111111111111111111111");
const HYDRA_EPHEMERAL_ID: Pubkey = pubkey!("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
const HYDRA_TRIGGER: u8 = 1;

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
        && prev.accounts.first().is_some_and(|m| m.pubkey == hydra_crank_of(keeper, room)))
}

fn fee_vault_of(c: &Config) -> Pubkey {
    Pubkey::find_program_address(&[b"magic-fee-vault", c.er_validator.as_ref()], &DELEGATION_PROGRAM_ID).0
}

// ================================================================ accounts

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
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
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[0]], bump)]
    pub a0: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[1]], bump)]
    pub a1: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[2]], bump)]
    pub a2: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[3]], bump)]
    pub a3: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[4]], bump)]
    pub a4: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[5]], bump)]
    pub a5: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[6]], bump)]
    pub a6: Box<Account<'info, Avatar>>,
    #[account(init, payer = host, space = 8 + Avatar::INIT_SPACE, seeds = [AVATAR_SEED, room.key().as_ref(), &[7]], bump)]
    pub a7: Box<Account<'info, Avatar>>,
    pub system_program: Program<'info, System>,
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
pub struct SeedCallback<'info> {
    /// MagicBlock VRF's scoped identity for this program: only the VRF program can sign as it.
    #[account(address = VRF_IDENTITY)]
    pub vrf_program_identity: Signer<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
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

/// Rollup: start a room; `remaining_accounts` are its 8 avatars in seat order.
#[derive(Accounts)]
pub struct StartRoom<'info> {
    pub host: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the SOL MagicBlock oracle feed, checked against the config.
    pub sol_feed: UncheckedAccount<'info>,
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
    /// CHECK: the instructions sysvar (the ticks read it).
    #[account(address = anchor_lang::solana_program::sysvar::instructions::ID)]
    pub instructions: UncheckedAccount<'info>,
}

/// The crank's tick. Account order is the order start_room schedules; the 8 avatars follow as remaining accounts.
#[commit]
#[derive(Accounts)]
pub struct Tick<'info> {
    #[account(mut, seeds = [KEEPER_SEED], bump = keeper.bump)]
    pub keeper: Box<Account<'info, Keeper>>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: checked against the config by price::read.
    pub sol_feed: UncheckedAccount<'info>,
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
pub struct RefreshPrices<'info> {
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
}

/// A player action that only writes the avatar.
#[derive(Accounts)]
pub struct Act<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

/// A player action that writes the room too.
#[derive(Accounts)]
pub struct ActMut<'info> {
    pub signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct Tag<'info> {
    pub signer: Signer<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    #[account(mut, seeds = [AVATAR_SEED, room.key().as_ref(), &[thief.seat]], bump = thief.bump)]
    pub thief: Box<Account<'info, Avatar>>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct SendIt<'info> {
    pub signer: Signer<'info>,
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    #[account(seeds = [AVATAR_SEED, room.key().as_ref(), &[avatar.seat]], bump = avatar.bump)]
    pub avatar: Box<Account<'info, Avatar>>,
    /// CHECK: the brainrot's coin feed, checked by price::read against the catalog.
    pub feed: UncheckedAccount<'info>,
    pub session_token: Option<Account<'info, SessionTokenV2>>,
}

#[derive(Accounts)]
pub struct Liquidate<'info> {
    #[account(mut)]
    pub room: AccountLoader<'info, Room>,
    /// CHECK: the brainrot's coin feed, checked by price::read against the catalog.
    pub feed: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct SettleRoom<'info> {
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
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[0]], bump = a0.bump)]
    pub a0: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[1]], bump = a1.bump)]
    pub a1: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[2]], bump = a2.bump)]
    pub a2: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[3]], bump = a3.bump)]
    pub a3: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[4]], bump = a4.bump)]
    pub a4: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[5]], bump = a5.bump)]
    pub a5: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[6]], bump = a6.bump)]
    pub a6: Box<Account<'info, Avatar>>,
    #[account(mut, close = host, seeds = [AVATAR_SEED, room.key().as_ref(), &[7]], bump = a7.bump)]
    pub a7: Box<Account<'info, Avatar>>,
}
