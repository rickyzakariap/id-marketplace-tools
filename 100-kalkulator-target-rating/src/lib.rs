//! Store rating target calculator: required reviews, follow-up cost, time and
//! one-star buffer for Indonesian marketplace sellers.

pub mod cli;
pub mod format;
pub mod output;
pub mod rating;

pub use rating::analyze;
