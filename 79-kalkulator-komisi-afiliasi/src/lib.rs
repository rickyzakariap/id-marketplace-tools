pub mod affiliate;
pub mod cli;
pub mod format;
pub mod output;

pub use affiliate::{
    analyze, CommissionRow, Config, Limits, PerOrder, Program, ProgramStatus, Report, Status,
};
pub use cli::OutputFormat;
