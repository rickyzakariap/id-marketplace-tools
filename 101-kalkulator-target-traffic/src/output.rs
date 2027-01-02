//! Text, JSON and CSV writers for a traffic target report.

use std::fmt::Write;

use crate::format::{decimal, number, percent, rupiah};
use crate::funnel::{Report, Scenario};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<38}: {value}");
}

fn option_count(value: Option<u64>, suffix: &str) -> String {
    match value {
        Some(value) => format!("{} {suffix}", number(value as f64, 0)),
        None => "Tidak tersedia".to_string(),
    }
}

fn option_cost(value: Option<f64>) -> String {
    match value {
        Some(value) => rupiah(value),
        None => "Tidak tersedia".to_string(),
    }
}

fn signed(value: f64, decimals: usize) -> String {
    if value > 0.000_000_1 {
        format!("+{}", number(value, decimals))
    } else {
        number(value, decimals)
    }
}

fn option_number(value: Option<u64>) -> String {
    match value {
        Some(value) => number(value as f64, 0),
        None => "Tidak tersedia".to_string(),
    }
}

fn scenario_row(row: &Scenario) -> String {
    format!(
        "{:<20}  {:>9}  {:>12}  {:>10}  {:>14}  {}",
        row.name,
        percent(row.conversion_pct),
        option_number(row.visitors_needed),
        option_number(row.extra_visitors),
        option_cost(row.extra_visit_budget),
        row.status.label()
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let current = &report.current;
    let target = &report.target;
    let profit = &report.profit;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Target Traffic dan Konversi");
    let _ = writeln!(out, "======================================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(
        &mut out,
        "Pengunjung per bulan",
        format!("{} pengunjung", number(config.visitors as f64, 0)),
    );
    line(
        &mut out,
        "Konversi sekarang",
        percent(config.conversion_pct),
    );
    line(
        &mut out,
        "Nilai pesanan rata-rata",
        rupiah(config.average_order_value as f64),
    );
    line(
        &mut out,
        "Target omzet bulanan",
        rupiah(config.target_revenue as f64),
    );
    line(
        &mut out,
        "Biaya per kunjungan",
        rupiah(config.cost_per_visit as f64),
    );
    line(&mut out, "Margin kotor", percent(config.gross_margin_pct));

    let _ = writeln!(out);
    let _ = writeln!(out, "Posisi sekarang:");
    line(
        &mut out,
        "Pengunjung per hari",
        format!("{} pengunjung", number(current.visitors_per_day, 0)),
    );
    line(
        &mut out,
        "Pesanan per bulan (perkiraan)",
        format!("{} pesanan", number(current.expected_orders, 0)),
    );
    line(
        &mut out,
        "Pesanan per hari",
        format!("{} pesanan", number(current.orders_per_day, 1)),
    );
    line(&mut out, "Omzet bulan ini", rupiah(current.revenue));
    line(
        &mut out,
        "Kekurangan ke target",
        rupiah(current.gap_to_target),
    );
    line(
        &mut out,
        "Celah ke target",
        format!("{} dari target", percent(current.gap_to_target_pct)),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Kebutuhan target:");
    line(
        &mut out,
        "Pesanan dibutuhkan",
        format!("{} pesanan", number(target.orders_needed as f64, 0)),
    );
    line(
        &mut out,
        "Konversi dibutuhkan",
        percent(target.required_conversion_pct),
    );
    line(
        &mut out,
        "Selisih konversi",
        format!(
            "{} poin ({}%)",
            signed(target.conversion_uplift_points, 2),
            signed(target.conversion_uplift_pct, 2)
        ),
    );
    line(
        &mut out,
        "Pengunjung dibutuhkan (konversi tetap)",
        option_count(target.visitors_needed, "pengunjung"),
    );
    line(
        &mut out,
        "Tambahan pengunjung",
        option_count(target.extra_visitors, "pengunjung"),
    );
    let multiple_text = match target.visitor_multiple {
        Some(value) => format!("{}x", number(value, 2)),
        None => "Tidak tersedia".to_string(),
    };
    line(&mut out, "Kelipatan pengunjung", multiple_text);
    line(
        &mut out,
        "Biaya iklan tambahan",
        option_cost(target.extra_visit_budget),
    );
    line(
        &mut out,
        "Total biaya kunjungan di target",
        option_cost(target.planned_visit_budget),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Margin dan iklan:");
    line(
        &mut out,
        "Laba kotor per pesanan",
        rupiah(profit.profit_per_order),
    );
    line(
        &mut out,
        "Batas biaya per kunjungan",
        rupiah(profit.max_cost_per_visit),
    );
    line(
        &mut out,
        "Konversi impas iklan",
        percent(profit.break_even_conversion_pct),
    );
    line(
        &mut out,
        "Biaya kunjungan bulan ini",
        rupiah(profit.current_visit_budget),
    );
    line(
        &mut out,
        "Kontribusi bulan ini",
        rupiah(profit.current_contribution),
    );
    line(
        &mut out,
        "Kontribusi tambahan ke target",
        option_cost(profit.incremental_contribution),
    );
    line(
        &mut out,
        "Kontribusi di target",
        option_cost(profit.planned_contribution),
    );
    line(&mut out, "Status iklan", profit.status.label());

    let _ = writeln!(out);
    line(&mut out, "Status", report.verdict.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario rencana:");
    let _ = writeln!(
        out,
        "{:<20}  {:>9}  {:>12}  {:>10}  {:>14}  Status",
        "Skenario", "Konversi", "Pengunjung", "Tambahan", "Biaya"
    );
    for row in &report.scenarios {
        let _ = writeln!(out, "{}", scenario_row(row));
    }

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
    let normalized = if rounded == 0.0 { 0.0 } else { rounded };
    format!("{normalized}")
}

fn json_option_u64(value: Option<u64>) -> String {
    match value {
        Some(value) => value.to_string(),
        None => "null".to_string(),
    }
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
    let current = &report.current;
    let target = &report.target;
    let profit = &report.profit;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(out, "    \"visitors\": {},", config.visitors);
    let _ = writeln!(
        out,
        "    \"conversion_pct\": {},",
        json_float(config.conversion_pct)
    );
    let _ = writeln!(
        out,
        "    \"average_order_value\": {},",
        config.average_order_value
    );
    let _ = writeln!(out, "    \"target_revenue\": {},", config.target_revenue);
    let _ = writeln!(out, "    \"cost_per_visit\": {},", config.cost_per_visit);
    let _ = writeln!(
        out,
        "    \"gross_margin_pct\": {}",
        json_float(config.gross_margin_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"current\": {\n");
    let _ = writeln!(
        out,
        "    \"expected_orders\": {},",
        json_float(current.expected_orders)
    );
    let _ = writeln!(out, "    \"revenue\": {},", json_float(current.revenue));
    let _ = writeln!(
        out,
        "    \"visitors_per_day\": {},",
        json_float(current.visitors_per_day)
    );
    let _ = writeln!(
        out,
        "    \"orders_per_day\": {},",
        json_float(current.orders_per_day)
    );
    let _ = writeln!(
        out,
        "    \"gap_to_target\": {},",
        json_float(current.gap_to_target)
    );
    let _ = writeln!(
        out,
        "    \"gap_to_target_pct\": {}",
        json_float(current.gap_to_target_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"target\": {\n");
    let _ = writeln!(out, "    \"orders_needed\": {},", target.orders_needed);
    let _ = writeln!(
        out,
        "    \"required_conversion_pct\": {},",
        json_float(target.required_conversion_pct)
    );
    let _ = writeln!(
        out,
        "    \"conversion_uplift_points\": {},",
        json_float(target.conversion_uplift_points)
    );
    let _ = writeln!(
        out,
        "    \"conversion_uplift_pct\": {},",
        json_float(target.conversion_uplift_pct)
    );
    let _ = writeln!(
        out,
        "    \"visitors_needed\": {},",
        json_option_u64(target.visitors_needed)
    );
    let _ = writeln!(
        out,
        "    \"extra_visitors\": {},",
        json_option_u64(target.extra_visitors)
    );
    let _ = writeln!(
        out,
        "    \"visitor_multiple\": {},",
        json_option_float(target.visitor_multiple)
    );
    let _ = writeln!(
        out,
        "    \"extra_visit_budget\": {},",
        json_option_float(target.extra_visit_budget)
    );
    let _ = writeln!(
        out,
        "    \"planned_visit_budget\": {}",
        json_option_float(target.planned_visit_budget)
    );
    out.push_str("  },\n");

    out.push_str("  \"profit\": {\n");
    let _ = writeln!(
        out,
        "    \"profit_per_order\": {},",
        json_float(profit.profit_per_order)
    );
    let _ = writeln!(
        out,
        "    \"max_cost_per_visit\": {},",
        json_float(profit.max_cost_per_visit)
    );
    let _ = writeln!(
        out,
        "    \"break_even_conversion_pct\": {},",
        json_float(profit.break_even_conversion_pct)
    );
    let _ = writeln!(
        out,
        "    \"current_visit_budget\": {},",
        json_float(profit.current_visit_budget)
    );
    let _ = writeln!(
        out,
        "    \"current_contribution\": {},",
        json_float(profit.current_contribution)
    );
    let _ = writeln!(
        out,
        "    \"incremental_contribution\": {},",
        json_option_float(profit.incremental_contribution)
    );
    let _ = writeln!(
        out,
        "    \"planned_contribution\": {},",
        json_option_float(profit.planned_contribution)
    );
    let _ = writeln!(out, "    \"status\": \"{}\"", escape(profit.status.label()));
    out.push_str("  },\n");

    let _ = writeln!(
        out,
        "  \"verdict\": \"{}\",",
        escape(report.verdict.label())
    );

    out.push_str("  \"scenarios\": [\n");
    for (index, row) in report.scenarios.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(out, "      \"key\": \"{}\",", row.key);
        let _ = writeln!(out, "      \"name\": \"{}\",", escape(row.name));
        let _ = writeln!(
            out,
            "      \"conversion_pct\": {},",
            json_float(row.conversion_pct)
        );
        let _ = writeln!(
            out,
            "      \"visitors_needed\": {},",
            json_option_u64(row.visitors_needed)
        );
        let _ = writeln!(
            out,
            "      \"extra_visitors\": {},",
            json_option_u64(row.extra_visitors)
        );
        let _ = writeln!(
            out,
            "      \"extra_visit_budget\": {},",
            json_option_float(row.extra_visit_budget)
        );
        let _ = writeln!(out, "      \"status\": \"{}\"", escape(row.status.label()));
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

fn csv_option_u64(value: Option<u64>) -> String {
    match value {
        Some(value) => value.to_string(),
        None => String::new(),
    }
}

fn csv_option_decimal(value: Option<f64>, decimals: usize) -> String {
    match value {
        Some(value) => decimal(value, decimals),
        None => String::new(),
    }
}

/// CSV with one row per plan scenario.
pub fn csv(report: &Report) -> String {
    let mut out = String::new();
    let _ = writeln!(
        out,
        "skenario,konversi_persen,pengunjung_dibutuhkan,pengunjung_tambahan,biaya_tambahan,status"
    );
    for row in &report.scenarios {
        let _ = writeln!(
            out,
            "{},{},{},{},{},{}",
            row.key,
            decimal(row.conversion_pct, 2),
            csv_option_u64(row.visitors_needed),
            csv_option_u64(row.extra_visitors),
            csv_option_decimal(row.extra_visit_budget, 0),
            row.status.label()
        );
    }
    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text};
    use crate::funnel::{analyze, Config};

    fn report() -> crate::funnel::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_the_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Target Traffic dan Konversi"));
        assert!(output.contains("Posisi sekarang"));
        assert!(output.contains("Kebutuhan target"));
        assert!(output.contains("Margin dan iklan"));
        assert!(output.contains("Skenario rencana"));
        assert!(output.contains("295 pesanan"));
        assert!(output.contains("16.389 pengunjung"));
        assert!(output.contains("4.389 pengunjung"));
        assert!(output.contains("Rp 1.097.250"));
        assert!(output.contains("Rp 3.402.750"));
        assert!(output.contains("Sedang"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_shows_unavailable_when_visitors_exceed_cap() {
        let mut config = Config::new();
        config.visitors = 1;
        config.conversion_pct = 0.01;
        config.average_order_value = 1;
        config.target_revenue = 1_000_000_000_000;
        let report = analyze(&config).expect("valid config");
        let output = text(&report);
        assert!(output.contains("Tidak tersedia"));
        assert!(output.contains("Tidak mungkin"));
    }

    #[test]
    fn json_contains_expected_fields_and_values() {
        let output = json(&report());
        assert!(output.contains("\"visitors\": 12000"));
        assert!(output.contains("\"conversion_pct\": 1.8"));
        assert!(output.contains("\"revenue\": 18360000"));
        assert!(output.contains("\"orders_needed\": 295"));
        assert!(output.contains("\"visitors_needed\": 16389"));
        assert!(output.contains("\"extra_visitors\": 4389"));
        assert!(output.contains("\"extra_visit_budget\": 1097250"));
        assert!(output.contains("\"max_cost_per_visit\": 459"));
        assert!(output.contains("\"current_contribution\": 2508000"));
        assert!(output.contains("\"planned_contribution\": 3402750"));
        assert!(output.contains("\"verdict\": \"Sedang\""));
        assert!(output.contains("\"recommendation\":"));
    }

    #[test]
    fn json_has_null_when_visitors_cannot_be_estimated() {
        let mut config = Config::new();
        config.visitors = 1;
        config.conversion_pct = 0.01;
        config.average_order_value = 1;
        config.target_revenue = 1_000_000_000_000;
        let report = analyze(&config).expect("valid config");
        let output = json(&report);
        assert!(output.contains("\"visitors_needed\": null"));
        assert!(output.contains("\"incremental_contribution\": null"));
        assert!(output.contains("\"verdict\": \"Tidak mungkin\""));
    }

    #[test]
    fn csv_contains_a_header_and_expected_rows() {
        let output = csv(&report());
        assert!(output.starts_with(
            "skenario,konversi_persen,pengunjung_dibutuhkan,pengunjung_tambahan,biaya_tambahan,status"
        ));
        assert!(output.contains("fokus_pengunjung,1.80,16389,4389,1097250,Sedang"));
        assert!(output.contains("fokus_konversi,2.46,12000,0,0,Sedang"));
        assert!(output.contains("seimbang_25,1.97,15000,3000,750000,Ringan"));
        assert_eq!(output.lines().count(), 4);
    }

    #[test]
    fn csv_leaves_blank_cells_when_visitors_are_unavailable() {
        let mut config = Config::new();
        config.visitors = 1;
        config.conversion_pct = 0.01;
        config.average_order_value = 1;
        config.target_revenue = 1_000_000_000_000;
        let report = analyze(&config).expect("valid config");
        let output = csv(&report);
        assert!(
            output.contains("fokus_pengunjung,0.01,,,Tidak mungkin")
                || output.contains("fokus_pengunjung,0.01,,,,Tidak mungkin")
        );
    }

    #[test]
    fn output_has_no_em_dash_or_en_dash() {
        let report = report();
        for output in [text(&report), json(&report), csv(&report)] {
            assert!(!output.contains('\u{2014}'));
            assert!(!output.contains('\u{2013}'));
        }
    }
}
