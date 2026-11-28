use anchor_lang::prelude::*;

use crate::state::AgentStatus;

#[event]
pub struct AgentRegistered {
    pub agent: Pubkey,
    pub owner: Pubkey,
    pub agent_id: u64,
    pub name: String,
}

#[event]
pub struct LimitsUpdated {
    pub agent: Pubkey,
    pub max_trade_bps: u16,
    pub max_daily_loss_bps: u16,
    pub max_open_positions: u8,
    pub allowed_tokens: Vec<Pubkey>,
}

#[event]
pub struct StrategyUpdated {
    pub agent: Pubkey,
    pub strategy_hash: [u8; 32],
    pub version: u32,
}

#[event]
pub struct EvaluationSubmitted {
    pub agent: Pubkey,
    pub trades: u32,
    pub return_bps: i32,
    pub max_drawdown_bps: u16,
    pub profit_factor_x100: u16,
}

#[event]
pub struct StatusChanged {
    pub agent: Pubkey,
    pub from: AgentStatus,
    pub to: AgentStatus,
}

#[event]
pub struct EmergencyStopped {
    pub agent: Pubkey,
    pub previous: AgentStatus,
}
