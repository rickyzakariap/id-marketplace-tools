//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::breakeven::Config;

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
            "--sewa" => config.rent = parse_i64(name, &value)?,
            "--gaji-tim" => config.team = parse_i64(name, &value)?,
            "--internet-listrik" => config.utilities = parse_i64(name, &value)?,
            "--langganan-tools" => config.tools = parse_i64(name, &value)?,
            "--biaya-tetap-lain" => config.other_fixed = parse_i64(name, &value)?,
            "--harga-jual" => config.price = parse_i64(name, &value)?,
            "--hpp" => config.cogs = parse_i64(name, &value)?,
            "--biaya-platform-persen" => config.platform_pct = parse_f64(name, &value)?,
            "--biaya-iklan-persen" => config.ads_pct = parse_f64(name, &value)?,
            "--ongkir-seller" => config.seller_shipping = parse_i64(name, &value)?,
            "--kemasan" => config.packaging = parse_i64(name, &value)?,
            "--target-laba" => config.target_profit = parse_i64(name, &value)?,
            "--hari-operasional" => config.operating_days = parse_u32(name, &value)?,
            "--pesanan-bulanan" => config.monthly_orders = parse_u32(name, &value)?,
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
    out.push_str("Kalkulator Titik Impas Toko\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-titik-impas-toko [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --sewa <angka>                Sewa tempat per bulan (default 1500000)\n");
    out.push_str("  --gaji-tim <angka>            Gaji tim per bulan (default 3000000)\n");
    out.push_str("  --internet-listrik <angka>    Internet, listrik, dan air (default 500000)\n");
    out.push_str("  --langganan-tools <angka>     Langganan tools per bulan (default 300000)\n");
    out.push_str("  --biaya-tetap-lain <angka>    Biaya tetap lain (default 200000)\n");
    out.push_str("  --harga-jual <angka>          Harga jual rata-rata (default 120000)\n");
    out.push_str("  --hpp <angka>                 HPP rata-rata per pesanan (default 65000)\n");
    out.push_str("  --biaya-platform-persen <n>   Biaya platform dalam persen (default 8)\n");
    out.push_str("  --biaya-iklan-persen <n>      Biaya iklan dalam persen (default 5)\n");
    out.push_str("  --ongkir-seller <angka>       Ongkir ditanggung seller (default 8000)\n");
    out.push_str("  --kemasan <angka>             Biaya kemasan per pesanan (default 1500)\n");
    out.push_str("  --target-laba <angka>         Target laba per bulan (default 10000000)\n");
    out.push_str("  --hari-operasional <angka>    Hari operasional per bulan (default 26)\n");
    out.push_str("  --pesanan-bulanan <angka>     Pesanan aktual per bulan (default 150)\n");
    out.push_str("  --json                        Output JSON\n");
    out.push_str("  --csv                         Output CSV\n");
    out.push_str("  -h, --help                    Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-titik-impas-toko\n");
    out.push_str("  kalkulator-titik-impas-toko --pesanan-bulanan 250\n");
    out.push_str("  kalkulator-titik-impas-toko --harga-jual 150000 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{parse_args, OutputFormat};
    use crate::breakeven::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config.price, 120_000);
        assert_eq!(parsed.config.monthly_orders, 150);
        assert_eq!(parsed.config.operating_days, 26);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--sewa",
            "2000000",
            "--gaji-tim=4500000",
            "--harga-jual",
            "150000",
            "--biaya-iklan-persen=7.5",
            "--pesanan-bulanan",
            "220",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.rent, 2_000_000);
        assert_eq!(parsed.config.team, 4_500_000);
        assert_eq!(parsed.config.price, 150_000);
        assert_eq!(parsed.config.ads_pct, 7.5);
        assert_eq!(parsed.config.monthly_orders, 220);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--sewa",
            "1750000",
            "--gaji-tim",
            "3200000",
            "--internet-listrik",
            "650000",
            "--langganan-tools",
            "350000",
            "--biaya-tetap-lain",
            "250000",
            "--harga-jual",
            "135000",
            "--hpp",
            "70000",
            "--biaya-platform-persen",
            "7.5",
            "--biaya-iklan-persen",
            "4",
            "--ongkir-seller",
            "9000",
            "--kemasan",
            "2000",
            "--target-laba",
            "12000000",
            "--hari-operasional",
            "24",
            "--pesanan-bulanan",
            "180",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                rent: 1_750_000,
                team: 3_200_000,
                utilities: 650_000,
                tools: 350_000,
                other_fixed: 250_000,
                price: 135_000,
                cogs: 70_000,
                platform_pct: 7.5,
                ads_pct: 4.0,
                seller_shipping: 9_000,
                packaging: 2_000,
                target_profit: 12_000_000,
                operating_days: 24,
                monthly_orders: 180,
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
        assert!(parse_args(&args(&["--biaya-iklan-persen", "lima"])).is_err());
        assert!(parse_args(&args(&["--pesanan-bulanan", "3.5"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(super::help_text().contains("Kalkulator Titik Impas Toko"));
        assert!(super::help_text().contains("--target-laba"));
    }
}
