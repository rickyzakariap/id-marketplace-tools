pub mod cli;
pub mod customer;
pub mod format;
pub mod output;

pub use cli::OutputFormat;
pub use customer::{analyze, Cohort, Config, LadderRow, PerCustomer, PerOrder, Report, Status};
