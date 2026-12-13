//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::affiliate::Config;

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
            "--biaya-platform-persen" => config.platform_pct = parse_f64(name, &value)?,
            "--komisi-afiliasi-persen" => config.affiliate_pct = parse_f64(name, &value)?,
            "--biaya-layanan-persen" => config.service_pct = parse_f64(name, &value)?,
            "--subsidi-ongkir" => config.seller_shipping = parse_i64(name, &value)?,
            "--kemasan" => config.packaging = parse_i64(name, &value)?,
            "--retur-persen" => config.return_pct = parse_f64(name, &value)?,
            "--biaya-retur" => config.return_cost = parse_i64(name, &value)?,
            "--target-margin-persen" => config.target_margin_pct = parse_f64(name, &value)?,
            "--kreator" => config.creators = parse_u32(name, &value)?,
            "--biaya-sampel" => config.sample_cost = parse_i64(name, &value)?,
            "--pesanan-per-kreator" => config.orders_per_creator = parse_u32(name, &value)?,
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
    out.push_str("Kalkulator Komisi Afiliasi\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-komisi-afiliasi [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --harga-jual <angka>          Harga jual per pesanan (default 150000)\n");
    out.push_str("  --hpp <angka>                 HPP per pesanan (default 80000)\n");
    out.push_str("  --biaya-platform-persen <n>   Biaya platform dalam persen (default 8)\n");
    out.push_str("  --komisi-afiliasi-persen <n>  Komisi afiliasi dalam persen (default 10)\n");
    out.push_str("  --biaya-layanan-persen <n>    Biaya layanan afiliasi (default 2)\n");
    out.push_str("  --subsidi-ongkir <angka>      Ongkir ditanggung seller (default 10000)\n");
    out.push_str("  --kemasan <angka>             Biaya kemasan per pesanan (default 2000)\n");
    out.push_str("  --retur-persen <n>            Tingkat retur dalam persen (default 5)\n");
    out.push_str("  --biaya-retur <angka>         Biaya per pesanan retur (default 15000)\n");
    out.push_str("  --target-margin-persen <n>    Target margin dalam persen (default 15)\n");
    out.push_str("  --kreator <angka>             Jumlah kreator disampel (default 20)\n");
    out.push_str("  --biaya-sampel <angka>        Biaya sampel per kreator (default 100000)\n");
    out.push_str("  --pesanan-per-kreator <n>     Pesanan per kreator per bulan (default 15)\n");
    out.push_str("  --json                        Output JSON\n");
    out.push_str("  --csv                         Output CSV\n");
    out.push_str("  -h, --help                    Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-komisi-afiliasi\n");
    out.push_str("  kalkulator-komisi-afiliasi --komisi-afiliasi-persen 15\n");
    out.push_str("  kalkulator-komisi-afiliasi --harga-jual 200000 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{parse_args, OutputFormat};
    use crate::affiliate::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn no_arguments_returns_default_text_config() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
        assert_eq!(parsed.config.price, 150_000);
        assert_eq!(parsed.config.affiliate_pct, 10.0);
        assert_eq!(parsed.config.creators, 20);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--harga-jual",
            "200000",
            "--komisi-afiliasi-persen=12.5",
            "--kreator",
            "8",
            "--biaya-sampel=75000",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.price, 200_000);
        assert_eq!(parsed.config.affiliate_pct, 12.5);
        assert_eq!(parsed.config.creators, 8);
        assert_eq!(parsed.config.sample_cost, 75_000);
    }

    #[test]
    fn parses_all_flags() {
        let parsed = parse_args(&args(&[
            "--harga-jual",
            "175000",
            "--hpp",
            "90000",
            "--biaya-platform-persen",
            "7.5",
            "--komisi-afiliasi-persen",
            "11",
            "--biaya-layanan-persen",
            "1.5",
            "--subsidi-ongkir",
            "8000",
            "--kemasan",
            "2500",
            "--retur-persen",
            "4",
            "--biaya-retur",
            "12000",
            "--target-margin-persen",
            "18",
            "--kreator",
            "12",
            "--biaya-sampel",
            "110000",
            "--pesanan-per-kreator",
            "9",
        ]))
        .expect("all flags should parse");
        assert_eq!(
            parsed.config,
            Config {
                price: 175_000,
                cogs: 90_000,
                platform_pct: 7.5,
                affiliate_pct: 11.0,
                service_pct: 1.5,
                seller_shipping: 8_000,
                packaging: 2_500,
                return_pct: 4.0,
                return_cost: 12_000,
                target_margin_pct: 18.0,
                creators: 12,
                sample_cost: 110_000,
                orders_per_creator: 9,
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
        assert!(parse_args(&args(&["--komisi-afiliasi-persen", "sepuluh"])).is_err());
        assert!(parse_args(&args(&["--kreator", "3.5"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text_marker() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        assert!(super::help_text().contains("Kalkulator Komisi Afiliasi"));
        assert!(super::help_text().contains("--komisi-afiliasi-persen"));
    }
}
