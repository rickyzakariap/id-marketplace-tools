use std::process::ExitCode;

use kalkulator_nilai_pelanggan_ulang::{analyze, cli, output};

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match run(&args) {
        Ok(()) => ExitCode::SUCCESS,
        Err(message) => {
            eprintln!("Error: {message}");
            ExitCode::from(2)
        }
    }
}

fn run(args: &[String]) -> Result<(), String> {
    let parsed = cli::parse_args(args)?;
    if parsed.help {
        print!("{}", cli::help_text());
        return Ok(());
    }

    let report = analyze(&parsed.config)?;
    match parsed.format {
        cli::OutputFormat::Text => print!("{}", output::text(&report)),
        cli::OutputFormat::Json => print!("{}", output::json(&report)),
        cli::OutputFormat::Csv => print!("{}", output::csv(&report)),
    }

    Ok(())
}
