//! Solo Trade on-chain program.
//!
//! On-chain: agent ownership, risk limits, strategy fingerprint (SHA-256),
//! self-reported evaluation record, status and emergency stop.
//! Off-chain: AI, market data, simulation.

use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

pub use constants::*;
pub use instructions::*;
pub use state::*;

// Placeholder: replaced by `anchor keys sync` after the first build.
declare_id!("2L1JLjoUwKUmjKc9M6LVRNDS2SA92kAB67Z3KfZtBvJt");

#[program]
pub mod solo_trade {
    use super::*;

    pub fn register_agent(
        ctx: Context<RegisterAgent>,
        agent_id: u64,
        name: String,
        max_trade_bps: u16,
        max_daily_loss_bps: u16,
        max_open_positions: u8,
        allowed_tokens: Vec<Pubkey>,
    ) -> Result<()> {
        register_agent::handle_register_agent(
            ctx,
            agent_id,
            name,
            max_trade_bps,
            max_daily_loss_bps,
            max_open_positions,
            allowed_tokens,
        )
    }

    pub fn update_limits(
        ctx: Context<UpdateLimits>,
        max_trade_bps: u16,
        max_daily_loss_bps: u16,
        max_open_positions: u8,
        allowed_tokens: Vec<Pubkey>,
    ) -> Result<()> {
        update_limits::handle_update_limits(
            ctx,
            max_trade_bps,
            max_daily_loss_bps,
            max_open_positions,
            allowed_tokens,
        )
    }

    pub fn update_strategy(
        ctx: Context<UpdateStrategy>,
        strategy_hash: [u8; 32],
        version: u32,
    ) -> Result<()> {
        update_strategy::handle_update_strategy(ctx, strategy_hash, version)
    }

    pub fn submit_evaluation(
        ctx: Context<SubmitEvaluation>,
        trades: u32,
        return_bps: i32,
        max_drawdown_bps: u16,
        profit_factor_x100: u16,
    ) -> Result<()> {
        submit_evaluation::handle_submit_evaluation(
            ctx,
            trades,
            return_bps,
            max_drawdown_bps,
            profit_factor_x100,
        )
    }

    pub fn set_status(ctx: Context<SetStatus>, new_status: AgentStatus) -> Result<()> {
        set_status::handle_set_status(ctx, new_status)
    }

    pub fn emergency_stop(ctx: Context<EmergencyStop>) -> Result<()> {
        emergency_stop::handle_emergency_stop(ctx)
    }
}
