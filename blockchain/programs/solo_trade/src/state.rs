use anchor_lang::prelude::*;

use crate::constants::{MAX_ALLOWED_TOKENS, MAX_NAME_LEN};

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum AgentStatus {
    Training,
    Eligible,
    Paused,
    Stopped,
}

#[account]
#[derive(InitSpace)]
pub struct Agent {
    pub owner: Pubkey,
    pub agent_id: u64,
    #[max_len(MAX_NAME_LEN)]
    pub name: String,
    pub status: AgentStatus,
    pub max_trade_bps: u16,
    pub max_daily_loss_bps: u16,
    pub max_open_positions: u8,
    #[max_len(MAX_ALLOWED_TOKENS)]
    pub allowed_tokens: Vec<Pubkey>,
    pub strategy_hash: [u8; 32],
    pub strategy_version: u32,
    pub eval_trades: u32,
    pub eval_return_bps: i32,
    pub eval_max_drawdown_bps: u16,
    pub eval_profit_factor_x100: u16,
    pub created_at: i64,
    pub updated_at: i64,
    pub bump: u8,
}

impl Agent {
    pub fn has_strategy(&self) -> bool {
        self.strategy_version > 0 && self.strategy_hash != [0u8; 32]
    }
}
