//! Command line parsing with `--flag value` and `--flag=value` support.

use crate::capacity::Config;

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

fn parse_i64(flag: &str, value: &str) -> Result<i64, String> {
    value
        .parse::<i64>()
        .map_err(|_| format!("{flag} harus bilangan bulat, bukan \"{value}\"."))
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
            "--pesanan-harian" => config.daily_orders = parse_u32(name, &value)?,
            "--lonjakan-persen" => config.surge_pct = parse_f64(name, &value)?,
            "--menit-per-pesanan" => config.minutes_per_order = parse_f64(name, &value)?,
            "--packer" => config.packers = parse_u32(name, &value)?,
            "--jam-kerja" => config.work_hours = parse_f64(name, &value)?,
            "--shift" => config.shifts = parse_u32(name, &value)?,
            "--istirahat-menit" => config.break_minutes = parse_u32(name, &value)?,
            "--target-utilisasi" => config.target_utilization_pct = parse_f64(name, &value)?,
            "--lembur-jam" => config.overtime_hours = parse_f64(name, &value)?,
            "--upah-per-jam" => config.hourly_wage = parse_i64(name, &value)?,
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
    out.push_str("Kalkulator Kapasitas Packing\n\n");
    out.push_str("Pemakaian:\n");
    out.push_str("  kalkulator-kapasitas-packing [opsi]\n\n");
    out.push_str("Opsi:\n");
    out.push_str("  --pesanan-harian <angka>     Rata-rata pesanan per hari (default 180)\n");
    out.push_str("  --lonjakan-persen <angka>    Lonjakan yang diuji dalam persen (default 250)\n");
    out.push_str("  --menit-per-pesanan <angka>  Waktu packing per pesanan (default 6)\n");
    out.push_str("  --packer <angka>             Jumlah packer (default 3)\n");
    out.push_str("  --jam-kerja <angka>          Jam kerja per shift (default 8)\n");
    out.push_str("  --shift <angka>              Jumlah shift per hari (default 1)\n");
    out.push_str("  --istirahat-menit <angka>    Istirahat per shift (default 45)\n");
    out.push_str("  --target-utilisasi <angka>   Target utilisasi dalam persen (default 85)\n");
    out.push_str("  --lembur-jam <angka>         Lembur per packer (default 2)\n");
    out.push_str("  --upah-per-jam <angka>       Upah per packer per jam (default 25000)\n");
    out.push_str("  --json                       Output JSON\n");
    out.push_str("  --csv                        Output CSV\n");
    out.push_str("  -h, --help                   Tampilkan bantuan\n\n");
    out.push_str("Contoh:\n");
    out.push_str("  kalkulator-kapasitas-packing\n");
    out.push_str("  kalkulator-kapasitas-packing --pesanan-harian 300 --lonjakan-persen 300\n");
    out.push_str("  kalkulator-kapasitas-packing --packer 5 --lembur-jam 3 --json\n");
    out
}

#[cfg(test)]
mod tests {
    use super::{parse_args, OutputFormat};
    use crate::capacity::Config;

    fn args(values: &[&str]) -> Vec<String> {
        values.iter().map(|value| value.to_string()).collect()
    }

    #[test]
    fn empty_args_use_example_defaults() {
        let parsed = parse_args(&[]).expect("empty args should parse");
        assert_eq!(parsed.config.daily_orders, Config::new().daily_orders);
        assert_eq!(parsed.format, OutputFormat::Text);
        assert!(!parsed.help);
    }

    #[test]
    fn parses_flags_with_space_and_equals() {
        let parsed = parse_args(&args(&[
            "--pesanan-harian",
            "300",
            "--lonjakan-persen=180",
            "--packer",
            "5",
            "--json",
        ]))
        .expect("args should parse");
        assert_eq!(parsed.config.daily_orders, 300);
        assert_eq!(parsed.config.surge_pct, 180.0);
        assert_eq!(parsed.config.packers, 5);
        assert_eq!(parsed.format, OutputFormat::Json);
    }

    #[test]
    fn parses_csv_format() {
        let parsed = parse_args(&args(&["--csv"])).expect("args should parse");
        assert_eq!(parsed.format, OutputFormat::Csv);
    }

    #[test]
    fn rejects_json_and_csv_together() {
        let error = parse_args(&args(&["--json", "--csv"])).expect_err("formats must conflict");
        assert!(error.contains("--json atau --csv"));
    }

    #[test]
    fn rejects_unknown_flag() {
        let error = parse_args(&args(&["--warna", "biru"])).expect_err("flag is unknown");
        assert!(error.contains("tidak dikenal"));
    }

    #[test]
    fn rejects_missing_value() {
        let error = parse_args(&args(&["--packer"])).expect_err("value is missing");
        assert!(error.contains("butuh nilai"));
    }

    #[test]
    fn rejects_non_numeric_value() {
        let error =
            parse_args(&args(&["--pesanan-harian", "banyak"])).expect_err("value must be numeric");
        assert!(error.contains("bilangan bulat"));
    }

    #[test]
    fn help_short_circuits_other_flags() {
        let parsed =
            parse_args(&args(&["--pesanan-harian", "300", "--help"])).expect("help should parse");
        assert!(parsed.help);
    }

    #[test]
    fn help_text_lists_every_flag() {
        let help = super::help_text();
        for flag in [
            "--pesanan-harian",
            "--lonjakan-persen",
            "--menit-per-pesanan",
            "--packer",
            "--jam-kerja",
            "--shift",
            "--istirahat-menit",
            "--target-utilisasi",
            "--lembur-jam",
            "--upah-per-jam",
            "--json",
            "--csv",
            "--help",
        ] {
            assert!(help.contains(flag));
        }
    }
}
