//! Text, JSON and CSV writers for an affiliate report.

use std::fmt::Write;

use crate::affiliate::{CommissionRow, Report};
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
        None => "Tidak tercapai".to_string(),
    }
}

fn option_percent(value: Option<f64>) -> String {
    match value {
        Some(value) => percent(value),
        None => "Tidak tercapai".to_string(),
    }
}

fn option_orders(value: Option<u64>) -> String {
    match value {
        Some(orders) => format!("{} pesanan", number(orders as f64, 0)),
        None => "Tidak tercapai".to_string(),
    }
}

fn ladder_row(row: &CommissionRow) -> String {
    let marker = if row.is_active { " *" } else { "" };
    let rate = format!("{}{}", percent(row.rate_pct), marker);
    let break_even = match row.break_even_orders_per_creator {
        Some(orders) => number(orders as f64, 0),
        None => "-".to_string(),
    };

    format!(
        "{:>10}  {:>15}  {:>14}  {:>8}  {:<7}  {:>13}",
        rate,
        rupiah(row.commission),
        rupiah(row.net_profit),
        percent(row.margin_pct),
        row.status.label(),
        break_even
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let per_order = &report.per_order;
    let limits = &report.limits;
    let program = &report.program;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Komisi Afiliasi");
    let _ = writeln!(out, "===========================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(&mut out, "Harga jual", rupiah(config.price as f64));
    line(&mut out, "HPP per pesanan", rupiah(config.cogs as f64));
    line(&mut out, "Biaya platform", percent(config.platform_pct));
    line(&mut out, "Komisi afiliasi", percent(config.affiliate_pct));
    line(
        &mut out,
        "Biaya layanan afiliasi",
        percent(config.service_pct),
    );
    line(
        &mut out,
        "Subsidi ongkir",
        rupiah(config.seller_shipping as f64),
    );
    line(
        &mut out,
        "Kemasan per pesanan",
        rupiah(config.packaging as f64),
    );
    line(&mut out, "Tingkat retur", percent(config.return_pct));
    line(
        &mut out,
        "Biaya retur per kejadian",
        rupiah(config.return_cost as f64),
    );
    line(&mut out, "Target margin", percent(config.target_margin_pct));
    line(
        &mut out,
        "Jumlah kreator",
        format!("{} orang", config.creators),
    );
    line(
        &mut out,
        "Biaya sampel per kreator",
        rupiah(config.sample_cost as f64),
    );
    line(
        &mut out,
        "Pesanan per kreator",
        format!("{} pesanan", config.orders_per_creator),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Ekonomi per pesanan:");
    line(
        &mut out,
        "Pendapatan bersih setelah retur",
        rupiah(per_order.net_revenue),
    );
    line(&mut out, "Biaya platform", rupiah(per_order.platform_fee));
    line(
        &mut out,
        "Komisi afiliasi",
        rupiah(per_order.affiliate_commission),
    );
    line(
        &mut out,
        "Biaya layanan afiliasi",
        rupiah(per_order.service_fee),
    );
    line(&mut out, "HPP", rupiah(per_order.cogs));
    line(&mut out, "Kemasan", rupiah(per_order.packaging));
    line(&mut out, "Subsidi ongkir", rupiah(per_order.shipping));
    line(
        &mut out,
        "Biaya retur diperkirakan",
        rupiah(per_order.expected_return_cost),
    );
    line(&mut out, "Total biaya", rupiah(per_order.total_cost));
    line(
        &mut out,
        "Laba bersih per pesanan",
        rupiah(per_order.net_profit),
    );
    line(
        &mut out,
        "Margin terhadap harga jual",
        percent(per_order.margin_pct),
    );
    line(&mut out, "Status", per_order.status.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Batas komisi:");
    line(&mut out, "Komisi saat ini", percent(config.affiliate_pct));
    line(
        &mut out,
        "Komisi maksimum di target",
        option_percent(limits.max_at_target_pct),
    );
    line(
        &mut out,
        "Komisi impas",
        option_percent(limits.break_even_pct),
    );
    line(
        &mut out,
        "Harga minimum di target",
        option_rupiah(limits.required_price),
    );
    line(
        &mut out,
        "HPP maksimum di target",
        option_rupiah(limits.max_cogs),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Program kreator:");
    line(
        &mut out,
        "Jumlah kreator",
        format!("{} orang", config.creators),
    );
    line(
        &mut out,
        "Total pesanan",
        format!("{} pesanan", number(program.total_orders as f64, 0)),
    );
    line(&mut out, "Total biaya sampel", rupiah(program.sample_total));
    line(
        &mut out,
        "Laba per kreator",
        rupiah(program.net_per_creator),
    );
    line(&mut out, "Laba program", rupiah(program.profit));
    line(
        &mut out,
        "ROI program",
        match program.roi_pct {
            Some(value) => percent(value),
            None => "Tidak berlaku".to_string(),
        },
    );
    line(
        &mut out,
        "Biaya sampel per pesanan",
        rupiah(program.cost_per_order),
    );
    line(
        &mut out,
        "Pesanan impas per kreator",
        option_orders(program.break_even_orders_per_creator),
    );
    line(&mut out, "Status program", program.status.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Komisi dan margin:");
    let _ = writeln!(
        out,
        "{:>10}  {:>15}  {:>14}  {:>8}  {:<7}  {:>13}",
        "Komisi", "Komisi/pesanan", "Laba/pesanan", "Margin", "Status", "Impas/kreator"
    );
    for row in &report.commission_ladder {
        let _ = writeln!(out, "{}", ladder_row(row));
    }
    let _ = writeln!(out, "* = komisi yang diuji");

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

fn json_option(value: Option<f64>) -> String {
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
    let per_order = &report.per_order;
    let limits = &report.limits;
    let program = &report.program;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(out, "    \"price\": {},", config.price);
    let _ = writeln!(out, "    \"cogs\": {},", config.cogs);
    let _ = writeln!(
        out,
        "    \"platform_pct\": {},",
        json_float(config.platform_pct)
    );
    let _ = writeln!(
        out,
        "    \"affiliate_pct\": {},",
        json_float(config.affiliate_pct)
    );
    let _ = writeln!(
        out,
        "    \"service_pct\": {},",
        json_float(config.service_pct)
    );
    let _ = writeln!(out, "    \"seller_shipping\": {},", config.seller_shipping);
    let _ = writeln!(out, "    \"packaging\": {},", config.packaging);
    let _ = writeln!(
        out,
        "    \"return_pct\": {},",
        json_float(config.return_pct)
    );
    let _ = writeln!(out, "    \"return_cost\": {},", config.return_cost);
    let _ = writeln!(
        out,
        "    \"target_margin_pct\": {},",
        json_float(config.target_margin_pct)
    );
    let _ = writeln!(out, "    \"creators\": {},", config.creators);
    let _ = writeln!(out, "    \"sample_cost\": {},", config.sample_cost);
    let _ = writeln!(
        out,
        "    \"orders_per_creator\": {}",
        config.orders_per_creator
    );
    out.push_str("  },\n");

    out.push_str("  \"per_order\": {\n");
    let _ = writeln!(
        out,
        "    \"net_revenue\": {},",
        json_float(per_order.net_revenue)
    );
    let _ = writeln!(
        out,
        "    \"platform_fee\": {},",
        json_float(per_order.platform_fee)
    );
    let _ = writeln!(
        out,
        "    \"affiliate_commission\": {},",
        json_float(per_order.affiliate_commission)
    );
    let _ = writeln!(
        out,
        "    \"service_fee\": {},",
        json_float(per_order.service_fee)
    );
    let _ = writeln!(out, "    \"cogs\": {},", json_float(per_order.cogs));
    let _ = writeln!(
        out,
        "    \"packaging\": {},",
        json_float(per_order.packaging)
    );
    let _ = writeln!(out, "    \"shipping\": {},", json_float(per_order.shipping));
    let _ = writeln!(
        out,
        "    \"expected_return_cost\": {},",
        json_float(per_order.expected_return_cost)
    );
    let _ = writeln!(
        out,
        "    \"total_cost\": {},",
        json_float(per_order.total_cost)
    );
    let _ = writeln!(
        out,
        "    \"net_profit\": {},",
        json_float(per_order.net_profit)
    );
    let _ = writeln!(
        out,
        "    \"margin_pct\": {},",
        json_float(per_order.margin_pct)
    );
    let _ = writeln!(out, "    \"status\": \"{}\"", per_order.status.label());
    out.push_str("  },\n");

    out.push_str("  \"limits\": {\n");
    let _ = writeln!(
        out,
        "    \"max_at_target_pct\": {},",
        json_option(limits.max_at_target_pct)
    );
    let _ = writeln!(
        out,
        "    \"break_even_pct\": {},",
        json_option(limits.break_even_pct)
    );
    let _ = writeln!(
        out,
        "    \"required_price\": {},",
        json_option(limits.required_price)
    );
    let _ = writeln!(out, "    \"max_cogs\": {}", json_option(limits.max_cogs));
    out.push_str("  },\n");

    out.push_str("  \"program\": {\n");
    let _ = writeln!(out, "    \"total_orders\": {},", program.total_orders);
    let _ = writeln!(
        out,
        "    \"sample_total\": {},",
        json_float(program.sample_total)
    );
    let _ = writeln!(
        out,
        "    \"net_per_creator\": {},",
        json_float(program.net_per_creator)
    );
    let _ = writeln!(out, "    \"profit\": {},", json_float(program.profit));
    let _ = writeln!(out, "    \"roi_pct\": {},", json_option(program.roi_pct));
    let _ = writeln!(
        out,
        "    \"cost_per_order\": {},",
        json_float(program.cost_per_order)
    );
    match program.break_even_orders_per_creator {
        Some(orders) => {
            let _ = writeln!(out, "    \"break_even_orders_per_creator\": {orders},");
        }
        None => out.push_str("    \"break_even_orders_per_creator\": null,\n"),
    }
    let _ = writeln!(out, "    \"status\": \"{}\"", program.status.label());
    out.push_str("  },\n");

    out.push_str("  \"commission_ladder\": [\n");
    for (index, row) in report.commission_ladder.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(out, "      \"rate_pct\": {},", json_float(row.rate_pct));
        let _ = writeln!(out, "      \"commission\": {},", json_float(row.commission));
        let _ = writeln!(out, "      \"net_profit\": {},", json_float(row.net_profit));
        let _ = writeln!(out, "      \"margin_pct\": {},", json_float(row.margin_pct));
        let _ = writeln!(out, "      \"status\": \"{}\",", row.status.label());
        match row.break_even_orders_per_creator {
            Some(orders) => {
                let _ = writeln!(out, "      \"break_even_orders_per_creator\": {orders},");
            }
            None => out.push_str("      \"break_even_orders_per_creator\": null,\n"),
        }
        let _ = writeln!(
            out,
            "      \"program_profit\": {},",
            json_float(row.program_profit)
        );
        let _ = writeln!(out, "      \"is_active\": {}", row.is_active);
        if index + 1 < report.commission_ladder.len() {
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

fn csv_orders(value: Option<u64>) -> String {
    match value {
        Some(orders) => orders.to_string(),
        None => String::new(),
    }
}

/// CSV with one summary row and one row per commission rate.
pub fn csv(report: &Report) -> String {
    let config = &report.config;
    let per_order = &report.per_order;
    let program = &report.program;
    let mut out = String::new();

    let _ = writeln!(
        out,
        "jenis,komisi_persen,harga_jual,laba_per_pesanan,margin_persen,status,\
         pesanan_impas_per_kreator,laba_program"
    );
    let _ = writeln!(
        out,
        "ringkasan,{},{},{},{},{},{},{}",
        decimal(config.affiliate_pct, 2),
        config.price,
        decimal(per_order.net_profit, 0),
        decimal(per_order.margin_pct, 2),
        per_order.status.label(),
        csv_orders(program.break_even_orders_per_creator),
        decimal(program.profit, 0)
    );

    for row in &report.commission_ladder {
        let _ = writeln!(
            out,
            "komisi,{},{},{},{},{},{},{}",
            decimal(row.rate_pct, 2),
            config.price,
            decimal(row.net_profit, 0),
            decimal(row.margin_pct, 2),
            row.status.label(),
            csv_orders(row.break_even_orders_per_creator),
            decimal(row.program_profit, 0)
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text, wrap};
    use crate::affiliate::{analyze, Config};

    fn report() -> crate::affiliate::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Komisi Afiliasi"));
        assert!(output.contains("Ekonomi per pesanan"));
        assert!(output.contains("Batas komisi"));
        assert!(output.contains("Program kreator"));
        assert!(output.contains("Rp 21.250"));
        assert!(output.contains("14,17%"));
        assert!(output.contains("9,12%"));
        assert!(output.contains("Rp 4.375.000"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_ladder_marks_the_tested_rate() {
        let output = text(&report());
        assert!(output.contains("* = komisi yang diuji"));
        assert!(output.contains("10,00% *"));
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
    fn json_contains_config_limits_program_and_ladder() {
        let output = json(&report());
        assert!(output.starts_with('{'));
        assert!(output.trim_end().ends_with('}'));
        assert!(output.contains("\"price\": 150000"));
        assert!(output.contains("\"affiliate_pct\": 10"));
        assert!(output.contains("\"net_profit\": 21250"));
        assert!(output.contains("\"max_at_target_pct\": 9.122807"));
        assert!(output.contains("\"status\": \"Untung\""));
        assert!(output.contains("\"commission_ladder\": ["));
        assert!(output.contains("\"is_active\": true"));
    }

    #[test]
    fn json_writes_null_for_unreachable_limits() {
        let mut config = Config::new();
        config.cogs = 200_000;
        let output = json(&analyze(&config).expect("high cogs should be valid"));
        assert!(output.contains("\"max_at_target_pct\": null"));
        assert!(output.contains("\"break_even_pct\": null"));
        assert!(output.contains("\"break_even_orders_per_creator\": null"));
    }

    #[test]
    fn csv_has_header_summary_and_ladder() {
        let output = csv(&report());
        let lines: Vec<&str> = output.lines().collect();
        assert_eq!(lines.len(), 9);
        assert!(lines[0].starts_with("jenis,komisi_persen"));
        assert!(lines[1].starts_with("ringkasan,10.00,150000,21250,14.17,Tipis,5,4375000"));
        assert!(lines[2].starts_with("komisi,0.00,150000,35500,23.67,Sehat,3,8650000"));
        assert!(lines[8].starts_with("komisi,30.00,150000,-7250,-4.83,Rugi,,-4175000"));
    }

    #[test]
    fn wrap_keeps_words_and_respects_width() {
        let lines = wrap(
            "Margin masih di bawah target dan komisi perlu diturunkan.",
            20,
        );
        assert!(lines.iter().all(|line| line.len() <= 20));
        assert_eq!(
            lines.join(" "),
            "Margin masih di bawah target dan komisi perlu diturunkan."
        );
    }
}
