use anchor_lang::prelude::*;

use crate::errors::SoloTradeError;
use crate::events::EmergencyStopped;
use crate::state::{Agent, AgentStatus};

#[derive(Accounts)]
pub struct EmergencyStop<'info> {
    #[account(mut, has_one = owner @ SoloTradeError::Unauthorized)]
    pub agent: Account<'info, Agent>,
    pub owner: Signer<'info>,
}

/// Sets `Stopped` from any state (idempotent). Only `update_strategy` can move
/// a stopped agent back to `Training`.
pub fn handle_emergency_stop(ctx: Context<EmergencyStop>) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    let previous = agent.status;
    agent.status = AgentStatus::Stopped;
    agent.updated_at = Clock::get()?.unix_timestamp;
    emit!(EmergencyStopped {
        agent: agent.key(),
        previous,
    });
    Ok(())
}
