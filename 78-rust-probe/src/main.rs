use std::env;
use std::process::ExitCode;

fn fee(price: f64, rate: f64) -> f64 {
    (price * rate * 100.0).round() / 100.0
}

fn main() -> ExitCode {
    let args: Vec<String> = env::args().skip(1).collect();
    if args.len() != 2 {
        eprintln!("usage: rustprobe <price> <rate>");
        return ExitCode::FAILURE;
    }
    let price: f64 = match args[0].parse() {
        Ok(value) => value,
        Err(_) => {
            eprintln!("price must be a number");
            return ExitCode::FAILURE;
        }
    };
    let rate: f64 = match args[1].parse() {
        Ok(value) => value,
        Err(_) => {
            eprintln!("rate must be a number");
            return ExitCode::FAILURE;
        }
    };
    println!("{:.2}", fee(price, rate));
    ExitCode::SUCCESS
}

#[cfg(test)]
mod tests {
    use super::fee;

    #[test]
    fn hits_five_percent() {
        assert_eq!(fee(100000.0, 0.05), 5000.0);
    }

    #[test]
    fn rounds_to_two_decimals() {
        assert_eq!(fee(33333.0, 0.025), 833.33);
    }
}
