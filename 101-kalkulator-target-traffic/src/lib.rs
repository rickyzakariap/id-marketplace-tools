//! Traffic and conversion target calculator: monthly revenue gap, visitors or
//! conversion needed, ad budget limit and plan scenarios for marketplace sellers.

pub mod cli;
pub mod format;
pub mod funnel;
pub mod output;

pub use funnel::analyze;
