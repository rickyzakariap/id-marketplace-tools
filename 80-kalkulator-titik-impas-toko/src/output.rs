//! Text, JSON and CSV writers for a break-even report.

use std::fmt::Write;

use crate::breakeven::{Current, Report, VolumeRow};
use crate::format::{decimal, number, percent, rupiah};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<36}: {value}");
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
        None => "Tidak tercapai".to_string(),
    }
}

fn option_orders(value: Option<u64>) -> String {
    match value {
        Some(orders) => format!("{} pesanan", number(orders as f64, 0)),
        None => "Tidak tercapai".to_string(),
    }
}

fn ladder_row(row: &VolumeRow) -> String {
    let marker = if row.is_active { " *" } else { "" };
    let orders = format!("{}{}", number(row.orders as f64, 0), marker);

    format!(
        "{:>11}  {:>12}  {:>15}  {:>14}  {:>16}  {:<7}",
        orders,
        number(row.per_day as f64, 0),
        rupiah(row.revenue),
        rupiah(row.contribution),
        rupiah(row.profit),
        row.status.label()
    )
}

fn current_lines(out: &mut String, current: &Current) {
    line(
        out,
        "Pesanan per bulan",
        format!("{} pesanan", number(current.monthly_orders as f64, 0)),
    );
    line(out, "Omzet", rupiah(current.revenue));
    line(out, "Total kontribusi", rupiah(current.contribution_total));
    line(out, "Laba setelah biaya tetap", rupiah(current.profit));
    line(
        out,
        "Cakupan biaya tetap",
        match current.coverage_pct {
            Some(value) => percent(value),
            None => "Tidak berlaku".to_string(),
        },
    );
    line(out, "Status", current.status.label());
    line(
        out,
        "Kurang pesanan untuk impas",
        option_orders(current.orders_to_break_even),
    );
    line(
        out,
        "Kurang pesanan untuk target",
        option_orders(current.orders_to_target),
    );
    line(
        out,
        "Harga minimum untuk target",
        option_rupiah(current.required_price),
    );
    line(
        out,
        "Biaya tetap maksimum untuk impas",
        option_rupiah(current.max_fixed_for_break_even),
    );
    line(
        out,
        "Biaya tetap maksimum untuk target",
        option_rupiah(current.max_fixed_for_target),
    );
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let per_order = &report.per_order;
    let breakeven = &report.breakeven;
    let current = &report.current;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Titik Impas Toko");
    let _ = writeln!(out, "===========================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input biaya tetap bulanan:");
    for item in &report.fixed_items {
        line(&mut out, item.label, rupiah(item.amount));
    }
    line(&mut out, "Total biaya tetap", rupiah(breakeven.fixed_cost));

    let _ = writeln!(out);
    let _ = writeln!(out, "Input penjualan:");
    line(
        &mut out,
        "Harga jual rata-rata",
        rupiah(config.price as f64),
    );
    line(&mut out, "HPP rata-rata", rupiah(config.cogs as f64));
    line(&mut out, "Biaya platform", percent(config.platform_pct));
    line(&mut out, "Biaya iklan", percent(config.ads_pct));
    line(
        &mut out,
        "Ongkir ditanggung seller",
        rupiah(config.seller_shipping as f64),
    );
    line(
        &mut out,
        "Kemasan per pesanan",
        rupiah(config.packaging as f64),
    );
    line(
        &mut out,
        "Target laba bulanan",
        rupiah(config.target_profit as f64),
    );
    line(
        &mut out,
        "Hari operasional per bulan",
        format!("{} hari", config.operating_days),
    );
    line(
        &mut out,
        "Pesanan saat ini",
        format!("{} pesanan", number(config.monthly_orders as f64, 0)),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Kontribusi per pesanan:");
    line(&mut out, "Harga jual", rupiah(per_order.price));
    line(&mut out, "Biaya platform", rupiah(per_order.platform_fee));
    line(&mut out, "Biaya iklan", rupiah(per_order.ads_cost));
    line(&mut out, "HPP", rupiah(per_order.cogs));
    line(&mut out, "Ongkir", rupiah(per_order.shipping));
    line(&mut out, "Kemasan", rupiah(per_order.packaging));
    line(
        &mut out,
        "Total biaya variabel",
        rupiah(per_order.total_variable),
    );
    line(
        &mut out,
        "Kontribusi per pesanan",
        rupiah(per_order.contribution),
    );
    line(
        &mut out,
        "Margin kontribusi",
        percent(per_order.contribution_margin_pct),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Titik impas:");
    line(
        &mut out,
        "Biaya tetap per bulan",
        rupiah(breakeven.fixed_cost),
    );
    line(
        &mut out,
        "Pesanan impas",
        option_orders(breakeven.break_even_orders),
    );
    line(
        &mut out,
        "Omzet impas",
        option_rupiah(breakeven.break_even_revenue),
    );
    line(
        &mut out,
        "Pesanan impas per hari",
        option_orders(breakeven.break_even_per_day),
    );
    line(
        &mut out,
        "Pesanan untuk target",
        option_orders(breakeven.target_orders),
    );
    line(
        &mut out,
        "Omzet untuk target",
        option_rupiah(breakeven.target_revenue),
    );
    line(
        &mut out,
        "Pesanan target per hari",
        option_orders(breakeven.target_per_day),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Posisi saat ini:");
    current_lines(&mut out, current);

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario volume:");
    let _ = writeln!(
        out,
        "{}",
        format!(
            "{:>11}  {:>12}  {:>15}  {:>14}  {:>16}  {:<7}",
            "Pesanan/bln", "Pesanan/hari", "Omzet", "Kontribusi", "Laba", "Status"
        )
        .trim_end()
    );
    for row in &report.volume_ladder {
        let _ = writeln!(out, "{}", ladder_row(row).trim_end());
    }
    let _ = writeln!(out, "* = volume saat ini");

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
    let breakeven = &report.breakeven;
    let current = &report.current;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(out, "    \"rent\": {},", config.rent);
    let _ = writeln!(out, "    \"team\": {},", config.team);
    let _ = writeln!(out, "    \"utilities\": {},", config.utilities);
    let _ = writeln!(out, "    \"tools\": {},", config.tools);
    let _ = writeln!(out, "    \"other_fixed\": {},", config.other_fixed);
    let _ = writeln!(out, "    \"price\": {},", config.price);
    let _ = writeln!(out, "    \"cogs\": {},", config.cogs);
    let _ = writeln!(
        out,
        "    \"platform_pct\": {},",
        json_float(config.platform_pct)
    );
    let _ = writeln!(out, "    \"ads_pct\": {},", json_float(config.ads_pct));
    let _ = writeln!(out, "    \"seller_shipping\": {},", config.seller_shipping);
    let _ = writeln!(out, "    \"packaging\": {},", config.packaging);
    let _ = writeln!(out, "    \"target_profit\": {},", config.target_profit);
    let _ = writeln!(out, "    \"operating_days\": {},", config.operating_days);
    let _ = writeln!(out, "    \"monthly_orders\": {}", config.monthly_orders);
    out.push_str("  },\n");

    out.push_str("  \"per_order\": {\n");
    let _ = writeln!(out, "    \"price\": {},", json_float(per_order.price));
    let _ = writeln!(out, "    \"cogs\": {},", json_float(per_order.cogs));
    let _ = writeln!(
        out,
        "    \"platform_fee\": {},",
        json_float(per_order.platform_fee)
    );
    let _ = writeln!(out, "    \"ads_cost\": {},", json_float(per_order.ads_cost));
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
    let _ = writeln!(
        out,
        "    \"contribution\": {},",
        json_float(per_order.contribution)
    );
    let _ = writeln!(
        out,
        "    \"contribution_margin_pct\": {}",
        json_float(per_order.contribution_margin_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"breakeven\": {\n");
    let _ = writeln!(
        out,
        "    \"fixed_cost\": {},",
        json_float(breakeven.fixed_cost)
    );
    let _ = writeln!(
        out,
        "    \"break_even_orders\": {},",
        json_option_orders(breakeven.break_even_orders)
    );
    let _ = writeln!(
        out,
        "    \"break_even_revenue\": {},",
        json_option_float(breakeven.break_even_revenue)
    );
    let _ = writeln!(
        out,
        "    \"break_even_per_day\": {},",
        json_option_orders(breakeven.break_even_per_day)
    );
    let _ = writeln!(
        out,
        "    \"target_orders\": {},",
        json_option_orders(breakeven.target_orders)
    );
    let _ = writeln!(
        out,
        "    \"target_revenue\": {},",
        json_option_float(breakeven.target_revenue)
    );
    let _ = writeln!(
        out,
        "    \"target_per_day\": {}",
        json_option_orders(breakeven.target_per_day)
    );
    out.push_str("  },\n");

    out.push_str("  \"current\": {\n");
    let _ = writeln!(out, "    \"monthly_orders\": {},", current.monthly_orders);
    let _ = writeln!(out, "    \"revenue\": {},", json_float(current.revenue));
    let _ = writeln!(
        out,
        "    \"contribution_total\": {},",
        json_float(current.contribution_total)
    );
    let _ = writeln!(
        out,
        "    \"fixed_cost\": {},",
        json_float(current.fixed_cost)
    );
    let _ = writeln!(out, "    \"profit\": {},", json_float(current.profit));
    let _ = writeln!(
        out,
        "    \"coverage_pct\": {},",
        json_option_float(current.coverage_pct)
    );
    let _ = writeln!(out, "    \"status\": \"{}\",", current.status.label());
    let _ = writeln!(
        out,
        "    \"orders_to_break_even\": {},",
        json_option_orders(current.orders_to_break_even)
    );
    let _ = writeln!(
        out,
        "    \"orders_to_target\": {},",
        json_option_orders(current.orders_to_target)
    );
    let _ = writeln!(
        out,
        "    \"required_price\": {},",
        json_option_float(current.required_price)
    );
    let _ = writeln!(
        out,
        "    \"max_fixed_for_target\": {},",
        json_option_float(current.max_fixed_for_target)
    );
    let _ = writeln!(
        out,
        "    \"max_fixed_for_break_even\": {}",
        json_option_float(current.max_fixed_for_break_even)
    );
    out.push_str("  },\n");

    out.push_str("  \"volume_ladder\": [\n");
    for (index, row) in report.volume_ladder.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(out, "      \"orders\": {},", row.orders);
        let _ = writeln!(out, "      \"per_day\": {},", row.per_day);
        let _ = writeln!(out, "      \"revenue\": {},", json_float(row.revenue));
        let _ = writeln!(
            out,
            "      \"contribution\": {},",
            json_float(row.contribution)
        );
        let _ = writeln!(out, "      \"profit\": {},", json_float(row.profit));
        let _ = writeln!(out, "      \"status\": \"{}\",", row.status.label());
        let _ = writeln!(out, "      \"is_active\": {}", row.is_active);
        if index + 1 < report.volume_ladder.len() {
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

/// CSV with one summary row and one row per volume scenario.
pub fn csv(report: &Report) -> String {
    let current = &report.current;
    let mut out = String::new();

    let _ = writeln!(
        out,
        "jenis,pesanan_bulanan,pesanan_per_hari,omzet,kontribusi,laba,status"
    );
    let _ = writeln!(
        out,
        "ringkasan,{},{},{},{},{},{}",
        current.monthly_orders,
        current
            .monthly_orders
            .div_ceil(u64::from(report.config.operating_days)),
        decimal(current.revenue, 0),
        decimal(current.contribution_total, 0),
        decimal(current.profit, 0),
        current.status.label()
    );

    for row in &report.volume_ladder {
        let _ = writeln!(
            out,
            "volume,{},{},{},{},{},{}",
            row.orders,
            row.per_day,
            decimal(row.revenue, 0),
            decimal(row.contribution, 0),
            decimal(row.profit, 0),
            row.status.label()
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text, wrap};
    use crate::breakeven::{analyze, Config};

    fn report() -> crate::breakeven::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Titik Impas Toko"));
        assert!(output.contains("Input biaya tetap bulanan"));
        assert!(output.contains("Kontribusi per pesanan"));
        assert!(output.contains("Titik impas"));
        assert!(output.contains("Posisi saat ini"));
        assert!(output.contains("Rp 29.900"));
        assert!(output.contains("184 pesanan"));
        assert!(output.contains("Rp 22.080.000"));
        assert!(output.contains("519 pesanan"));
        assert!(output.contains("-Rp 1.015.000"));
        assert!(output.contains("81,55%"));
        assert!(output.contains("Rp 204.407"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_ladder_marks_the_current_volume() {
        let output = text(&report());
        assert!(output.contains("* = volume saat ini"));
        assert!(output.contains("150 *"));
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
    fn json_contains_config_breakeven_current_and_ladder() {
        let output = json(&report());
        assert!(output.starts_with('{'));
        assert!(output.trim_end().ends_with('}'));
        assert!(output.contains("\"price\": 120000"));
        assert!(output.contains("\"contribution\": 29900"));
        assert!(output.contains("\"break_even_orders\": 184"));
        assert!(output.contains("\"target_orders\": 519"));
        assert!(output.contains("\"profit\": -1015000"));
        assert!(output.contains("\"required_price\": 204407"));
        assert!(output.contains("\"status\": \"Rugi\""));
        assert!(output.contains("\"volume_ladder\": ["));
        assert!(output.contains("\"is_active\": true"));
    }

    #[test]
    fn json_writes_null_for_unreachable_targets() {
        let mut config = Config::new();
        config.cogs = 200_000;
        let output = json(&analyze(&config).expect("high cogs should be valid"));
        assert!(output.contains("\"break_even_orders\": null"));
        assert!(output.contains("\"target_orders\": null"));
        assert!(output.contains("\"max_fixed_for_break_even\": null"));
    }

    #[test]
    fn csv_has_header_summary_and_volume_rows() {
        let output = csv(&report());
        let lines: Vec<&str> = output.lines().collect();
        assert_eq!(lines.len(), 8);
        assert!(lines[0].starts_with("jenis,pesanan_bulanan"));
        assert!(lines[1].starts_with("ringkasan,150,6,18000000,4485000,-1015000,Rugi"));
        assert!(lines[2].starts_with("volume,50,2,6000000,1495000,-4005000,Rugi"));
        assert!(lines[7].starts_with("volume,300,12,36000000,8970000,3470000,Tipis"));
    }

    #[test]
    fn wrap_keeps_words_and_respects_width() {
        let lines = wrap("Target laba belum tercapai pada volume saat ini.", 20);
        assert!(lines.iter().all(|line| line.len() <= 20));
        assert_eq!(
            lines.join(" "),
            "Target laba belum tercapai pada volume saat ini."
        );
    }
}
