//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::customer::Config;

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
            "--pembeli-baru" => config.new_customers = parse_u32(name, &value)?,
            "--tingkat-ulang-persen" => config.repeat_rate_pct = parse_f64(name, &value)?,
            "--pesanan-ulang" => config.repeat_orders = parse_f64(name, &value)?,
            "--harga-jual" => config.price = parse_i64(name, &value)?,
            "--hpp" => config.cogs = parse_i64(name, &value)?,
            "--biaya-platform-persen" => config.platform_pct = parse_f64(name, &value)?,
            "--subsidi-ongkir" => config.shipping_subsidy = parse_i64(name, &value)?,
            "--kemasan" => config.packaging = parse_i64(name, &value)?,
            "--belanja-iklan" => config.ads_spend = parse_i64(name, &value)?,
            "--target-rasio" => config.target_ratio = parse_f64(name, &value)?,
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
    out.push_str("Kalkulator Nilai Pelanggan Ulang\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-nilai-pelanggan-ulang [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --pembeli-baru <angka>        Pembeli baru per bulan (default 200)\n");
    out.push_str("  --tingkat-ulang-persen <n>    Pembeli yang membeli lagi (default 30)\n");
    out.push_str(
        "  --pesanan-ulang <n>           Pesanan tambahan per pembeli ulang (default 2)\n",
    );
    out.push_str("  --harga-jual <angka>          Harga jual rata-rata (default 120000)\n");
    out.push_str("  --hpp <angka>                 HPP rata-rata per pesanan (default 70000)\n");
    out.push_str("  --biaya-platform-persen <n>   Biaya platform dalam persen (default 8)\n");
    out.push_str("  --subsidi-ongkir <angka>      Ongkir ditanggung seller (default 5000)\n");
    out.push_str("  --kemasan <angka>             Biaya kemasan per pesanan (default 1500)\n");
    out.push_str("  --belanja-iklan <angka>       Belanja iklan per bulan (default 4500000)\n");
    out.push_str("  --target-rasio <n>            Target rasio CLV/CAC (default 3)\n");
    out.push_str("  --json                        Output JSON\n");
    out.push_str("  --csv                         Output CSV\n");
    out.push_str("  -h, --help                    Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-nilai-pelanggan-ulang\n");
    out.push_str("  kalkulator-nilai-pelanggan-ulang --tingkat-ulang-persen 45\n");
    out.push_str("  kalkulator-nilai-pelanggan-ulang --belanja-iklan 3000000 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{help_text, parse_args, OutputFormat};
    use crate::customer::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config.new_customers, 200);
        assert_eq!(parsed.config.repeat_rate_pct, 30.0);
        assert_eq!(parsed.config.repeat_orders, 2.0);
        assert_eq!(parsed.config.ads_spend, 4_500_000);
        assert_eq!(parsed.config.target_ratio, 3.0);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--pembeli-baru",
            "250",
            "--tingkat-ulang-persen=40",
            "--pesanan-ulang",
            "1.5",
            "--harga-jual=150000",
            "--belanja-iklan",
            "5000000",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.new_customers, 250);
        assert_eq!(parsed.config.repeat_rate_pct, 40.0);
        assert_eq!(parsed.config.repeat_orders, 1.5);
        assert_eq!(parsed.config.price, 150_000);
        assert_eq!(parsed.config.ads_spend, 5_000_000);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--pembeli-baru",
            "180",
            "--tingkat-ulang-persen",
            "35",
            "--pesanan-ulang",
            "2.5",
            "--harga-jual",
            "135000",
            "--hpp",
            "78000",
            "--biaya-platform-persen",
            "7.5",
            "--subsidi-ongkir",
            "6000",
            "--kemasan",
            "1800",
            "--belanja-iklan",
            "3600000",
            "--target-rasio",
            "2.5",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                new_customers: 180,
                repeat_rate_pct: 35.0,
                repeat_orders: 2.5,
                price: 135_000,
                cogs: 78_000,
                platform_pct: 7.5,
                shipping_subsidy: 6_000,
                packaging: 1_800,
                ads_spend: 3_600_000,
                target_ratio: 2.5,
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
        let error = parse_args(&args(&["--harga-jual"])).expect_err("missing value must fail");
        assert!(error.contains("butuh nilai"));
    }

    #[test]
    fn rejects_invalid_numbers() {
        assert!(parse_args(&args(&["--harga-jual", "seratus"])).is_err());
        assert!(parse_args(&args(&["--tingkat-ulang-persen", "tiga puluh"])).is_err());
        assert!(parse_args(&args(&["--pembeli-baru", "3.5"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(help_text().contains("Kalkulator Nilai Pelanggan Ulang"));
        assert!(help_text().contains("--target-rasio"));
    }
}
