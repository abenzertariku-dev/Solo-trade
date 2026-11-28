use anchor_lang::prelude::*;

use super::validation::{validate_limits, validate_name};
use crate::constants::AGENT_SEED;
use crate::events::AgentRegistered;
use crate::state::{Agent, AgentStatus};

#[derive(Accounts)]
#[instruction(agent_id: u64)]
pub struct RegisterAgent<'info> {
    #[account(
        init,
        payer = owner,
        space = 8 + Agent::INIT_SPACE,
        seeds = [AGENT_SEED, owner.key().as_ref(), &agent_id.to_le_bytes()],
        bump
    )]
    pub agent: Account<'info, Agent>,
    #[account(mut)]
    pub owner: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handle_register_agent(
    ctx: Context<RegisterAgent>,
    agent_id: u64,
    name: String,
    max_trade_bps: u16,
    max_daily_loss_bps: u16,
    max_open_positions: u8,
    allowed_tokens: Vec<Pubkey>,
) -> Result<()> {
    validate_name(&name)?;
    validate_limits(
        max_trade_bps,
        max_daily_loss_bps,
        max_open_positions,
        &allowed_tokens,
    )?;

    let now = Clock::get()?.unix_timestamp;
    let agent = &mut ctx.accounts.agent;
    agent.owner = ctx.accounts.owner.key();
    agent.agent_id = agent_id;
    agent.name = name.clone();
    agent.status = AgentStatus::Training;
    agent.max_trade_bps = max_trade_bps;
    agent.max_daily_loss_bps = max_daily_loss_bps;
    agent.max_open_positions = max_open_positions;
    agent.allowed_tokens = allowed_tokens;
    agent.strategy_hash = [0u8; 32];
    agent.strategy_version = 0;
    agent.eval_trades = 0;
    agent.eval_return_bps = 0;
    agent.eval_max_drawdown_bps = 0;
    agent.eval_profit_factor_x100 = 0;
    agent.created_at = now;
    agent.updated_at = now;
    agent.bump = ctx.bumps.agent;

    emit!(AgentRegistered {
        agent: agent.key(),
        owner: agent.owner,
        agent_id,
        name,
    });
    Ok(())
}
