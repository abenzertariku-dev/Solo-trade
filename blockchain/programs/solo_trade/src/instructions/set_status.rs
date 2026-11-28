use anchor_lang::prelude::*;

use crate::errors::SoloTradeError;
use crate::events::StatusChanged;
use crate::state::{Agent, AgentStatus};

#[derive(Accounts)]
pub struct SetStatus<'info> {
    #[account(mut, has_one = owner @ SoloTradeError::Unauthorized)]
    pub agent: Account<'info, Agent>,
    pub owner: Signer<'info>,
}

/// Owner-controlled transitions:
/// - Training -> Paused
/// - Eligible -> Paused
/// - Paused   -> Training (resume; eligibility must be re-earned)
///
/// `Eligible` is only reachable via `submit_evaluation`, `Stopped` only via `emergency_stop`.
pub fn handle_set_status(ctx: Context<SetStatus>, new_status: AgentStatus) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    let from = agent.status;
    require!(from != AgentStatus::Stopped, SoloTradeError::AgentStopped);

    let allowed = matches!(
        (from, new_status),
        (AgentStatus::Training, AgentStatus::Paused)
            | (AgentStatus::Eligible, AgentStatus::Paused)
            | (AgentStatus::Paused, AgentStatus::Training)
    );
    require!(allowed, SoloTradeError::InvalidStatusTransition);

    agent.status = new_status;
    agent.updated_at = Clock::get()?.unix_timestamp;
    emit!(StatusChanged {
        agent: agent.key(),
        from,
        to: new_status,
    });
    Ok(())
}
