use anchor_lang::prelude::*;

use crate::errors::SoloTradeError;
use crate::events::{StatusChanged, StrategyUpdated};
use crate::state::{Agent, AgentStatus};

#[derive(Accounts)]
pub struct UpdateStrategy<'info> {
    #[account(mut, has_one = owner @ SoloTradeError::Unauthorized)]
    pub agent: Account<'info, Agent>,
    pub owner: Signer<'info>,
}

/// Records a new strategy fingerprint.
/// - `version` must be strictly greater than the stored version (replay protection).
/// - `Eligible` and `Stopped` agents return to `Training`: a new strategy must be
///   re-evaluated, and this is the only documented way out of `Stopped`.
/// - `Paused` stays `Paused`.
pub fn handle_update_strategy(
    ctx: Context<UpdateStrategy>,
    strategy_hash: [u8; 32],
    version: u32,
) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    require!(strategy_hash != [0u8; 32], SoloTradeError::NoStrategy);
    require!(
        version > agent.strategy_version,
        SoloTradeError::StaleStrategyVersion
    );

    agent.strategy_hash = strategy_hash;
    agent.strategy_version = version;
    agent.updated_at = Clock::get()?.unix_timestamp;

    let previous = agent.status;
    if matches!(previous, AgentStatus::Eligible | AgentStatus::Stopped) {
        agent.status = AgentStatus::Training;
        emit!(StatusChanged {
            agent: agent.key(),
            from: previous,
            to: AgentStatus::Training,
        });
    }

    emit!(StrategyUpdated {
        agent: agent.key(),
        strategy_hash,
        version,
    });
    Ok(())
}
