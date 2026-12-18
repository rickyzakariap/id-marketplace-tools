//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::insurance::Config;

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
            "--pesanan-bulan" => config.orders_per_month = parse_u32(name, &value)?,
            "--nilai-barang" => config.item_value = parse_i64(name, &value)?,
            "--premi-persen" => config.premium_pct = parse_f64(name, &value)?,
            "--premi-minimum" => config.premium_min = parse_i64(name, &value)?,
            "--batas-ganti" => config.coverage_cap = parse_i64(name, &value)?,
            "--potongan-klaim" => config.deductible = parse_i64(name, &value)?,
            "--risiko-persen" => config.risk_pct = parse_f64(name, &value)?,
            "--kerugian-rata" => config.average_loss = parse_i64(name, &value)?,
            "--disetujui-persen" => config.approval_pct = parse_f64(name, &value)?,
            "--biaya-klaim" => config.claim_admin = parse_i64(name, &value)?,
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
    out.push_str("Kalkulator Asuransi Pengiriman\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-asuransi-pengiriman [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --pesanan-bulan <angka>       Pesanan per bulan (default 2000)\n");
    out.push_str("  --nilai-barang <angka>        Nilai barang per pesanan (default 250000)\n");
    out.push_str("  --premi-persen <angka>        Premi persen dari nilai barang (default 0.5)\n");
    out.push_str("  --premi-minimum <angka>       Premi minimum per pesanan (default 1000)\n");
    out.push_str("  --batas-ganti <angka>         Batas ganti per klaim (default 1000000)\n");
    out.push_str("  --potongan-klaim <angka>      Potongan per klaim (default 0)\n");
    out.push_str("  --risiko-persen <angka>       Risiko klaim per pesanan (default 1)\n");
    out.push_str("  --kerugian-rata <angka>       Kerugian per insiden (default 260000)\n");
    out.push_str("  --disetujui-persen <angka>    Klaim disetujui (default 85)\n");
    out.push_str("  --biaya-klaim <angka>         Biaya admin per klaim (default 15000)\n");
    out.push_str("  --json                        Output JSON\n");
    out.push_str("  --csv                         Output CSV\n");
    out.push_str("  -h, --help                    Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-asuransi-pengiriman\n");
    out.push_str("  kalkulator-asuransi-pengiriman --risiko-persen 0.3 --json\n");
    out.push_str("  kalkulator-asuransi-pengiriman --nilai-barang 500000 --premi-persen 0.8\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{help_text, parse_args, OutputFormat};
    use crate::insurance::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config.orders_per_month, 2_000);
        assert_eq!(parsed.config.item_value, 250_000);
        assert_eq!(parsed.config.risk_pct, 1.0);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--pesanan-bulan",
            "1500",
            "--nilai-barang=300000",
            "--premi-persen",
            "0.75",
            "--risiko-persen=0.4",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.orders_per_month, 1_500);
        assert_eq!(parsed.config.item_value, 300_000);
        assert_eq!(parsed.config.premium_pct, 0.75);
        assert_eq!(parsed.config.risk_pct, 0.4);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--pesanan-bulan",
            "500",
            "--nilai-barang",
            "400000",
            "--premi-persen",
            "0.6",
            "--premi-minimum",
            "1500",
            "--batas-ganti",
            "800000",
            "--potongan-klaim",
            "25000",
            "--risiko-persen",
            "2.5",
            "--kerugian-rata",
            "410000",
            "--disetujui-persen",
            "70",
            "--biaya-klaim",
            "20000",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                orders_per_month: 500,
                item_value: 400_000,
                premium_pct: 0.6,
                premium_min: 1_500,
                coverage_cap: 800_000,
                deductible: 25_000,
                risk_pct: 2.5,
                average_loss: 410_000,
                approval_pct: 70.0,
                claim_admin: 20_000,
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
        let error = parse_args(&args(&["--risiko-persen"])).expect_err("missing value must fail");
        assert!(error.contains("butuh nilai"));
    }

    #[test]
    fn rejects_invalid_numbers() {
        assert!(parse_args(&args(&["--risiko-persen", "sering"])).is_err());
        assert!(parse_args(&args(&["--pesanan-bulan", "2.5"])).is_err());
        assert!(parse_args(&args(&["--nilai-barang", "mahal"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(help_text().contains("Kalkulator Asuransi Pengiriman"));
        assert!(help_text().contains("--risiko-persen"));
    }
}
