use anchor_lang::prelude::*;

use super::validation::validate_limits;
use crate::errors::SoloTradeError;
use crate::events::{LimitsUpdated, StatusChanged};
use crate::state::{Agent, AgentStatus};

#[derive(Accounts)]
pub struct UpdateLimits<'info> {
    #[account(mut, has_one = owner @ SoloTradeError::Unauthorized)]
    pub agent: Account<'info, Agent>,
    pub owner: Signer<'info>,
}

/// Changing limits invalidates a previous evaluation, so `Eligible` drops back to `Training`.
pub fn handle_update_limits(
    ctx: Context<UpdateLimits>,
    max_trade_bps: u16,
    max_daily_loss_bps: u16,
    max_open_positions: u8,
    allowed_tokens: Vec<Pubkey>,
) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    require!(
        agent.status != AgentStatus::Stopped,
        SoloTradeError::AgentStopped
    );
    validate_limits(
        max_trade_bps,
        max_daily_loss_bps,
        max_open_positions,
        &allowed_tokens,
    )?;

    agent.max_trade_bps = max_trade_bps;
    agent.max_daily_loss_bps = max_daily_loss_bps;
    agent.max_open_positions = max_open_positions;
    agent.allowed_tokens = allowed_tokens.clone();
    agent.updated_at = Clock::get()?.unix_timestamp;

    if agent.status == AgentStatus::Eligible {
        agent.status = AgentStatus::Training;
        emit!(StatusChanged {
            agent: agent.key(),
            from: AgentStatus::Eligible,
            to: AgentStatus::Training,
        });
    }

    emit!(LimitsUpdated {
        agent: agent.key(),
        max_trade_bps,
        max_daily_loss_bps,
        max_open_positions,
        allowed_tokens,
    });
    Ok(())
}
