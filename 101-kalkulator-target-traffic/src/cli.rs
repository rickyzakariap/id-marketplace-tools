//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::funnel::Config;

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
            "--pengunjung" => config.visitors = parse_u64(name, &value)?,
            "--konversi-persen" => config.conversion_pct = parse_f64(name, &value)?,
            "--nilai-pesanan" => config.average_order_value = parse_i64(name, &value)?,
            "--target-omzet" => config.target_revenue = parse_i64(name, &value)?,
            "--biaya-kunjungan" => config.cost_per_visit = parse_i64(name, &value)?,
            "--margin-persen" => config.gross_margin_pct = parse_f64(name, &value)?,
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
    out.push_str("Kalkulator Target Traffic dan Konversi\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-target-traffic [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --pengunjung <angka>        Pengunjung toko per bulan (default 12000)\n");
    out.push_str(
        "  --konversi-persen <angka>   Persentase pengunjung menjadi pesanan (default 1.8)\n",
    );
    out.push_str(
        "  --nilai-pesanan <angka>     Nilai rata-rata per pesanan dalam rupiah (default 85000)\n",
    );
    out.push_str(
        "  --target-omzet <angka>      Target omzet bulanan dalam rupiah (default 25000000)\n",
    );
    out.push_str("  --biaya-kunjungan <angka>   Biaya rata-rata per kunjungan (default 250)\n");
    out.push_str(
        "  --margin-persen <angka>     Margin kotor per pesanan dalam persen (default 30)\n",
    );
    out.push_str("  --json                      Output JSON\n");
    out.push_str("  --csv                       Output CSV\n");
    out.push_str("  -h, --help                  Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-target-traffic\n");
    out.push_str(
        "  kalkulator-target-traffic --pengunjung 20000 --konversi-persen 2.2 --target-omzet 40000000\n",
    );
    out.push_str("  kalkulator-target-traffic --biaya-kunjungan 400 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{help_text, parse_args, OutputFormat};
    use crate::funnel::Config;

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
            "--pengunjung",
            "20000",
            "--konversi-persen=2.2",
            "--nilai-pesanan",
            "95000",
            "--target-omzet=40000000",
            "--biaya-kunjungan",
            "400",
            "--margin-persen=25",
        ]))
        .expect("flags should parse");
        assert_eq!(parsed.config.visitors, 20_000);
        assert_eq!(parsed.config.conversion_pct, 2.2);
        assert_eq!(parsed.config.average_order_value, 95_000);
        assert_eq!(parsed.config.target_revenue, 40_000_000);
        assert_eq!(parsed.config.cost_per_visit, 400);
        assert_eq!(parsed.config.gross_margin_pct, 25.0);
    }

    #[test]
    fn parses_json_and_csv_formats() {
        let json = parse_args(&args(&["--json"])).expect("json flag should parse");
        assert_eq!(json.format, OutputFormat::Json);
        let csv = parse_args(&args(&["--csv"])).expect("csv flag should parse");
        assert_eq!(csv.format, OutputFormat::Csv);
        assert!(parse_args(&args(&["--json", "--csv"])).is_err());
    }

    #[test]
    fn rejects_unknown_flag_and_missing_value() {
        assert!(parse_args(&args(&["--tidak-ada"])).is_err());
        assert!(parse_args(&args(&["--pengunjung"])).is_err());
        assert!(parse_args(&args(&["--pengunjung", "banyak"])).is_err());
        assert!(parse_args(&args(&["--konversi-persen", "satu"])).is_err());
    }

    #[test]
    fn help_flag_returns_help_text() {
        let parsed = parse_args(&args(&["--help"])).expect("help should parse");
        assert!(parsed.help);
        let text = help_text();
        assert!(text.contains("--pengunjung"));
        assert!(text.contains("--json"));
        assert!(text.contains("--csv"));
    }
}
