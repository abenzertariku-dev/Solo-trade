use anchor_lang::prelude::*;

use crate::constants::*;
use crate::errors::SoloTradeError;

pub fn validate_limits(
    max_trade_bps: u16,
    max_daily_loss_bps: u16,
    max_open_positions: u8,
    allowed_tokens: &[Pubkey],
) -> Result<()> {
    require!(
        (1..=MAX_TRADE_BPS).contains(&max_trade_bps),
        SoloTradeError::InvalidLimit
    );
    require!(
        (1..=MAX_DAILY_LOSS_BPS).contains(&max_daily_loss_bps),
        SoloTradeError::InvalidLimit
    );
    require!(
        (1..=MAX_OPEN_POSITIONS).contains(&max_open_positions),
        SoloTradeError::InvalidLimit
    );
    require!(
        !allowed_tokens.is_empty() && allowed_tokens.len() <= MAX_ALLOWED_TOKENS,
        SoloTradeError::TooManyTokens
    );
    Ok(())
}

pub fn validate_name(name: &str) -> Result<()> {
    require!(
        !name.is_empty() && name.len() <= MAX_NAME_LEN,
        SoloTradeError::NameTooLong
    );
    Ok(())
}
