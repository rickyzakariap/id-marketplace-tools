//! Text, JSON and CSV writers for a customer value report.

use std::fmt::Write;

use crate::customer::{LadderRow, Report};
use crate::format::{decimal, number, percent, rupiah};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<34}: {value}");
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

fn option_rupiah(value: Option<f64>) -> String {
    match value {
        Some(value) => rupiah(value),
        None => "Tidak ada".to_string(),
    }
}

fn option_pesanan(value: Option<u64>) -> String {
    match value {
        Some(orders) => format!("{} pesanan", number(orders as f64, 0)),
        None => "Tidak tercapai".to_string(),
    }
}

fn ratio_text(value: Option<f64>) -> String {
    match value {
        Some(value) => format!("{} kali", number(value, 2)),
        None => "Tanpa CAC".to_string(),
    }
}

fn ladder_row(row: &LadderRow) -> String {
    let marker = if row.is_active { " *" } else { "" };
    let rate = format!("{}{}", percent(row.repeat_rate_pct), marker);
    let ratio = match row.ratio {
        Some(value) => number(value, 2),
        None => "Tanpa CAC".to_string(),
    };

    format!(
        "{:>13}  {:>15}  {:>16}  {:>15}  {:>10}  {:<7}",
        rate,
        number(row.expected_orders, 2),
        rupiah(row.revenue),
        rupiah(row.clv),
        ratio,
        row.status.label()
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let per_order = &report.per_order;
    let per_customer = &report.per_customer;
    let cohort = &report.cohort;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Nilai Pelanggan Ulang");
    let _ = writeln!(out, "================================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input per pesanan:");
    line(&mut out, "Harga jual rata-rata", rupiah(per_order.price));
    line(&mut out, "HPP per pesanan", rupiah(per_order.cogs));
    line(&mut out, "Biaya platform", percent(config.platform_pct));
    line(
        &mut out,
        "Subsidi ongkir per pesanan",
        rupiah(per_order.shipping),
    );
    line(&mut out, "Kemasan per pesanan", rupiah(per_order.packaging));

    let _ = writeln!(out);
    let _ = writeln!(out, "Margin per pesanan:");
    line(&mut out, "Biaya platform", rupiah(per_order.platform_fee));
    line(
        &mut out,
        "Total biaya variabel",
        rupiah(per_order.total_variable),
    );
    line(&mut out, "Margin per pesanan", rupiah(per_order.margin));
    line(
        &mut out,
        "Margin per pesanan (%)",
        percent(per_order.margin_pct),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Input program pembeli:");
    line(
        &mut out,
        "Pembeli baru per bulan",
        format!("{} pembeli", number(f64::from(config.new_customers), 0)),
    );
    line(
        &mut out,
        "Tingkat pembelian ulang",
        percent(config.repeat_rate_pct),
    );
    line(
        &mut out,
        "Pesanan ulang per pembeli ulang",
        format!("{} pesanan", number(config.repeat_orders, 2)),
    );
    line(
        &mut out,
        "Belanja iklan per bulan",
        rupiah(cohort.ads_spend),
    );
    line(
        &mut out,
        "Target rasio CLV/CAC",
        format!("{} kali", number(config.target_ratio, 2)),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Nilai per pembeli baru:");
    line(
        &mut out,
        "Pesanan yang diharapkan",
        format!("{} pesanan", number(per_customer.expected_orders, 2)),
    );
    line(
        &mut out,
        "Omzet seumur pelanggan",
        rupiah(per_customer.revenue),
    );
    line(
        &mut out,
        "Margin seumur pelanggan (CLV)",
        rupiah(per_customer.clv),
    );
    line(
        &mut out,
        "Biaya akuisisi per pembeli (CAC)",
        option_rupiah(per_customer.cac),
    );
    line(
        &mut out,
        "Laba pembeli pertama",
        option_rupiah(per_customer.first_order_profit),
    );
    line(
        &mut out,
        "Nilai bersih per pembeli",
        option_rupiah(per_customer.net_value),
    );
    line(&mut out, "Rasio CLV/CAC", ratio_text(per_customer.ratio));
    line(
        &mut out,
        "Pesanan untuk balik modal",
        option_pesanan(per_customer.payback_orders),
    );
    line(
        &mut out,
        "Batas CAC pada target",
        rupiah(per_customer.max_cac),
    );
    line(
        &mut out,
        "Tingkat ulang minimum",
        match per_customer.min_repeat_rate_pct {
            Some(value) => percent(value),
            None => "Tidak tercapai".to_string(),
        },
    );
    line(&mut out, "Status", report.status.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Ekonomi satu kohort pembeli baru:");
    line(
        &mut out,
        "Pembeli baru",
        format!("{} pembeli", number(cohort.new_customers as f64, 0)),
    );
    line(
        &mut out,
        "Total pesanan diharapkan",
        format!("{} pesanan", number(cohort.expected_orders, 0)),
    );
    line(&mut out, "Omzet seumur kohort", rupiah(cohort.revenue));
    line(&mut out, "Margin seumur kohort", rupiah(cohort.margin));
    line(&mut out, "Belanja iklan", rupiah(cohort.ads_spend));
    line(&mut out, "Laba bersih kohort", rupiah(cohort.net_value));
    line(
        &mut out,
        "Anggaran iklan maksimum",
        rupiah(cohort.affordable_ads),
    );
    line(
        &mut out,
        "Kelebihan anggaran iklan",
        rupiah(cohort.ads_over_budget),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario tingkat pembelian ulang:");
    let _ = writeln!(
        out,
        "{}",
        format!(
            "{:>13}  {:>15}  {:>16}  {:>15}  {:>10}  {:<7}",
            "Tingkat ulang", "Pesanan/pembeli", "Omzet/pembeli", "CLV", "Rasio", "Status"
        )
        .trim_end()
    );
    for row in &report.ladder {
        let _ = writeln!(out, "{}", ladder_row(row).trim_end());
    }
    let _ = writeln!(out, "* = tingkat pembelian ulang saat ini");

    let _ = writeln!(out);
    let _ = writeln!(out, "Rekomendasi:");
    for text_line in wrap(&report.recommendation, 78) {
        let _ = writeln!(out, "{text_line}");
    }

    out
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

fn json_option_orders(value: Option<u64>) -> String {
    match value {
        Some(orders) => orders.to_string(),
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
    let per_order = &report.per_order;
    let per_customer = &report.per_customer;
    let cohort = &report.cohort;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(out, "    \"new_customers\": {},", config.new_customers);
    let _ = writeln!(
        out,
        "    \"repeat_rate_pct\": {},",
        json_float(config.repeat_rate_pct)
    );
    let _ = writeln!(
        out,
        "    \"repeat_orders\": {},",
        json_float(config.repeat_orders)
    );
    let _ = writeln!(out, "    \"price\": {},", config.price);
    let _ = writeln!(out, "    \"cogs\": {},", config.cogs);
    let _ = writeln!(
        out,
        "    \"platform_pct\": {},",
        json_float(config.platform_pct)
    );
    let _ = writeln!(
        out,
        "    \"shipping_subsidy\": {},",
        config.shipping_subsidy
    );
    let _ = writeln!(out, "    \"packaging\": {},", config.packaging);
    let _ = writeln!(out, "    \"ads_spend\": {},", config.ads_spend);
    let _ = writeln!(
        out,
        "    \"target_ratio\": {}",
        json_float(config.target_ratio)
    );
    out.push_str("  },\n");

    out.push_str("  \"per_order\": {\n");
    let _ = writeln!(out, "    \"price\": {},", json_float(per_order.price));
    let _ = writeln!(out, "    \"cogs\": {},", json_float(per_order.cogs));
    let _ = writeln!(
        out,
        "    \"platform_fee\": {},",
        json_float(per_order.platform_fee)
    );
    let _ = writeln!(out, "    \"shipping\": {},", json_float(per_order.shipping));
    let _ = writeln!(
        out,
        "    \"packaging\": {},",
        json_float(per_order.packaging)
    );
    let _ = writeln!(
        out,
        "    \"total_variable\": {},",
        json_float(per_order.total_variable)
    );
    let _ = writeln!(out, "    \"margin\": {},", json_float(per_order.margin));
    let _ = writeln!(
        out,
        "    \"margin_pct\": {}",
        json_float(per_order.margin_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"per_customer\": {\n");
    let _ = writeln!(
        out,
        "    \"expected_orders\": {},",
        json_float(per_customer.expected_orders)
    );
    let _ = writeln!(
        out,
        "    \"revenue\": {},",
        json_float(per_customer.revenue)
    );
    let _ = writeln!(out, "    \"clv\": {},", json_float(per_customer.clv));
    let _ = writeln!(out, "    \"cac\": {},", json_option_float(per_customer.cac));
    let _ = writeln!(
        out,
        "    \"first_order_profit\": {},",
        json_option_float(per_customer.first_order_profit)
    );
    let _ = writeln!(
        out,
        "    \"net_value\": {},",
        json_option_float(per_customer.net_value)
    );
    let _ = writeln!(
        out,
        "    \"ratio\": {},",
        json_option_float(per_customer.ratio)
    );
    let _ = writeln!(
        out,
        "    \"payback_orders\": {},",
        json_option_orders(per_customer.payback_orders)
    );
    let _ = writeln!(
        out,
        "    \"max_cac\": {},",
        json_float(per_customer.max_cac)
    );
    let _ = writeln!(
        out,
        "    \"min_repeat_rate_pct\": {}",
        json_option_float(per_customer.min_repeat_rate_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"cohort\": {\n");
    let _ = writeln!(out, "    \"new_customers\": {},", cohort.new_customers);
    let _ = writeln!(
        out,
        "    \"expected_orders\": {},",
        json_float(cohort.expected_orders)
    );
    let _ = writeln!(out, "    \"revenue\": {},", json_float(cohort.revenue));
    let _ = writeln!(out, "    \"margin\": {},", json_float(cohort.margin));
    let _ = writeln!(out, "    \"ads_spend\": {},", json_float(cohort.ads_spend));
    let _ = writeln!(out, "    \"net_value\": {},", json_float(cohort.net_value));
    let _ = writeln!(
        out,
        "    \"affordable_ads\": {},",
        json_float(cohort.affordable_ads)
    );
    let _ = writeln!(
        out,
        "    \"ads_over_budget\": {}",
        json_float(cohort.ads_over_budget)
    );
    out.push_str("  },\n");

    let _ = writeln!(out, "  \"status\": \"{}\",", report.status.label());

    out.push_str("  \"ladder\": [\n");
    for (index, row) in report.ladder.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(
            out,
            "      \"repeat_rate_pct\": {},",
            json_float(row.repeat_rate_pct)
        );
        let _ = writeln!(
            out,
            "      \"expected_orders\": {},",
            json_float(row.expected_orders)
        );
        let _ = writeln!(out, "      \"revenue\": {},", json_float(row.revenue));
        let _ = writeln!(out, "      \"clv\": {},", json_float(row.clv));
        let _ = writeln!(out, "      \"ratio\": {},", json_option_float(row.ratio));
        let _ = writeln!(out, "      \"status\": \"{}\",", row.status.label());
        let _ = writeln!(out, "      \"is_active\": {}", row.is_active);
        if index + 1 < report.ladder.len() {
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

/// CSV with one summary row and one row per repeat rate scenario.
pub fn csv(report: &Report) -> String {
    let per_customer = &report.per_customer;
    let mut out = String::new();

    let _ = writeln!(
        out,
        "jenis,tingkat_ulang_persen,pesanan_per_pembeli,omzet_per_pembeli,\
         margin_per_pembeli,cac,rasio_clv_cac,status"
    );
    let _ = writeln!(
        out,
        "ringkasan,{},{},{},{},{},{},{}",
        decimal(report.config.repeat_rate_pct, 2),
        decimal(per_customer.expected_orders, 2),
        decimal(per_customer.revenue, 0),
        decimal(per_customer.clv, 0),
        per_customer
            .cac
            .map(|value| decimal(value, 0))
            .unwrap_or_default(),
        per_customer
            .ratio
            .map(|value| decimal(value, 6))
            .unwrap_or_default(),
        report.status.label()
    );

    for row in &report.ladder {
        let _ = writeln!(
            out,
            "skenario,{},{},{},{},{},{},{}",
            decimal(row.repeat_rate_pct, 2),
            decimal(row.expected_orders, 2),
            decimal(row.revenue, 0),
            decimal(row.clv, 0),
            report
                .per_customer
                .cac
                .map(|value| decimal(value, 0))
                .unwrap_or_default(),
            row.ratio.map(|value| decimal(value, 6)).unwrap_or_default(),
            row.status.label()
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text, wrap};
    use crate::customer::{analyze, Config};

    fn report() -> crate::customer::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Nilai Pelanggan Ulang"));
        assert!(output.contains("Margin per pesanan"));
        assert!(output.contains("Input program pembeli"));
        assert!(output.contains("Nilai per pembeli baru"));
        assert!(output.contains("Ekonomi satu kohort pembeli baru"));
        assert!(output.contains("Rp 33.900"));
        assert!(output.contains("Rp 54.240"));
        assert!(output.contains("Rp 22.500"));
        assert!(output.contains("2,41 kali"));
        assert!(output.contains("Rp 18.080"));
        assert!(output.contains("49,56%"));
        assert!(output.contains("Rp 3.616.000"));
        assert!(output.contains("Tipis"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_ladder_marks_the_current_rate() {
        let output = text(&report());
        assert!(output.contains("* = tingkat pembelian ulang saat ini"));
        assert!(output.contains("30,00% *"));
    }

    #[test]
    fn user_facing_output_has_no_dash_characters() {
        let output = text(&report());
        assert!(!output.contains('\u{2014}'));
        assert!(!output.contains('\u{2013}'));
        let machine = json(&report());
        assert!(!machine.contains('\u{2014}'));
        assert!(!machine.contains('\u{2013}'));
        let table = csv(&report());
        assert!(!table.contains('\u{2014}'));
        assert!(!table.contains('\u{2013}'));
    }

    #[test]
    fn json_contains_config_value_and_cohort_sections() {
        let output = json(&report());
        assert!(output.starts_with('{'));
        assert!(output.trim_end().ends_with('}'));
        assert!(output.contains("\"new_customers\": 200"));
        assert!(output.contains("\"repeat_rate_pct\": 30"));
        assert!(output.contains("\"margin\": 33900"));
        assert!(output.contains("\"expected_orders\": 1.6"));
        assert!(output.contains("\"clv\": 54240"));
        assert!(output.contains("\"cac\": 22500"));
        assert!(output.contains("\"ratio\": 2.410667"));
        assert!(output.contains("\"payback_orders\": 1"));
        assert!(output.contains("\"max_cac\": 18080"));
        assert!(output.contains("\"net_value\": 6348000"));
        assert!(output.contains("\"status\": \"Tipis\""));
        assert!(output.contains("\"ladder\": ["));
        assert!(output.contains("\"is_active\": true"));
    }

    #[test]
    fn json_writes_null_for_missing_acquisition_cost() {
        let mut config = Config::new();
        config.ads_spend = 0;
        let output = json(&analyze(&config).expect("zero ads should be valid"));
        assert!(output.contains("\"cac\": null"));
        assert!(output.contains("\"ratio\": null"));
        assert!(output.contains("\"first_order_profit\": null"));
        assert!(output.contains("\"net_value\": null"));
        assert!(output.contains("\"status\": \"Sehat\""));
    }

    #[test]
    fn csv_has_header_summary_and_scenario_rows() {
        let output = csv(&report());
        let lines: Vec<&str> = output.lines().collect();
        assert_eq!(lines.len(), 8);
        assert!(lines[0].starts_with("jenis,tingkat_ulang_persen"));
        assert!(lines[1].starts_with("ringkasan,30.00,1.60,192000,54240,22500,2.410667,Tipis"));
        assert!(lines[2].starts_with("skenario,10.00,1.20,144000,40680,22500,1.808000,Tipis"));
        assert!(lines[7].starts_with("skenario,60.00,2.20,264000,74580,22500,3.314667,Sehat"));
    }

    #[test]
    fn csv_leaves_acquisition_columns_empty_without_ads() {
        let mut config = Config::new();
        config.ads_spend = 0;
        let output = csv(&analyze(&config).expect("zero ads should be valid"));
        assert!(output.contains("ringkasan,30.00,1.60,192000,54240,,,"));
    }

    #[test]
    fn wrap_keeps_words_and_respects_width() {
        let lines = wrap("Target rasio belum tercapai pada anggaran saat ini.", 20);
        assert!(lines.iter().all(|line| line.len() <= 20));
        assert_eq!(
            lines.join(" "),
            "Target rasio belum tercapai pada anggaran saat ini."
        );
    }
}
