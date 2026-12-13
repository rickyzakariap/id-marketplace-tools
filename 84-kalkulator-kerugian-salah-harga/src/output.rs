//! Text, JSON and CSV writers for a price error report.

use std::fmt::Write;

use crate::format::{decimal, number, percent, rupiah};
use crate::price_error::{LadderRow, Report};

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

fn option_percent(value: Option<f64>) -> String {
    match value {
        Some(value) => percent(value),
        None => "Tidak tercapai".to_string(),
    }
}

fn option_orders(value: Option<u64>) -> String {
    match value {
        Some(0) => "Tidak perlu".to_string(),
        Some(orders) => format!("{} pesanan", number(orders as f64, 0)),
        None => "Tidak tercapai".to_string(),
    }
}

fn ladder_row(row: &LadderRow) -> String {
    let marker = if row.is_active { " *" } else { "" };
    format!(
        "{:>10}  {:>13}  {:>16}  {:>16}  {:<5}",
        format!("{}{}", percent(row.discount_pct), marker),
        rupiah(row.price),
        rupiah(row.margin),
        rupiah(row.total_loss),
        row.status.label()
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let wrong = &report.wrong;
    let normal = &report.normal;
    let impact = &report.impact;
    let plan = &report.normal_plan;
    let cancel = &report.cancel;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Kerugian Salah Harga");
    let _ = writeln!(out, "================================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(&mut out, "Harga normal", rupiah(config.normal_price as f64));
    line(
        &mut out,
        "Harga yang terpasang",
        rupiah(config.wrong_price as f64),
    );
    line(
        &mut out,
        "Diskon tidak sengaja",
        percent(plan.actual_discount_pct),
    );
    line(&mut out, "HPP per pesanan", rupiah(config.cogs as f64));
    line(&mut out, "Biaya platform", percent(config.platform_pct));
    line(
        &mut out,
        "Subsidi ongkir per pesanan",
        rupiah(config.shipping_subsidy as f64),
    );
    line(
        &mut out,
        "Kemasan per pesanan",
        rupiah(config.packaging as f64),
    );
    line(
        &mut out,
        "Biaya proses per pesanan",
        rupiah(config.processing as f64),
    );
    line(
        &mut out,
        "Pesanan masuk",
        format!("{} pesanan", number(f64::from(config.orders), 0)),
    );
    line(
        &mut out,
        "Biaya batal per pesanan",
        rupiah(config.cancel_fee as f64),
    );
    line(
        &mut out,
        "Kompensasi per pesanan batal",
        rupiah(config.compensation as f64),
    );
    line(
        &mut out,
        "Batas kerugian",
        rupiah(config.loss_budget as f64),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Ekonomi per pesanan pada harga salah:");
    line(&mut out, "Harga diterima", rupiah(wrong.price));
    line(&mut out, "Biaya platform", rupiah(wrong.platform_fee));
    line(&mut out, "HPP", rupiah(wrong.cogs));
    line(&mut out, "Subsidi ongkir", rupiah(wrong.shipping));
    line(&mut out, "Kemasan", rupiah(wrong.packaging));
    line(&mut out, "Biaya proses", rupiah(wrong.processing));
    line(
        &mut out,
        "Total biaya variabel",
        rupiah(wrong.total_variable),
    );
    line(&mut out, "Margin per pesanan", rupiah(wrong.margin));
    line(
        &mut out,
        "Margin per pesanan (%)",
        percent(wrong.margin_pct),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Dampak jika semua pesanan dihonori:");
    line(
        &mut out,
        "Pesanan",
        format!("{} pesanan", number(impact.orders as f64, 0)),
    );
    line(&mut out, "Omzet diterima", rupiah(impact.revenue));
    line(
        &mut out,
        "Total biaya variabel",
        rupiah(impact.total_variable),
    );
    line(&mut out, "Hasil kas", rupiah(impact.result));
    line(&mut out, "Kerugian", rupiah(impact.loss));
    line(
        &mut out,
        "Kerugian per pesanan",
        rupiah(impact.loss_per_order),
    );
    line(
        &mut out,
        "Kerugian terhadap omzet normal",
        percent(impact.loss_ratio_pct),
    );
    line(
        &mut out,
        "Margin normal yang hilang",
        rupiah(impact.lost_margin_per_order),
    );
    line(
        &mut out,
        "Total margin normal yang hilang",
        rupiah(impact.lost_margin_total),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Ekonomi pada harga normal:");
    line(&mut out, "Harga jual", rupiah(normal.price));
    line(&mut out, "Biaya platform", rupiah(normal.platform_fee));
    line(
        &mut out,
        "Total biaya variabel",
        rupiah(normal.total_variable),
    );
    line(&mut out, "Margin per pesanan", rupiah(normal.margin));
    line(
        &mut out,
        "Margin per pesanan (%)",
        percent(normal.margin_pct),
    );
    line(
        &mut out,
        "Harga impas",
        option_rupiah(plan.break_even_price),
    );
    line(
        &mut out,
        "Diskon maksimum sebelum rugi",
        option_percent(plan.max_discount_pct),
    );
    line(
        &mut out,
        "Pesanan normal untuk menutup rugi",
        option_orders(plan.recovery_orders),
    );
    line(
        &mut out,
        "Omzet normal untuk menutup rugi",
        option_rupiah(plan.recovery_revenue),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Opsi penanganan:");
    line(&mut out, "Honori semua, kerugian kas", rupiah(impact.loss));
    line(&mut out, "Batalkan semua, biaya", rupiah(cancel.total));
    line(
        &mut out,
        "Selisih kas jika membatalkan",
        rupiah(cancel.savings_vs_honor),
    );
    line(
        &mut out,
        "Batas honorer dalam anggaran",
        format!("{} pesanan", number(cancel.max_honor_orders as f64, 0)),
    );
    line(
        &mut out,
        "Sisa yang dibatalkan",
        format!("{} pesanan", number(cancel.partial_cancel_orders as f64, 0)),
    );
    line(
        &mut out,
        "Biaya honorer sebagian",
        rupiah(cancel.partial_cost),
    );
    line(&mut out, "Status", report.verdict.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario diskon:");
    let _ = writeln!(
        out,
        "{}",
        format!(
            "{:>10}  {:>13}  {:>16}  {:>16}  {:<5}",
            "Diskon", "Harga", "Margin/pesanan", "Kerugian total", "Status"
        )
        .trim_end()
    );
    for row in &report.ladder {
        let _ = writeln!(out, "{}", ladder_row(row).trim_end());
    }
    let _ = writeln!(out, "* = diskon yang sedang berlaku");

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
    let wrong = &report.wrong;
    let normal = &report.normal;
    let impact = &report.impact;
    let plan = &report.normal_plan;
    let cancel = &report.cancel;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(out, "    \"normal_price\": {},", config.normal_price);
    let _ = writeln!(out, "    \"wrong_price\": {},", config.wrong_price);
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
    let _ = writeln!(out, "    \"processing\": {},", config.processing);
    let _ = writeln!(out, "    \"orders\": {},", config.orders);
    let _ = writeln!(out, "    \"cancel_fee\": {},", config.cancel_fee);
    let _ = writeln!(out, "    \"compensation\": {},", config.compensation);
    let _ = writeln!(out, "    \"loss_budget\": {}", config.loss_budget);
    out.push_str("  },\n");

    out.push_str("  \"wrong\": {\n");
    let _ = writeln!(out, "    \"price\": {},", json_float(wrong.price));
    let _ = writeln!(
        out,
        "    \"platform_fee\": {},",
        json_float(wrong.platform_fee)
    );
    let _ = writeln!(out, "    \"cogs\": {},", json_float(wrong.cogs));
    let _ = writeln!(out, "    \"shipping\": {},", json_float(wrong.shipping));
    let _ = writeln!(out, "    \"packaging\": {},", json_float(wrong.packaging));
    let _ = writeln!(out, "    \"processing\": {},", json_float(wrong.processing));
    let _ = writeln!(out, "    \"fixed_cost\": {},", json_float(wrong.fixed_cost));
    let _ = writeln!(
        out,
        "    \"total_variable\": {},",
        json_float(wrong.total_variable)
    );
    let _ = writeln!(out, "    \"margin\": {},", json_float(wrong.margin));
    let _ = writeln!(out, "    \"margin_pct\": {}", json_float(wrong.margin_pct));
    out.push_str("  },\n");

    out.push_str("  \"normal\": {\n");
    let _ = writeln!(out, "    \"price\": {},", json_float(normal.price));
    let _ = writeln!(
        out,
        "    \"platform_fee\": {},",
        json_float(normal.platform_fee)
    );
    let _ = writeln!(out, "    \"cogs\": {},", json_float(normal.cogs));
    let _ = writeln!(out, "    \"shipping\": {},", json_float(normal.shipping));
    let _ = writeln!(out, "    \"packaging\": {},", json_float(normal.packaging));
    let _ = writeln!(
        out,
        "    \"processing\": {},",
        json_float(normal.processing)
    );
    let _ = writeln!(
        out,
        "    \"fixed_cost\": {},",
        json_float(normal.fixed_cost)
    );
    let _ = writeln!(
        out,
        "    \"total_variable\": {},",
        json_float(normal.total_variable)
    );
    let _ = writeln!(out, "    \"margin\": {},", json_float(normal.margin));
    let _ = writeln!(out, "    \"margin_pct\": {}", json_float(normal.margin_pct));
    out.push_str("  },\n");

    out.push_str("  \"impact\": {\n");
    let _ = writeln!(out, "    \"orders\": {},", impact.orders);
    let _ = writeln!(out, "    \"revenue\": {},", json_float(impact.revenue));
    let _ = writeln!(
        out,
        "    \"total_variable\": {},",
        json_float(impact.total_variable)
    );
    let _ = writeln!(out, "    \"result\": {},", json_float(impact.result));
    let _ = writeln!(out, "    \"loss\": {},", json_float(impact.loss));
    let _ = writeln!(
        out,
        "    \"loss_per_order\": {},",
        json_float(impact.loss_per_order)
    );
    let _ = writeln!(
        out,
        "    \"lost_margin_per_order\": {},",
        json_float(impact.lost_margin_per_order)
    );
    let _ = writeln!(
        out,
        "    \"lost_margin_total\": {},",
        json_float(impact.lost_margin_total)
    );
    let _ = writeln!(
        out,
        "    \"loss_ratio_pct\": {}",
        json_float(impact.loss_ratio_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"normal_plan\": {\n");
    let _ = writeln!(
        out,
        "    \"break_even_price\": {},",
        json_option_float(plan.break_even_price)
    );
    let _ = writeln!(
        out,
        "    \"max_discount_pct\": {},",
        json_option_float(plan.max_discount_pct)
    );
    let _ = writeln!(
        out,
        "    \"actual_discount_pct\": {},",
        json_float(plan.actual_discount_pct)
    );
    let _ = writeln!(
        out,
        "    \"recovery_orders\": {},",
        json_option_orders(plan.recovery_orders)
    );
    let _ = writeln!(
        out,
        "    \"recovery_revenue\": {}",
        json_option_float(plan.recovery_revenue)
    );
    out.push_str("  },\n");

    out.push_str("  \"cancel\": {\n");
    let _ = writeln!(
        out,
        "    \"cost_per_order\": {},",
        json_float(cancel.cost_per_order)
    );
    let _ = writeln!(out, "    \"total\": {},", json_float(cancel.total));
    let _ = writeln!(
        out,
        "    \"savings_vs_honor\": {},",
        json_float(cancel.savings_vs_honor)
    );
    let _ = writeln!(
        out,
        "    \"max_honor_orders\": {},",
        cancel.max_honor_orders
    );
    let _ = writeln!(
        out,
        "    \"partial_honor_orders\": {},",
        cancel.partial_honor_orders
    );
    let _ = writeln!(
        out,
        "    \"partial_cancel_orders\": {},",
        cancel.partial_cancel_orders
    );
    let _ = writeln!(
        out,
        "    \"partial_cost\": {}",
        json_float(cancel.partial_cost)
    );
    out.push_str("  },\n");

    let _ = writeln!(
        out,
        "  \"verdict\": \"{}\",",
        escape(report.verdict.label())
    );

    out.push_str("  \"ladder\": [\n");
    for (index, row) in report.ladder.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(
            out,
            "      \"discount_pct\": {},",
            json_float(row.discount_pct)
        );
        let _ = writeln!(out, "      \"price\": {},", json_float(row.price));
        let _ = writeln!(out, "      \"margin\": {},", json_float(row.margin));
        let _ = writeln!(out, "      \"total_loss\": {},", json_float(row.total_loss));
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

/// CSV with scenario rows and one row per discount scenario.
pub fn csv(report: &Report) -> String {
    let wrong = &report.wrong;
    let normal = &report.normal;
    let impact = &report.impact;
    let plan = &report.normal_plan;
    let cancel = &report.cancel;
    let mut out = String::new();

    let _ = writeln!(
        out,
        "jenis,harga,diskon_persen,margin_per_pesanan,total_biaya,status"
    );
    let _ = writeln!(
        out,
        "aktual,{},{},{},{},{}",
        decimal(wrong.price, 0),
        decimal(plan.actual_discount_pct, 2),
        decimal(wrong.margin, 0),
        decimal(impact.loss, 0),
        report.verdict.label()
    );
    let _ = writeln!(
        out,
        "normal,{},0.00,{},0,Margin normal",
        decimal(normal.price, 0),
        decimal(normal.margin, 0)
    );
    let _ = writeln!(
        out,
        "honor_semua,,,,{},Honor semua",
        decimal(impact.loss, 0)
    );
    let _ = writeln!(
        out,
        "batal_semua,,,,{},Batal semua",
        decimal(cancel.total, 0)
    );
    let _ = writeln!(
        out,
        "honor_sebagian,,,,{},Honor {} pesanan",
        decimal(cancel.partial_cost, 0),
        cancel.partial_honor_orders
    );

    for row in &report.ladder {
        let _ = writeln!(
            out,
            "diskon_{},{},{},{},{},{}",
            decimal(row.discount_pct, 2),
            decimal(row.price, 0),
            decimal(row.discount_pct, 2),
            decimal(row.margin, 0),
            decimal(row.total_loss, 0),
            row.status.label()
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text, wrap};
    use crate::price_error::{analyze, Config};

    fn report() -> crate::price_error::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Kerugian Salah Harga"));
        assert!(output.contains("Ekonomi per pesanan pada harga salah"));
        assert!(output.contains("Dampak jika semua pesanan dihonori"));
        assert!(output.contains("Ekonomi pada harga normal"));
        assert!(output.contains("Opsi penanganan"));
        assert!(output.contains("Skenario diskon"));
        assert!(output.contains("-Rp 78.092"));
        assert!(output.contains("Rp 14.056.560"));
        assert!(output.contains("Rp 1.530.000"));
        assert!(output.contains("Rp 12.526.560"));
        assert!(output.contains("Rp 45.280"));
        assert!(output.contains("Rp 99.783"));
        assert!(output.contains("33,03%"));
        assert!(output.contains("311 pesanan"));
        assert!(output.contains("Rugi besar"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_ladder_marks_the_active_discount() {
        let output = text(&report());
        assert!(output.contains("* = diskon yang sedang berlaku"));
        assert!(output.contains("90,00% *"));
    }

    #[test]
    fn mild_error_text_uses_the_margin_verdict() {
        let mut config = Config::new();
        config.wrong_price = 135_000;
        let output = text(&analyze(&config).expect("mild error should be valid"));
        assert!(output.contains("Margin tergerus"));
        assert!(output.contains("margin tergerus"));
        assert!(output.contains("Tidak perlu"));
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
    fn json_contains_main_sections_and_numbers() {
        let output = json(&report());
        assert!(output.starts_with('{'));
        assert!(output.trim_end().ends_with('}'));
        assert!(output.contains("\"normal_price\": 149000"));
        assert!(output.contains("\"wrong_price\": 14900"));
        assert!(output.contains("\"margin\": -78092"));
        assert!(output.contains("\"loss\": 14056560"));
        assert!(output.contains("\"break_even_price\": 99782.608696"));
        assert!(output.contains("\"max_discount_pct\": 33.031806"));
        assert!(output.contains("\"recovery_orders\": 311"));
        assert!(output.contains("\"savings_vs_honor\": 12526560"));
        assert!(output.contains("\"partial_cost\": 2365104"));
        assert!(output.contains("\"verdict\": \"Rugi besar\""));
        assert!(output.contains("\"ladder\": ["));
        assert!(output.contains("\"is_active\": true"));
    }

    #[test]
    fn json_writes_null_without_a_break_even_price() {
        let mut config = Config::new();
        config.platform_pct = 100.0;
        let output = json(&analyze(&config).expect("full fee should be valid"));
        assert!(output.contains("\"break_even_price\": null"));
        assert!(output.contains("\"max_discount_pct\": null"));
        assert!(output.contains("\"recovery_orders\": null"));
        assert!(output.contains("\"recovery_revenue\": null"));
    }

    #[test]
    fn csv_has_summary_rows_and_the_full_ladder() {
        let output = csv(&report());
        let lines: Vec<&str> = output.lines().collect();
        assert_eq!(lines.len(), 15);
        assert!(lines[0].starts_with("jenis,harga,diskon_persen"));
        assert!(lines[1].starts_with("aktual,14900,90.00,-78092,14056560,Rugi besar"));
        assert!(lines[2].starts_with("normal,149000,0.00,45280,0,Margin normal"));
        assert!(lines[3].starts_with("honor_semua,,,,14056560,Honor semua"));
        assert!(lines[4].starts_with("batal_semua,,,,1530000,Batal semua"));
        assert!(lines[5].starts_with("honor_sebagian,,,,2365104,Honor 12 pesanan"));
        assert!(lines[6].starts_with("diskon_10.00,134100,10.00,31572,0,Aman"));
        assert!(lines[14].starts_with("diskon_90.00,14900,90.00,-78092,14056560,Rugi"));
    }

    #[test]
    fn wrap_keeps_words_and_respects_width() {
        let lines = wrap("Harga salah masih di atas biaya variabel.", 20);
        assert!(lines.iter().all(|line| line.len() <= 20));
        assert_eq!(lines.join(" "), "Harga salah masih di atas biaya variabel.");
    }
}
