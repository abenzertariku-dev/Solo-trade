use anchor_lang::prelude::*;

#[error_code]
pub enum SoloTradeError {
    #[msg("Only the agent owner can perform this action")]
    Unauthorized,
    #[msg("A limit is outside its allowed range")]
    InvalidLimit,
    #[msg("Agent name must be 1 to 32 bytes")]
    NameTooLong,
    #[msg("An agent can list 1 to 5 allowed tokens")]
    TooManyTokens,
    #[msg("Strategy version must be greater than the current version")]
    StaleStrategyVersion,
    #[msg("This status transition is not allowed")]
    InvalidStatusTransition,
    #[msg("Agent is stopped")]
    AgentStopped,
    #[msg("Evaluation does not meet the eligibility thresholds")]
    EvaluationNotMet,
    #[msg("Agent has no approved strategy")]
    NoStrategy,
}
