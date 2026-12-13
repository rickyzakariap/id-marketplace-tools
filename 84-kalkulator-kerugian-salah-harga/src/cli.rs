//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::price_error::Config;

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

fn parse_i64(flag: &str, value: &str) -> Result<i64, String> {
    value
        .parse::<i64>()
        .map_err(|_| format!("{flag} harus bilangan bulat, bukan \"{value}\"."))
}

fn parse_u32(flag: &str, value: &str) -> Result<u32, String> {
    value
        .parse::<u32>()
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
            "--harga-normal" => config.normal_price = parse_i64(name, &value)?,
            "--harga-salah" => config.wrong_price = parse_i64(name, &value)?,
            "--hpp" => config.cogs = parse_i64(name, &value)?,
            "--biaya-platform-persen" => config.platform_pct = parse_f64(name, &value)?,
            "--subsidi-ongkir" => config.shipping_subsidy = parse_i64(name, &value)?,
            "--kemasan" => config.packaging = parse_i64(name, &value)?,
            "--biaya-proses" => config.processing = parse_i64(name, &value)?,
            "--pesanan-masuk" => config.orders = parse_u32(name, &value)?,
            "--biaya-batal" => config.cancel_fee = parse_i64(name, &value)?,
            "--kompensasi" => config.compensation = parse_i64(name, &value)?,
            "--batas-kerugian" => config.loss_budget = parse_i64(name, &value)?,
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
    out.push_str("Kalkulator Kerugian Salah Harga\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-kerugian-salah-harga [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --harga-normal <angka>        Harga jual seharusnya (default 149000)\n");
    out.push_str("  --harga-salah <angka>         Harga yang terpasang (default 14900)\n");
    out.push_str("  --hpp <angka>                 HPP per pesanan (default 82000)\n");
    out.push_str("  --biaya-platform-persen <n>   Biaya platform dalam persen (default 8)\n");
    out.push_str("  --subsidi-ongkir <angka>      Ongkir ditanggung seller (default 6000)\n");
    out.push_str("  --kemasan <angka>             Biaya kemasan per pesanan (default 1800)\n");
    out.push_str("  --biaya-proses <angka>        Biaya proses per pesanan (default 2000)\n");
    out.push_str("  --pesanan-masuk <angka>       Pesanan pada harga salah (default 180)\n");
    out.push_str("  --biaya-batal <angka>         Biaya admin batal per pesanan (default 3500)\n");
    out.push_str("  --kompensasi <angka>          Kompensasi per pesanan batal (default 5000)\n");
    out.push_str(
        "  --batas-kerugian <angka>      Batas kerugian untuk honorer (default 1000000)\n",
    );
    out.push_str("  --json                        Output JSON\n");
    out.push_str("  --csv                         Output CSV\n");
    out.push_str("  -h, --help                    Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-kerugian-salah-harga\n");
    out.push_str("  kalkulator-kerugian-salah-harga --harga-salah 99900 --pesanan-masuk 80\n");
    out.push_str("  kalkulator-kerugian-salah-harga --batas-kerugian 500000 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{help_text, parse_args, OutputFormat};
    use crate::price_error::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config.normal_price, 149_000);
        assert_eq!(parsed.config.wrong_price, 14_900);
        assert_eq!(parsed.config.orders, 180);
        assert_eq!(parsed.config.loss_budget, 1_000_000);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--harga-normal",
            "200000",
            "--harga-salah=159000",
            "--biaya-platform-persen",
            "7.5",
            "--pesanan-masuk=50",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.normal_price, 200_000);
        assert_eq!(parsed.config.wrong_price, 159_000);
        assert_eq!(parsed.config.platform_pct, 7.5);
        assert_eq!(parsed.config.orders, 50);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--harga-normal",
            "175000",
            "--harga-salah",
            "125000",
            "--hpp",
            "90000",
            "--biaya-platform-persen",
            "9",
            "--subsidi-ongkir",
            "7000",
            "--kemasan",
            "2200",
            "--biaya-proses",
            "2500",
            "--pesanan-masuk",
            "64",
            "--biaya-batal",
            "4000",
            "--kompensasi",
            "6000",
            "--batas-kerugian",
            "750000",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                normal_price: 175_000,
                wrong_price: 125_000,
                cogs: 90_000,
                platform_pct: 9.0,
                shipping_subsidy: 7_000,
                packaging: 2_200,
                processing: 2_500,
                orders: 64,
                cancel_fee: 4_000,
                compensation: 6_000,
                loss_budget: 750_000,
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
    fn rejects_unknown_flag() {
        let error = parse_args(&args(&["--diskon", "10"])).expect_err("unknown flag must fail");
        assert!(error.contains("Flag tidak dikenal: --diskon"));
    }

    #[test]
    fn rejects_missing_value() {
        let error = parse_args(&args(&["--harga-salah"])).expect_err("missing value must fail");
        assert!(error.contains("butuh nilai"));
    }

    #[test]
    fn rejects_invalid_numbers() {
        assert!(parse_args(&args(&["--harga-salah", "murah"])).is_err());
        assert!(parse_args(&args(&["--biaya-platform-persen", "delapan"])).is_err());
        assert!(parse_args(&args(&["--pesanan-masuk", "3.5"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(help_text().contains("Kalkulator Kerugian Salah Harga"));
        assert!(help_text().contains("--batas-kerugian"));
    }
}
