//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::rating::Config;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OutputFormat {
    Text,
    Json,
    Csv,
}

#[derive(Debug, Clone)]
pub struct Cli {
    pub config: Config,
    pub format: OutputFormat,
    pub help: bool,
}

fn parse_u64(flag: &str, value: &str) -> Result<u64, String> {
    value
        .parse::<u64>()
        .map_err(|_| format!("{flag} harus bilangan bulat 0 atau lebih, bukan \"{value}\"."))
}

fn parse_i64(flag: &str, value: &str) -> Result<i64, String> {
    value
        .parse::<i64>()
        .map_err(|_| format!("{flag} harus bilangan bulat, bukan \"{value}\"."))
}

fn parse_f64(flag: &str, value: &str) -> Result<f64, String> {
    value
        .parse::<f64>()
        .map_err(|_| format!("{flag} harus angka, bukan \"{value}\"."))
}

pub fn parse_args(args: &[String]) -> Result<Cli, String> {
    let mut config = Config::new();
    let mut format = OutputFormat::Text;
    let mut wants_json = false;
    let mut wants_csv = false;
    let mut index = 0;

    while index < args.len() {
        let argument = &args[index];

        if argument == "--help" || argument == "-h" {
            return Ok(Cli {
                config,
                format,
                help: true,
            });
        }
        if argument == "--json" {
            wants_json = true;
            index += 1;
            continue;
        }
        if argument == "--csv" {
            wants_csv = true;
            index += 1;
            continue;
        }

        let (name, inline_value) = match argument.split_once('=') {
            Some((name, value)) => (name, Some(value.to_string())),
            None => (argument.as_str(), None),
        };
        let value = match inline_value {
            Some(value) => value,
            None => {
                index += 1;
                match args.get(index) {
                    Some(value) => value.clone(),
                    None => return Err(format!("{name} butuh nilai.")),
                }
            }
        };

        match name {
            "--rating-sekarang" => config.current_rating = parse_f64(name, &value)?,
            "--jumlah-ulasan" => config.review_count = parse_u64(name, &value)?,
            "--target-rating" => config.target_rating = parse_f64(name, &value)?,
            "--rating-baru" => config.new_review_rating = parse_f64(name, &value)?,
            "--pesanan-bulan" => config.orders_per_month = parse_u64(name, &value)?,
            "--respons-persen" => config.response_rate_pct = parse_f64(name, &value)?,
            "--biaya-kontak" => config.cost_per_contact = parse_i64(name, &value)?,
            _ => {
                return Err(format!(
                    "Flag tidak dikenal: {name}. Pakai --help untuk daftar opsi."
                ));
            }
        }

        index += 1;
    }

    if wants_json && wants_csv {
        return Err("Pilih salah satu: --json atau --csv, jangan keduanya.".to_string());
    }
    if wants_json {
        format = OutputFormat::Json;
    } else if wants_csv {
        format = OutputFormat::Csv;
    }

    Ok(Cli {
        config,
        format,
        help: false,
    })
}

pub fn help_text() -> String {
    let mut out = String::new();
    out.push_str("Kalkulator Target Rating Toko\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-target-rating [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --rating-sekarang <angka>   Rating rata-rata sekarang (default 4.6)\n");
    out.push_str("  --jumlah-ulasan <angka>     Jumlah ulasan sekarang (default 120)\n");
    out.push_str("  --target-rating <angka>     Target rating tampil 2 desimal (default 4.8)\n");
    out.push_str("  --rating-baru <angka>       Rata-rata rating ulasan baru (default 5.0)\n");
    out.push_str("  --pesanan-bulan <angka>     Pesanan selesai per bulan (default 200)\n");
    out.push_str("  --respons-persen <angka>    Pembeli yang memberi ulasan (default 10)\n");
    out.push_str(
        "  --biaya-kontak <angka>      Biaya per pembeli yang diminta ulasan (default 1500)\n",
    );
    out.push_str("  --json                      Output JSON\n");
    out.push_str("  --csv                       Output CSV\n");
    out.push_str("  -h, --help                  Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-target-rating\n");
    out.push_str(
        "  kalkulator-target-rating --rating-sekarang 4.5 --jumlah-ulasan 80 --target-rating 4.8\n",
    );
    out.push_str("  kalkulator-target-rating --respons-persen 20 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{help_text, parse_args, OutputFormat};
    use crate::rating::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config, Config::new());
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--rating-sekarang",
            "4.5",
            "--jumlah-ulasan=80",
            "--target-rating",
            "4.9",
            "--rating-baru=4.95",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.current_rating, 4.5);
        assert_eq!(parsed.config.review_count, 80);
        assert_eq!(parsed.config.target_rating, 4.9);
        assert_eq!(parsed.config.new_review_rating, 4.95);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--rating-sekarang",
            "4.7",
            "--jumlah-ulasan",
            "250",
            "--target-rating",
            "4.9",
            "--rating-baru",
            "4.95",
            "--pesanan-bulan",
            "350",
            "--respons-persen",
            "15",
            "--biaya-kontak",
            "2000",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                current_rating: 4.7,
                review_count: 250,
                target_rating: 4.9,
                new_review_rating: 4.95,
                orders_per_month: 350,
                response_rate_pct: 15.0,
                cost_per_contact: 2_000,
            }
        );
    }

    #[test]
    fn parses_json_and_csv_flags() {
        assert_eq!(
            parse_args(&args(&["--json"]))
                .expect("json should parse")
                .format,
            OutputFormat::Json
        );
        assert_eq!(
            parse_args(&args(&["--csv"]))
                .expect("csv should parse")
                .format,
            OutputFormat::Csv
        );
    }

    #[test]
    fn rejects_json_and_csv_together() {
        let error = parse_args(&args(&["--json", "--csv"])).expect_err("conflict must fail");
        assert!(error.contains("jangan keduanya"));
    }

    #[test]
    fn rejects_unknown_flag_and_missing_value() {
        let error = parse_args(&args(&["--diskon", "10"])).expect_err("unknown flag must fail");
        assert!(error.contains("Flag tidak dikenal: --diskon"));
        let error = parse_args(&args(&["--target-rating"])).expect_err("missing value must fail");
        assert!(error.contains("butuh nilai"));
    }

    #[test]
    fn rejects_invalid_numbers() {
        assert!(parse_args(&args(&["--rating-sekarang", "bagus"])).is_err());
        assert!(parse_args(&args(&["--jumlah-ulasan", "2.5"])).is_err());
        assert!(parse_args(&args(&["--jumlah-ulasan", "-3"])).is_err());
        assert!(parse_args(&args(&["--biaya-kontak", "seribu"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(help_text().contains("Kalkulator Target Rating Toko"));
        assert!(help_text().contains("--target-rating"));
    }
}
