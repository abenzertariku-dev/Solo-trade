use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::SoloTradeError;
use crate::events::{EvaluationSubmitted, StatusChanged};
use crate::state::{Agent, AgentStatus};

#[derive(Accounts)]
pub struct SubmitEvaluation<'info> {
    #[account(mut, has_one = owner @ SoloTradeError::Unauthorized)]
    pub agent: Account<'info, Agent>,
    pub owner: Signer<'info>,
}

/// Stores a (self-reported) evaluation and marks the agent `Eligible`.
/// Fails with `EvaluationNotMet` if any threshold is missed, so only passing
/// evaluations are ever recorded on-chain.
pub fn handle_submit_evaluation(
    ctx: Context<SubmitEvaluation>,
    trades: u32,
    return_bps: i32,
    max_drawdown_bps: u16,
    profit_factor_x100: u16,
) -> Result<()> {
    let agent = &mut ctx.accounts.agent;
    require!(
        agent.status != AgentStatus::Stopped,
        SoloTradeError::AgentStopped
    );
    require!(
        matches!(agent.status, AgentStatus::Training | AgentStatus::Eligible),
        SoloTradeError::InvalidStatusTransition
    );
    require!(agent.has_strategy(), SoloTradeError::NoStrategy);
    require!(
        trades >= MIN_EVAL_TRADES
            && max_drawdown_bps <= MAX_EVAL_DRAWDOWN_BPS
            && profit_factor_x100 >= MIN_EVAL_PROFIT_FACTOR_X100,
        SoloTradeError::EvaluationNotMet
    );

    agent.eval_trades = trades;
    agent.eval_return_bps = return_bps;
    agent.eval_max_drawdown_bps = max_drawdown_bps;
    agent.eval_profit_factor_x100 = profit_factor_x100;
    agent.updated_at = Clock::get()?.unix_timestamp;

    let previous = agent.status;
    agent.status = AgentStatus::Eligible;
    if previous != AgentStatus::Eligible {
        emit!(StatusChanged {
            agent: agent.key(),
            from: previous,
            to: AgentStatus::Eligible,
        });
    }

    emit!(EvaluationSubmitted {
        agent: agent.key(),
        trades,
        return_bps,
        max_drawdown_bps,
        profit_factor_x100,
    });
    Ok(())
}
