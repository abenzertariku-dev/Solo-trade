use anchor_lang::prelude::*;

#[constant]
pub const AGENT_SEED: &[u8] = b"agent";

pub const MAX_NAME_LEN: usize = 32;
pub const MAX_ALLOWED_TOKENS: usize = 5;

/// 25% max size per trade.
pub const MAX_TRADE_BPS: u16 = 2500;
/// 20% max daily loss.
pub const MAX_DAILY_LOSS_BPS: u16 = 2000;
pub const MAX_OPEN_POSITIONS: u8 = 5;

/// Evaluation thresholds for `Eligible` status.
pub const MIN_EVAL_TRADES: u32 = 10;
/// Max drawdown 20%.
pub const MAX_EVAL_DRAWDOWN_BPS: u16 = 2000;
/// Profit factor 1.10.
pub const MIN_EVAL_PROFIT_FACTOR_X100: u16 = 110;
