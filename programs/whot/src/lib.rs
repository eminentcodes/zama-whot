//! A two-seat Whot table that lives on a MagicBlock ephemeral rollup.
//!
//! Base layer holds the money: chips sit in a vault owned by the table PDA and
//! only move when a hand is settled. The rollup holds the game: plays are free,
//! turn latency is one block, and the shuffle comes from the VRF oracle rather
//! than from anyone at the table. The shoe and both hands are delegated to the
//! TEE validator and wrapped in ephemeral permissions, so a client can only read
//! the hand it owns.

use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer as TokenTransfer};
use ephemeral_rollups_sdk::access_control::instructions::CreateEphemeralPermissionCpi;
use ephemeral_rollups_sdk::access_control::structs::{EphemeralMembersArgs, Member, PERMISSION_SEED};
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral};
use ephemeral_rollups_sdk::consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID, PERMISSION_PROGRAM_ID};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::{
    anchor::{vrf, vrf_callback},
    vrf::{
        self,
        consts::program_identity_pubkey,
        instructions::{create_request_randomness_ix_const, RequestRandomnessParams},
        types::SerializableAccountMeta,
    },
};

mod cards;

use cards::{matches, shuffle, NO_DEMAND, SHOE_LEN, WHOT};

declare_id!("8oCqZHycYoGWkPnh42s8tpPYC5VXugpU18x6ZQbbmqmv");

pub const TABLE_SEED: &[u8] = b"table";
pub const HAND_SEED: &[u8] = b"hand";
pub const SHOE_SEED: &[u8] = b"shoe";

pub const OPEN: u8 = 0;
pub const READY: u8 = 1;
pub const DEALING: u8 = 2;
pub const ACTIVE: u8 = 3;
pub const FINISHED: u8 = 4;
pub const CANCELLED: u8 = 5;

pub const NONE: u8 = 255;
pub const SLOTS: usize = 12;
pub const HAND_SIZE: u8 = 6;

// The hand PDA pays for its own ephemeral permission, so it needs rent money
// before it is delegated. Ten million lamports is comfortably above one member.
pub const PERMISSION_LAMPORTS: u64 = 10_000_000;

const PROGRAM_IDENTITY: Pubkey = program_identity_pubkey(&crate::ID);

#[ephemeral]
#[program]
pub mod whot {
    use super::*;

    /// Host opens a table and posts the first stake. One table per wallet:
    /// the PDA is seeded by the host alone, so an abandoned table is replaced
    /// by cancelling it rather than by minting a second one.
    pub fn create_table(ctx: Context<CreateTable>, stake: u64, session: Pubkey) -> Result<()> {
        require!(stake > 0, WhotError::StakeRequired);
        let table_key = ctx.accounts.table.key();
        let host_key = ctx.accounts.host.key();

        let table = &mut ctx.accounts.table;
        table.host = host_key;
        table.guest = Pubkey::default();
        table.mint = ctx.accounts.mint.key();
        table.vault = ctx.accounts.vault.key();
        table.stake = stake;
        table.pot = stake;
        table.round = 0;
        table.state = OPEN;
        table.turn = 0;
        table.top = 0;
        table.demand = NO_DEMAND;
        table.winner = NONE;
        table.counts = [0, 0];
        table.bump = ctx.bumps.table;

        open_hand(&mut ctx.accounts.hand0, table_key, 0, session)?;
        open_hand(&mut ctx.accounts.hand1, table_key, 1, Pubkey::default())?;

        ctx.accounts.shoe.table = table_key;
        ctx.accounts.shoe.cursor = SHOE_LEN as u8;
        ctx.accounts.shoe.bump = ctx.bumps.shoe;

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TokenTransfer {
                    from: ctx.accounts.host_token.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.host.to_account_info(),
                },
            ),
            stake,
        )?;

        fund_hand(&ctx.accounts.host, &ctx.accounts.hand0, PERMISSION_LAMPORTS)?;
        fund_hand(&ctx.accounts.host, &ctx.accounts.hand1, PERMISSION_LAMPORTS)?;

        emit!(TableOpened { table: table_key, host: host_key, stake });
        Ok(())
    }

    /// Guest takes the second seat and matches the stake.
    pub fn join_table(ctx: Context<JoinTable>, session: Pubkey) -> Result<()> {
        let table = &mut ctx.accounts.table;
        require!(table.state == OPEN, WhotError::TableNotOpen);
        require!(table.guest == Pubkey::default(), WhotError::SeatTaken);
        let guest = ctx.accounts.guest.key();
        require!(guest != table.host, WhotError::HostCannotSitTwice);

        table.guest = guest;
        table.pot = table
            .pot
            .checked_add(table.stake)
            .ok_or(WhotError::Overflow)?;
        table.state = READY;

        ctx.accounts.hand1.session = session;

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TokenTransfer {
                    from: ctx.accounts.guest_token.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                    authority: ctx.accounts.guest.to_account_info(),
                },
            ),
            table.stake,
        )?;

        emit!(SeatTaken { table: table.key(), guest });
        Ok(())
    }

    /// Base layer. Moves the table into the rollup that the host chose.
    pub fn delegate_table(ctx: Context<DelegateTable>, validator: Option<Pubkey>) -> Result<()> {
        ctx.accounts.delegate_table(
            &ctx.accounts.host,
            &[TABLE_SEED, ctx.accounts.host.key().as_ref()],
            DelegateConfig { validator, ..Default::default() },
        )?;
        Ok(())
    }

    /// Base layer. Called once per hand and again for the shoe.
    pub fn delegate_hand(ctx: Context<DelegateHand>, seat: u8, validator: Option<Pubkey>) -> Result<()> {
        require!(seat <= 1, WhotError::BadSeat);
        ctx.accounts.delegate_hand(
            &ctx.accounts.host,
            &[HAND_SEED, ctx.accounts.table.key().as_ref(), &[seat]],
            DelegateConfig { validator, ..Default::default() },
        )?;
        Ok(())
    }

    pub fn delegate_shoe(ctx: Context<DelegateShoe>, validator: Option<Pubkey>) -> Result<()> {
        ctx.accounts.delegate_shoe(
            &ctx.accounts.host,
            &[SHOE_SEED, ctx.accounts.table.key().as_ref()],
            DelegateConfig { validator, ..Default::default() },
        )?;
        Ok(())
    }

    /// Rollup. Asks the VRF oracle to shuffle. The callback below does the deal;
    /// a successful request only means the oracle accepted the work.
    pub fn request_deal(ctx: Context<RequestDeal>, client_seed: [u8; 32]) -> Result<()> {
        let table = &mut ctx.accounts.table;
        require!(table.state == READY || table.state == DEALING, WhotError::NotReadyToDeal);
        require!(table.guest != Pubkey::default(), WhotError::WaitingForGuest);
        table.state = DEALING;

        let table_key = table.key();
        let (hand0, _) = Pubkey::find_program_address(
            &[HAND_SEED, table_key.as_ref(), &[0]],
            &crate::ID,
        );
        let (hand1, _) = Pubkey::find_program_address(
            &[HAND_SEED, table_key.as_ref(), &[1]],
            &crate::ID,
        );

        let params = RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: crate::ID,
            callback_discriminator: instruction::VrfDeal::DISCRIMINATOR.to_vec(),
            caller_seed: client_seed,
            accounts_metas: Some(vec![
                SerializableAccountMeta { pubkey: table_key, is_signer: false, is_writable: true },
                SerializableAccountMeta { pubkey: hand0, is_signer: false, is_writable: true },
                SerializableAccountMeta { pubkey: hand1, is_signer: false, is_writable: true },
            ]),
            ..Default::default()
        };
        let ix = create_request_randomness_ix_const(params, PROGRAM_IDENTITY);
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        Ok(())
    }

    /// Oracle callback. Runs the Fisher-Yates shuffle and deals six cards each.
    pub fn vrf_deal(ctx: Context<VrfDeal>, randomness: [u8; 32]) -> Result<()> {
        let table = &mut ctx.accounts.table;
        require!(table.state == DEALING, WhotError::NotDealing);

        let mut shoe = cards::build_shoe();
        shuffle(&mut shoe, &randomness);

        let hand0 = &mut ctx.accounts.hand0;
        let hand1 = &mut ctx.accounts.hand1;
        deal(hand0, &shoe, 0)?;
        deal(hand1, &shoe, 6)?;

        table.top = shoe[12];
        table.demand = NO_DEMAND;
        table.turn = 0;
        table.state = ACTIVE;
        table.round = table.round.saturating_add(1);
        table.counts = [HAND_SIZE, HAND_SIZE];

        let shoe_account = &mut ctx.accounts.shoe;
        shoe_account.cards = shoe;
        shoe_account.cursor = 13;

        emit!(HandDealt { table: table.key(), round: table.round });
        Ok(())
    }

    /// Runs on the rollup. One card, one turn. The signer is either the seat's
    /// wallet or the session key that wallet registered when it sat down.
    pub fn play_card(
        ctx: Context<PlayCard>,
        seat: u8,
        slot: u8,
        demand: Option<u8>,
    ) -> Result<()> {
        require!(seat <= 1, WhotError::BadSeat);
        let table = &mut ctx.accounts.table;
        require!(table.state == ACTIVE, WhotError::HandNotLive);
        require!(table.turn == seat, WhotError::NotYourTurn);

        let player = player_of(table, seat);
        require!(
            ctx.accounts.signer.key() == player
                || (ctx.accounts.hand.session != Pubkey::default()
                    && ctx.accounts.signer.key() == ctx.accounts.hand.session),
            WhotError::NotYourSeat
        );

        let hand = &mut ctx.accounts.hand;
        require!(hand.table == table.key(), WhotError::WrongHand);
        require!(hand.seat == seat, WhotError::WrongHand);
        require!((slot as usize) < hand.len as usize, WhotError::NoSuchCard);

        let card = hand.cards[slot as usize];
        require!(matches(card, table.top, table.demand), WhotError::CardDoesNotMatch);

        if card == WHOT {
            let wanted = demand.ok_or(WhotError::WhotNeedsAShape)?;
            require!(wanted <= 4, WhotError::BadShape);
            table.demand = wanted;
        } else {
            table.demand = NO_DEMAND;
        }

        hand.remove(slot as usize);
        table.counts[seat as usize] = hand.len;
        table.top = card;

        if hand.len == 0 {
            table.state = FINISHED;
            table.winner = seat;
            // Nothing of the round survives into the base layer.
            clear_table_state(hand, &mut ctx.accounts.other_hand, table);
            emit!(HandWon { table: table.key(), seat, round: table.round });
            return Ok(());
        }

        let other = &mut ctx.accounts.other_hand;
        require!(other.table == table.key(), WhotError::WrongHand);
        require!(other.seat == (seat ^ 1), WhotError::WrongHand);

        let mut keep_turn = false;
        match cards::number(card) {
            1 => keep_turn = true,
            2 => draw_into(other, &mut ctx.accounts.shoe, 2),
            5 => draw_into(other, &mut ctx.accounts.shoe, 3),
            14 => {
                draw_into(other, &mut ctx.accounts.shoe, 1);
                keep_turn = true;
            }
            _ => {}
        }
        table.counts[(seat ^ 1) as usize] = other.len;

        if !keep_turn {
            table.turn = seat ^ 1;
        }

        emit!(CardPlayed { table: table.key(), seat, card, keep_turn });
        Ok(())
    }

    /// Runs on the rollup. Draw one when the hand has no answer, then pass.
    pub fn draw_card(ctx: Context<DrawCard>, seat: u8) -> Result<()> {
        require!(seat <= 1, WhotError::BadSeat);
        let table = &mut ctx.accounts.table;
        require!(table.state == ACTIVE, WhotError::HandNotLive);
        require!(table.turn == seat, WhotError::NotYourTurn);

        let player = player_of(table, seat);
        require!(
            ctx.accounts.signer.key() == player
                || (ctx.accounts.hand.session != Pubkey::default()
                    && ctx.accounts.signer.key() == ctx.accounts.hand.session),
            WhotError::NotYourSeat
        );

        let hand = &mut ctx.accounts.hand;
        require!(hand.table == table.key() && hand.seat == seat, WhotError::WrongHand);

        draw_into(hand, &mut ctx.accounts.shoe, 1);
        table.counts[seat as usize] = hand.len;
        table.turn = seat ^ 1;
        emit!(CardDrawn { table: table.key(), seat });
        Ok(())
    }

    /// Rollup. Copies the table back to Solana without giving up the delegation.
    pub fn commit_table(ctx: Context<CommitTable>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit(&[ctx.accounts.table.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    /// Rollup. Final copy back to Solana, then the account is ours on L1 again.
    pub fn undelegate_table(ctx: Context<UndelegateTable>) -> Result<()> {
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[
            ctx.accounts.table.to_account_info(),
            ctx.accounts.hand0.to_account_info(),
            ctx.accounts.hand1.to_account_info(),
            ctx.accounts.shoe.to_account_info(),
        ])
        .build_and_invoke()?;
        Ok(())
    }

    /// Base layer. Pays the pot and closes the round out.
    pub fn settle_table(ctx: Context<SettleTable>) -> Result<()> {
        let table = &mut ctx.accounts.table;
        require!(table.state == FINISHED, WhotError::HandNotFinished);
        require!(table.winner <= 1, WhotError::NoWinner);
        let winner = player_of(table, table.winner);
        require!(ctx.accounts.winner_token.owner == winner, WhotError::WrongWinnerAccount);
        require!(ctx.accounts.winner_token.mint == table.mint, WhotError::WrongMint);

        let pot = table.pot;
        table.pot = 0;

        let host = table.host;
        let bump = table.bump;
        let seeds: &[&[u8]] = &[TABLE_SEED, host.as_ref(), &[bump]];
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TokenTransfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.winner_token.to_account_info(),
                    authority: ctx.accounts.table.to_account_info(),
                },
                &[seeds],
            ),
            pot,
        )?;

        emit!(TableSettled { table: table.key(), winner, amount: pot });
        Ok(())
    }

    /// Base layer. Host walks away before anyone sits: the stake goes home.
    pub fn cancel_table(ctx: Context<CancelTable>) -> Result<()> {
        let table = &mut ctx.accounts.table;
        require!(table.state == OPEN, WhotError::TableAlreadyLive);
        require!(ctx.accounts.host.key() == table.host, WhotError::NotYourSeat);

        let stake = table.stake;
        table.state = CANCELLED;
        table.pot = 0;

        let host = table.host;
        let bump = table.bump;
        let seeds: &[&[u8]] = &[TABLE_SEED, host.as_ref(), &[bump]];
        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TokenTransfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.host_token.to_account_info(),
                    authority: ctx.accounts.table.to_account_info(),
                },
                &[seeds],
            ),
            stake,
        )?;
        Ok(())
    }

    /// Rollup, TEE only. Makes a hand readable by exactly one wallet.
    pub fn init_permission(ctx: Context<InitPermission>, seat: u8) -> Result<()> {
        require!(seat <= 1, WhotError::BadSeat);
        let player = player_of(&ctx.accounts.table, seat);
        let hand = &ctx.accounts.hand;

        let table_key = ctx.accounts.table.key();
        let seeds: &[&[u8]] = &[HAND_SEED, table_key.as_ref(), &[seat], &[hand.bump]];

        CreateEphemeralPermissionCpi {
            payer: ctx.accounts.hand.to_account_info(),
            permissioned_account: ctx.accounts.hand.to_account_info(),
            permission: ctx.accounts.permission.to_account_info(),
            vault: ctx.accounts.ephemeral_vault.to_account_info(),
            magic_program: ctx.accounts.magic_program.to_account_info(),
            permission_program: ctx.accounts.permission_program.to_account_info(),
            args: EphemeralMembersArgs {
                is_private: true,
                members: vec![Member { flags: 0, pubkey: player }],
            },
        }
        .invoke_signed(&[seeds])?;
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(stake: u64, session: Pubkey)]
pub struct CreateTable<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(
        init,
        payer = host,
        space = Table::LEN,
        seeds = [TABLE_SEED, host.key().as_ref()],
        bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        init,
        payer = host,
        space = Hand::LEN,
        seeds = [HAND_SEED, table.key().as_ref(), &[0]],
        bump
    )]
    pub hand0: Account<'info, Hand>,
    #[account(
        init,
        payer = host,
        space = Hand::LEN,
        seeds = [HAND_SEED, table.key().as_ref(), &[1]],
        bump
    )]
    pub hand1: Account<'info, Hand>,
    #[account(
        init,
        payer = host,
        space = Shoe::LEN,
        seeds = [SHOE_SEED, table.key().as_ref()],
        bump
    )]
    pub shoe: Account<'info, Shoe>,
    pub mint: Account<'info, Mint>,
    #[account(mut, token::mint = mint, token::authority = host)]
    pub host_token: Account<'info, TokenAccount>,
    #[account(
        init,
        payer = host,
        token::mint = mint,
        token::authority = table
    )]
    pub vault: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinTable<'info> {
    #[account(mut)]
    pub guest: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [HAND_SEED, table.key().as_ref(), &[1]],
        bump = hand1.bump
    )]
    pub hand1: Account<'info, Hand>,
    #[account(mut, address = table.vault)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = table.mint, token::authority = guest)]
    pub guest_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateTable<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    /// CHECK: the table PDA; delegation replaces its owner on L1.
    #[account(mut, del, seeds = [TABLE_SEED, host.key().as_ref()], bump)]
    pub table: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(seat: u8, validator: Option<Pubkey>)]
pub struct DelegateHand<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    /// CHECK: only used for its key in the hand seeds.
    pub table: UncheckedAccount<'info>,
    /// CHECK: the hand PDA for this seat.
    #[account(
        mut,
        del,
        seeds = [HAND_SEED, table.key().as_ref(), &[seat]],
        bump
    )]
    pub hand: UncheckedAccount<'info>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegateShoe<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    /// CHECK: only used for its key in the shoe seeds.
    pub table: UncheckedAccount<'info>,
    /// CHECK: the shoe PDA.
    #[account(mut, del, seeds = [SHOE_SEED, table.key().as_ref()], bump)]
    pub shoe: UncheckedAccount<'info>,
}

#[vrf]
#[derive(Accounts)]
pub struct RequestDeal<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    /// CHECK: the VRF oracle queue; the constraint pins it to the two shipped queues.
    #[account(
        mut,
        constraint =
            oracle_queue.key() == vrf::consts::DEFAULT_QUEUE ||
            oracle_queue.key() == vrf::consts::DEFAULT_EPHEMERAL_QUEUE ||
            oracle_queue.key() == vrf::consts::DEFAULT_TEST_QUEUE ||
            oracle_queue.key() == vrf::consts::DEFAULT_EPHEMERAL_TEST_QUEUE
    )]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct VrfDeal<'info> {
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [HAND_SEED, table.key().as_ref(), &[0]],
        bump = hand0.bump
    )]
    pub hand0: Account<'info, Hand>,
    #[account(
        mut,
        seeds = [HAND_SEED, table.key().as_ref(), &[1]],
        bump = hand1.bump
    )]
    pub hand1: Account<'info, Hand>,
    #[account(
        mut,
        seeds = [SHOE_SEED, table.key().as_ref()],
        bump = shoe.bump
    )]
    pub shoe: Account<'info, Shoe>,
}

#[derive(Accounts)]
#[instruction(seat: u8, slot: u8, demand: Option<u8>)]
pub struct PlayCard<'info> {
    pub signer: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [HAND_SEED, table.key().as_ref(), &[seat]],
        bump = hand.bump
    )]
    pub hand: Account<'info, Hand>,
    #[account(mut)]
    pub other_hand: Account<'info, Hand>,
    #[account(
        mut,
        seeds = [SHOE_SEED, table.key().as_ref()],
        bump = shoe.bump
    )]
    pub shoe: Account<'info, Shoe>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct DrawCard<'info> {
    pub signer: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [HAND_SEED, table.key().as_ref(), &[seat]],
        bump = hand.bump
    )]
    pub hand: Account<'info, Hand>,
    #[account(
        mut,
        seeds = [SHOE_SEED, table.key().as_ref()],
        bump = shoe.bump
    )]
    pub shoe: Account<'info, Shoe>,
}

#[commit]
#[derive(Accounts)]
pub struct CommitTable<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
}

#[commit]
#[derive(Accounts)]
pub struct UndelegateTable<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(mut, seeds = [HAND_SEED, table.key().as_ref(), &[0]], bump = hand0.bump)]
    pub hand0: Account<'info, Hand>,
    #[account(mut, seeds = [HAND_SEED, table.key().as_ref(), &[1]], bump = hand1.bump)]
    pub hand1: Account<'info, Hand>,
    #[account(mut, seeds = [SHOE_SEED, table.key().as_ref()], bump = shoe.bump)]
    pub shoe: Account<'info, Shoe>,
}

#[derive(Accounts)]
pub struct SettleTable<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(mut, address = table.vault)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub winner_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct CancelTable<'info> {
    #[account(mut)]
    pub host: Signer<'info>,
    #[account(
        mut,
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(mut, address = table.vault)]
    pub vault: Account<'info, TokenAccount>,
    #[account(mut, token::mint = table.mint, token::authority = host)]
    pub host_token: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(seat: u8)]
pub struct InitPermission<'info> {
    #[account(
        seeds = [TABLE_SEED, table.host.as_ref()],
        bump = table.bump
    )]
    pub table: Account<'info, Table>,
    #[account(
        mut,
        seeds = [HAND_SEED, table.key().as_ref(), &[seat]],
        bump = hand.bump
    )]
    pub hand: Account<'info, Hand>,
    /// CHECK: created by the permission program at this PDA.
    #[account(
        mut,
        seeds = [PERMISSION_SEED, hand.key().as_ref()],
        bump,
        seeds::program = PERMISSION_PROGRAM_ID
    )]
    pub permission: UncheckedAccount<'info>,
    /// CHECK: the permission program's vault.
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub ephemeral_vault: UncheckedAccount<'info>,
    /// CHECK: pinned.
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: pinned.
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
}

#[account]
pub struct Table {
    pub host: Pubkey,
    pub guest: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub stake: u64,
    pub pot: u64,
    pub round: u64,
    pub state: u8,
    pub turn: u8,
    pub top: u8,
    pub demand: u8,
    pub winner: u8,
    pub counts: [u8; 2],
    pub bump: u8,
}

impl Table {
    pub const LEN: usize = 8 + 32 * 4 + 8 * 3 + 1 * 5 + 2 + 1;
}

#[account]
pub struct Hand {
    pub table: Pubkey,
    pub seat: u8,
    pub len: u8,
    pub cards: [u8; SLOTS],
    pub session: Pubkey,
    pub bump: u8,
}

impl Hand {
    pub const LEN: usize = 8 + 32 + 1 + 1 + SLOTS + 32 + 1;

    fn remove(&mut self, slot: usize) {
        let last = self.len as usize - 1;
        for index in slot..last {
            self.cards[index] = self.cards[index + 1];
        }
        self.cards[last] = 0;
        self.len -= 1;
    }

    fn add(&mut self, card: u8) {
        if (self.len as usize) < SLOTS {
            self.cards[self.len as usize] = card;
            self.len += 1;
        }
    }
}

#[account]
pub struct Shoe {
    pub table: Pubkey,
    pub cursor: u8,
    pub cards: [u8; SHOE_LEN],
    pub bump: u8,
}

impl Shoe {
    pub const LEN: usize = 8 + 32 + 1 + SHOE_LEN + 1;
}

fn player_of(table: &Table, seat: u8) -> Pubkey {
    if seat == 0 { table.host } else { table.guest }
}

fn open_hand(hand: &mut Hand, table: Pubkey, seat: u8, session: Pubkey) -> Result<()> {
    hand.table = table;
    hand.seat = seat;
    hand.len = 0;
    hand.cards = [0u8; SLOTS];
    hand.session = session;
    Ok(())
}

fn fund_hand<'info>(from: &Signer<'info>, to: &Account<'info, Hand>, lamports: u64) -> Result<()> {
    transfer(
        CpiContext::new(
            anchor_lang::system_program::ID,
            Transfer {
                from: from.to_account_info(),
                to: to.to_account_info(),
            },
        ),
        lamports,
    )
}

fn deal(hand: &mut Hand, shoe: &[u8; SHOE_LEN], start: usize) -> Result<()> {
    hand.len = 0;
    hand.cards = [0u8; SLOTS];
    for offset in 0..HAND_SIZE as usize {
        hand.add(shoe[start + offset]);
    }
    Ok(())
}

fn draw_into(hand: &mut Hand, shoe: &mut Shoe, count: u8) {
    for _ in 0..count {
        if shoe.cursor as usize >= SHOE_LEN {
            return;
        }
        let card = shoe.cards[shoe.cursor as usize];
        shoe.cursor += 1;
        hand.add(card);
    }
}

fn clear_table_state(hand: &mut Hand, other: &mut Hand, table: &mut Table) {
    hand.cards = [0u8; SLOTS];
    other.cards = [0u8; SLOTS];
    table.demand = NO_DEMAND;
    table.counts = [0, 0];
}

#[event]
pub struct TableOpened {
    pub table: Pubkey,
    pub host: Pubkey,
    pub stake: u64,
}

#[event]
pub struct SeatTaken {
    pub table: Pubkey,
    pub guest: Pubkey,
}

#[event]
pub struct HandDealt {
    pub table: Pubkey,
    pub round: u64,
}

#[event]
pub struct CardPlayed {
    pub table: Pubkey,
    pub seat: u8,
    pub card: u8,
    pub keep_turn: bool,
}

#[event]
pub struct CardDrawn {
    pub table: Pubkey,
    pub seat: u8,
}

#[event]
pub struct HandWon {
    pub table: Pubkey,
    pub seat: u8,
    pub round: u64,
}

#[event]
pub struct TableSettled {
    pub table: Pubkey,
    pub winner: Pubkey,
    pub amount: u64,
}

#[error_code]
pub enum WhotError {
    #[msg("A table needs a stake.")]
    StakeRequired,
    #[msg("That table is not open.")]
    TableNotOpen,
    #[msg("Someone already took the second seat.")]
    SeatTaken,
    #[msg("The host cannot take both seats.")]
    HostCannotSitTwice,
    #[msg("That table is already live.")]
    TableAlreadyLive,
    #[msg("Waiting for a guest before dealing.")]
    WaitingForGuest,
    #[msg("The table is not ready to deal.")]
    NotReadyToDeal,
    #[msg("No deal is in flight.")]
    NotDealing,
    #[msg("This hand is not live.")]
    HandNotLive,
    #[msg("It is not that seat's turn.")]
    NotYourTurn,
    #[msg("That wallet does not hold this seat.")]
    NotYourSeat,
    #[msg("Wrong hand account for this table.")]
    WrongHand,
    #[msg("That seat does not exist.")]
    BadSeat,
    #[msg("That card is not in the hand.")]
    NoSuchCard,
    #[msg("That card does not follow the table.")]
    CardDoesNotMatch,
    #[msg("Playing a Whot needs a shape to demand.")]
    WhotNeedsAShape,
    #[msg("That shape is not on the deck.")]
    BadShape,
    #[msg("The hand is already finished.")]
    HandNotFinished,
    #[msg("There is no winner to pay.")]
    NoWinner,
    #[msg("That token account does not belong to the winner.")]
    WrongWinnerAccount,
    #[msg("That token account is for another mint.")]
    WrongMint,
    #[msg("Number overflow.")]
    Overflow,
}
