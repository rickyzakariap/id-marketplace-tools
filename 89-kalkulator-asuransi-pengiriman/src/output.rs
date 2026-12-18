//! Text, JSON and CSV writers for a shipping insurance report.

use std::fmt::Write;

use crate::format::{decimal, number, percent, rupiah};
use crate::insurance::{Report, Scenario};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<38}: {value}");
}

fn option_percent(value: Option<f64>) -> String {
    match value {
        Some(value) => percent(value),
        None => "Tidak tercapai".to_string(),
    }
}

fn option_ratio(value: Option<f64>) -> String {
    match value {
        Some(value) => percent(value * 100.0),
        None => "Tidak tersedia".to_string(),
    }
}

fn scenario_row(row: &Scenario) -> String {
    let marker = if row.is_actual { " *" } else { "" };
    format!(
        "{:>8}  {:>8}  {:>16}  {:>16}  {:>16}  {}",
        format!("{}{}", percent(row.risk_pct), marker),
        number(row.incidents, 2),
        rupiah(row.cost_without),
        rupiah(row.cost_with),
        rupiah(row.savings),
        row.verdict.label()
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Asuransi Pengiriman");
    let _ = writeln!(out, "================================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(
        &mut out,
        "Pesanan per bulan",
        format!("{} pesanan", number(f64::from(config.orders_per_month), 0)),
    );
    line(
        &mut out,
        "Nilai barang per pesanan",
        rupiah(config.item_value as f64),
    );
    line(
        &mut out,
        "Premi asuransi",
        format!("{} dari nilai barang", percent(config.premium_pct)),
    );
    line(
        &mut out,
        "Premi minimum per pesanan",
        rupiah(config.premium_min as f64),
    );
    line(
        &mut out,
        "Batas ganti per klaim",
        rupiah(config.coverage_cap as f64),
    );
    line(&mut out, "Potongan klaim", rupiah(config.deductible as f64));
    line(
        &mut out,
        "Risiko klaim per pesanan",
        percent(config.risk_pct),
    );
    line(
        &mut out,
        "Kerugian rata-rata per insiden",
        rupiah(config.average_loss as f64),
    );
    line(&mut out, "Klaim disetujui", percent(config.approval_pct));
    line(
        &mut out,
        "Biaya administrasi klaim",
        rupiah(config.claim_admin as f64),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Premi dan klaim:");
    line(
        &mut out,
        "Premi per pesanan",
        rupiah(report.premium_per_order),
    );
    line(&mut out, "Premi per bulan", rupiah(report.premium_monthly));
    line(&mut out, "Premi per tahun", rupiah(report.premium_yearly));
    line(
        &mut out,
        "Insiden per bulan",
        format!("{} insiden", number(report.incidents_monthly, 2)),
    );
    line(
        &mut out,
        "Klaim disetujui per bulan",
        format!("{} klaim", number(report.approved_claims, 2)),
    );
    line(
        &mut out,
        "Klaim ditolak per bulan",
        format!("{} klaim", number(report.rejected_claims, 2)),
    );
    line(
        &mut out,
        "Ganti per klaim disetujui",
        rupiah(report.compensation_per_claim),
    );
    line(
        &mut out,
        "Kekurangan ganti per klaim",
        rupiah(report.coverage_gap_per_claim),
    );
    line(
        &mut out,
        "Pemulihan per bulan",
        rupiah(report.recovery_monthly),
    );
    line(
        &mut out,
        "Biaya administrasi klaim per bulan",
        rupiah(report.claim_admin_monthly),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Perbandingan biaya per bulan:");
    line(
        &mut out,
        "Tanpa asuransi",
        rupiah(report.cost_without_monthly),
    );
    line(
        &mut out,
        "Dengan asuransi",
        rupiah(report.cost_with_monthly),
    );
    line(&mut out, "Selisih", rupiah(report.savings_monthly));
    line(&mut out, "Selisih per tahun", rupiah(report.savings_yearly));
    line(&mut out, "Status", report.verdict.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Titik impas:");
    line(
        &mut out,
        "Titik impas risiko",
        option_percent(report.break_even_risk_pct),
    );
    line(&mut out, "Risiko saat ini", percent(config.risk_pct));
    line(
        &mut out,
        "Premi maksimum per pesanan",
        rupiah(report.max_premium_per_order),
    );
    line(
        &mut out,
        "Premi maksimum per bulan",
        rupiah(report.max_premium_monthly),
    );
    line(
        &mut out,
        "Rasio premi terhadap maksimum",
        option_ratio(report.premium_ratio),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario risiko:");
    let _ = writeln!(
        out,
        "{:>8}  {:>8}  {:>16}  {:>16}  {:>16}  Status",
        "Risiko", "Insiden", "Tanpa asuransi", "Dengan asuransi", "Selisih"
    );
    for row in &report.scenarios {
        let _ = writeln!(out, "{}", scenario_row(row));
    }
    let _ = writeln!(out, "* = risiko yang sedang dipakai");

    let _ = writeln!(out);
    let _ = writeln!(out, "Rekomendasi:");
    for wrapped in wrap(&report.recommendation, 78) {
        let _ = writeln!(out, "{wrapped}");
    }

    out
}

fn wrap(text: &str, width: usize) -> Vec<String> {
    let mut lines = Vec::new();
    let mut current = String::new();

    for word in text.split_whitespace() {
        if current.is_empty() {
            current.push_str(word);
        } else if current.len() + 1 + word.len() <= width {
            current.push(' ');
            current.push_str(word);
        } else {
            lines.push(current);
            current = word.to_string();
        }
    }

    if !current.is_empty() {
        lines.push(current);
    }

    lines
}

fn json_float(value: f64) -> String {
    if !value.is_finite() {
        return "0".to_string();
    }
    let rounded = (value * 1_000_000.0).round() / 1_000_000.0;
    format!("{rounded}")
}

fn json_option_float(value: Option<f64>) -> String {
    match value {
        Some(value) => json_float(value),
        None => "null".to_string(),
    }
}

fn escape(value: &str) -> String {
    value
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', "\\n")
        .replace('\r', "\\r")
        .replace('\t', "\\t")
}

/// Machine readable report.
pub fn json(report: &Report) -> String {
    let config = &report.config;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(
        out,
        "    \"orders_per_month\": {},",
        config.orders_per_month
    );
    let _ = writeln!(out, "    \"item_value\": {},", config.item_value);
    let _ = writeln!(
        out,
        "    \"premium_pct\": {},",
        json_float(config.premium_pct)
    );
    let _ = writeln!(out, "    \"premium_min\": {},", config.premium_min);
    let _ = writeln!(out, "    \"coverage_cap\": {},", config.coverage_cap);
    let _ = writeln!(out, "    \"deductible\": {},", config.deductible);
    let _ = writeln!(out, "    \"risk_pct\": {},", json_float(config.risk_pct));
    let _ = writeln!(out, "    \"average_loss\": {},", config.average_loss);
    let _ = writeln!(
        out,
        "    \"approval_pct\": {},",
        json_float(config.approval_pct)
    );
    let _ = writeln!(out, "    \"claim_admin\": {}", config.claim_admin);
    out.push_str("  },\n");

    out.push_str("  \"premium\": {\n");
    let _ = writeln!(
        out,
        "    \"per_order\": {},",
        json_float(report.premium_per_order)
    );
    let _ = writeln!(
        out,
        "    \"monthly\": {},",
        json_float(report.premium_monthly)
    );
    let _ = writeln!(out, "    \"yearly\": {}", json_float(report.premium_yearly));
    out.push_str("  },\n");

    out.push_str("  \"claims\": {\n");
    let _ = writeln!(
        out,
        "    \"incidents_monthly\": {},",
        json_float(report.incidents_monthly)
    );
    let _ = writeln!(
        out,
        "    \"approved_monthly\": {},",
        json_float(report.approved_claims)
    );
    let _ = writeln!(
        out,
        "    \"rejected_monthly\": {},",
        json_float(report.rejected_claims)
    );
    let _ = writeln!(
        out,
        "    \"compensation_per_claim\": {},",
        json_float(report.compensation_per_claim)
    );
    let _ = writeln!(
        out,
        "    \"coverage_gap_per_claim\": {},",
        json_float(report.coverage_gap_per_claim)
    );
    let _ = writeln!(
        out,
        "    \"recovery_monthly\": {},",
        json_float(report.recovery_monthly)
    );
    let _ = writeln!(
        out,
        "    \"admin_monthly\": {}",
        json_float(report.claim_admin_monthly)
    );
    out.push_str("  },\n");

    out.push_str("  \"comparison\": {\n");
    let _ = writeln!(
        out,
        "    \"without_insurance_monthly\": {},",
        json_float(report.cost_without_monthly)
    );
    let _ = writeln!(
        out,
        "    \"with_insurance_monthly\": {},",
        json_float(report.cost_with_monthly)
    );
    let _ = writeln!(
        out,
        "    \"savings_monthly\": {},",
        json_float(report.savings_monthly)
    );
    let _ = writeln!(
        out,
        "    \"savings_yearly\": {}",
        json_float(report.savings_yearly)
    );
    out.push_str("  },\n");

    out.push_str("  \"break_even\": {\n");
    let _ = writeln!(
        out,
        "    \"risk_pct\": {},",
        json_option_float(report.break_even_risk_pct)
    );
    let _ = writeln!(
        out,
        "    \"max_premium_per_order\": {},",
        json_float(report.max_premium_per_order)
    );
    let _ = writeln!(
        out,
        "    \"max_premium_monthly\": {},",
        json_float(report.max_premium_monthly)
    );
    let _ = writeln!(
        out,
        "    \"premium_ratio\": {}",
        json_option_float(report.premium_ratio)
    );
    out.push_str("  },\n");

    let _ = writeln!(
        out,
        "  \"verdict\": \"{}\",",
        escape(report.verdict.label())
    );

    out.push_str("  \"scenarios\": [\n");
    for (index, row) in report.scenarios.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(out, "      \"risk_pct\": {},", json_float(row.risk_pct));
        let _ = writeln!(
            out,
            "      \"incidents_monthly\": {},",
            json_float(row.incidents)
        );
        let _ = writeln!(
            out,
            "      \"premium_monthly\": {},",
            json_float(row.premium_monthly)
        );
        let _ = writeln!(
            out,
            "      \"admin_monthly\": {},",
            json_float(row.claim_admin_monthly)
        );
        let _ = writeln!(
            out,
            "      \"recovery_monthly\": {},",
            json_float(row.recovery_monthly)
        );
        let _ = writeln!(
            out,
            "      \"cost_without\": {},",
            json_float(row.cost_without)
        );
        let _ = writeln!(out, "      \"cost_with\": {},", json_float(row.cost_with));
        let _ = writeln!(out, "      \"savings\": {},", json_float(row.savings));
        let _ = writeln!(out, "      \"is_actual\": {},", row.is_actual);
        let _ = writeln!(out, "      \"status\": \"{}\"", row.verdict.label());
        if index + 1 < report.scenarios.len() {
            out.push_str("    },\n");
        } else {
            out.push_str("    }\n");
        }
    }
    out.push_str("  ],\n");

    let _ = writeln!(
        out,
        "  \"recommendation\": \"{}\"",
        escape(&report.recommendation)
    );
    out.push_str("}\n");
    out
}

/// CSV with one row per risk scenario.
pub fn csv(report: &Report) -> String {
    let mut out = String::new();

    let _ = writeln!(
        out,
        "jenis,risiko_persen,insiden_bulanan,premi_bulanan,biaya_klaim_bulanan,pemulihan_bulanan,biaya_tanpa_asuransi,biaya_dengan_asuransi,selisih_bulanan,status"
    );
    for row in &report.scenarios {
        let kind = if row.is_actual {
            "aktual".to_string()
        } else {
            format!("skenario_{}", decimal(row.risk_pct, 2))
        };
        let _ = writeln!(
            out,
            "{},{},{},{},{},{},{},{},{},{}",
            kind,
            decimal(row.risk_pct, 2),
            decimal(row.incidents, 2),
            decimal(row.premium_monthly, 0),
            decimal(row.claim_admin_monthly, 0),
            decimal(row.recovery_monthly, 0),
            decimal(row.cost_without, 0),
            decimal(row.cost_with, 0),
            decimal(row.savings, 0),
            row.verdict.label()
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text};
    use crate::insurance::{analyze, Config};

    fn report() -> crate::insurance::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_the_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Asuransi Pengiriman"));
        assert!(output.contains("Premi dan klaim"));
        assert!(output.contains("Perbandingan biaya per bulan"));
        assert!(output.contains("Titik impas"));
        assert!(output.contains("Skenario risiko"));
        assert!(output.contains("Rp 2.500.000"));
        assert!(output.contains("Rp 3.750.000"));
        assert!(output.contains("Rp 1.450.000"));
        assert!(output.contains("0,63%"));
        assert!(output.contains("Layak"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_marks_the_actual_scenario() {
        let output = text(&report());
        assert!(output.contains("1,00% *"));
        assert!(output.contains("* = risiko yang sedang dipakai"));
    }

    #[test]
    fn json_contains_expected_fields_and_values() {
        let output = json(&report());
        assert!(output.contains("\"orders_per_month\": 2000"));
        assert!(output.contains("\"premium_pct\": 0.5"));
        assert!(output.contains("\"per_order\": 1250"));
        assert!(output.contains("\"savings_monthly\": 1450000"));
        assert!(output.contains("\"risk_pct\": 0.632911"));
        assert!(output.contains("\"verdict\": \"Layak\""));
        assert!(output.contains("\"recommendation\":"));
    }

    #[test]
    fn csv_contains_a_header_and_the_actual_row() {
        let output = csv(&report());
        assert!(output.starts_with("jenis,risiko_persen"));
        assert!(output
            .contains("aktual,1.00,20.00,2500000,300000,4250000,5200000,3750000,1450000,Layak"));
        assert!(output.lines().count() == 8);
    }

    #[test]
    fn output_has_no_em_dash_or_en_dash() {
        let report = report();
        for output in [text(&report), json(&report), csv(&report)] {
            assert!(!output.contains('\u{2014}'));
            assert!(!output.contains('\u{2013}'));
        }
    }

    #[test]
    fn unreachable_break_even_is_rendered_as_text() {
        let mut config = Config::new();
        config.claim_admin = 250_000;
        let report = analyze(&config).expect("high admin cost should be valid");
        let output = text(&report);
        assert!(output.contains("Tidak tercapai"));
        let machine = json(&report);
        assert!(machine.contains("\"risk_pct\": null"));
    }
}
