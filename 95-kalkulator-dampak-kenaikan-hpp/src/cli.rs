//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::cost::Config;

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
            "--harga-jual" => config.price = parse_i64(name, &value)?,
            "--hpp" => config.cogs = parse_i64(name, &value)?,
            "--biaya-platform-persen" => {
                config.platform_pct = parse_f64(name, &value)?;
            }
            "--subsidi-ongkir" => {
                config.shipping_subsidy = parse_i64(name, &value)?;
            }
            "--kemasan" => config.packaging = parse_i64(name, &value)?,
            "--biaya-proses" => config.processing = parse_i64(name, &value)?,
            "--iklan-per-pesanan" => {
                config.ads_per_order = parse_i64(name, &value)?;
            }
            "--pesanan-bulan" => {
                config.orders_per_month = parse_u32(name, &value)?;
            }
            "--kenaikan-hpp-persen" => {
                config.cogs_increase_pct = parse_f64(name, &value)?;
            }
            "--kenaikan-biaya-lain" => {
                config.extra_cost_increase = parse_i64(name, &value)?;
            }
            "--serap-persen" => config.absorb_pct = parse_f64(name, &value)?,
            "--target-margin-persen" => {
                config.target_margin_pct = parse_f64(name, &value)?;
            }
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
    out.push_str("Kalkulator Dampak Kenaikan HPP\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-dampak-kenaikan-hpp [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --harga-jual <angka>             Harga jual per pesanan (default 149000)\n");
    out.push_str("  --hpp <angka>                    HPP per pesanan (default 82000)\n");
    out.push_str("  --biaya-platform-persen <angka>  Biaya platform persen (default 8)\n");
    out.push_str("  --subsidi-ongkir <angka>         Subsidi ongkir per pesanan (default 6000)\n");
    out.push_str("  --kemasan <angka>                Biaya kemasan per pesanan (default 1800)\n");
    out.push_str("  --biaya-proses <angka>           Biaya proses per pesanan (default 2000)\n");
    out.push_str("  --iklan-per-pesanan <angka>      Biaya iklan per pesanan (default 5000)\n");
    out.push_str("  --pesanan-bulan <angka>          Pesanan per bulan (default 300)\n");
    out.push_str("  --kenaikan-hpp-persen <angka>    Kenaikan HPP persen (default 25)\n");
    out.push_str(
        "  --kenaikan-biaya-lain <angka>    Kenaikan biaya lain per pesanan (default 0)\n",
    );
    out.push_str("  --serap-persen <angka>           Porsi kenaikan diserap seller (default 50)\n");
    out.push_str("  --target-margin-persen <angka>   Target margin bersih (default 15)\n");
    out.push_str("  --json                           Output JSON\n");
    out.push_str("  --csv                            Output CSV\n");
    out.push_str("  -h, --help                       Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-dampak-kenaikan-hpp\n");
    out.push_str("  kalkulator-dampak-kenaikan-hpp --kenaikan-hpp-persen 40\n");
    out.push_str("  kalkulator-dampak-kenaikan-hpp --serap-persen 100 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{help_text, parse_args, OutputFormat};
    use crate::cost::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config.price, 149_000);
        assert_eq!(parsed.config.cogs, 82_000);
        assert_eq!(parsed.config.cogs_increase_pct, 25.0);
        assert_eq!(parsed.config.absorb_pct, 50.0);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--harga-jual",
            "175000",
            "--hpp=90000",
            "--kenaikan-hpp-persen",
            "30",
            "--serap-persen=75",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.price, 175_000);
        assert_eq!(parsed.config.cogs, 90_000);
        assert_eq!(parsed.config.cogs_increase_pct, 30.0);
        assert_eq!(parsed.config.absorb_pct, 75.0);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--harga-jual",
            "200000",
            "--hpp",
            "100000",
            "--biaya-platform-persen",
            "6.5",
            "--subsidi-ongkir",
            "7000",
            "--kemasan",
            "2500",
            "--biaya-proses",
            "1500",
            "--iklan-per-pesanan",
            "4000",
            "--pesanan-bulan",
            "450",
            "--kenaikan-hpp-persen",
            "12.5",
            "--kenaikan-biaya-lain",
            "3000",
            "--serap-persen",
            "40",
            "--target-margin-persen",
            "20",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                price: 200_000,
                cogs: 100_000,
                platform_pct: 6.5,
                shipping_subsidy: 7_000,
                packaging: 2_500,
                processing: 1_500,
                ads_per_order: 4_000,
                orders_per_month: 450,
                cogs_increase_pct: 12.5,
                extra_cost_increase: 3_000,
                absorb_pct: 40.0,
                target_margin_pct: 20.0,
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
        let error = parse_args(&args(&["--hpp"])).expect_err("missing value must fail");
        assert!(error.contains("butuh nilai"));
    }

    #[test]
    fn rejects_invalid_numbers() {
        assert!(parse_args(&args(&["--harga-jual", "mahal"])).is_err());
        assert!(parse_args(&args(&["--pesanan-bulan", "2.5"])).is_err());
        assert!(parse_args(&args(&["--kenaikan-hpp-persen", "naik"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(help_text().contains("Kalkulator Dampak Kenaikan HPP"));
        assert!(help_text().contains("--kenaikan-hpp-persen"));
    }
}
