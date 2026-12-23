//! Text, JSON and CSV writers for a cost increase report.

use std::fmt::Write;

use crate::cost::{round_up_hundred, Report, Scenario};
use crate::format::{decimal, number, percent, rupiah};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<38}: {value}");
}

fn option_rupiah(value: Option<f64>) -> String {
    match value {
        Some(value) => rupiah(value),
        None => "Tidak tersedia".to_string(),
    }
}

fn scenario_row(row: &Scenario) -> String {
    let marker = if row.is_actual { " *" } else { "" };
    format!(
        "{:>8}  {:>12}  {:>12}  {:>14}  {:>9}  {:>14}  {}",
        format!("{}{}", percent(row.absorb_pct), marker),
        rupiah(row.new_price as f64),
        rupiah(row.price_increase as f64),
        rupiah(row.margin_per_order),
        percent(row.margin_pct),
        rupiah(row.monthly_profit),
        row.verdict.label()
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let plan = &report.plan;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Dampak Kenaikan HPP");
    let _ = writeln!(out, "================================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(
        &mut out,
        "Harga jual per pesanan",
        rupiah(config.price as f64),
    );
    line(&mut out, "HPP per pesanan", rupiah(config.cogs as f64));
    line(
        &mut out,
        "Biaya platform",
        format!("{} dari harga jual", percent(config.platform_pct)),
    );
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
        "Iklan per pesanan",
        rupiah(config.ads_per_order as f64),
    );
    line(
        &mut out,
        "Pesanan per bulan",
        format!("{} pesanan", number(f64::from(config.orders_per_month), 0)),
    );
    line(&mut out, "Kenaikan HPP", percent(config.cogs_increase_pct));
    line(
        &mut out,
        "Kenaikan biaya lain",
        rupiah(config.extra_cost_increase as f64),
    );
    line(
        &mut out,
        "Porsi kenaikan diserap",
        percent(config.absorb_pct),
    );
    line(
        &mut out,
        "Target margin bersih",
        percent(config.target_margin_pct),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Ekonomi sebelum kenaikan:");
    line(&mut out, "Biaya platform", rupiah(report.old_fee));
    line(
        &mut out,
        "Biaya lain per pesanan",
        rupiah(report.old_other_cost),
    );
    line(
        &mut out,
        "Biaya tetap per pesanan",
        rupiah(report.old_fixed_cost),
    );
    line(
        &mut out,
        "Total biaya per pesanan",
        rupiah(report.old_total_cost),
    );
    line(&mut out, "Margin per pesanan", rupiah(report.old_margin));
    line(
        &mut out,
        "Margin per pesanan (%)",
        percent(report.old_margin_pct),
    );
    line(
        &mut out,
        "Laba bulanan sebelum kenaikan",
        rupiah(report.old_monthly_profit),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Dampak kenaikan biaya:");
    line(
        &mut out,
        "Kenaikan HPP per pesanan",
        rupiah(report.cogs_increase),
    );
    line(
        &mut out,
        "Total kenaikan per pesanan",
        rupiah(report.total_increase),
    );
    line(
        &mut out,
        "Kenaikan terhadap biaya tetap",
        percent(report.increase_pct_of_cost),
    );
    line(
        &mut out,
        "Biaya tetap baru per pesanan",
        rupiah(report.new_fixed_cost),
    );
    line(
        &mut out,
        "Kenaikan biaya per bulan",
        rupiah(report.monthly_increase),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Rencana penyesuaian:");
    line(&mut out, "Harga jual baru", rupiah(plan.new_price as f64));
    line(
        &mut out,
        "Kenaikan harga",
        rupiah(plan.price_increase as f64),
    );
    line(
        &mut out,
        "Kenaikan harga (%)",
        percent(plan.price_increase as f64 / config.price as f64 * 100.0),
    );
    line(
        &mut out,
        "Margin per pesanan",
        rupiah(plan.margin_per_order),
    );
    line(&mut out, "Margin per pesanan (%)", percent(plan.margin_pct));
    line(&mut out, "Laba bulanan baru", rupiah(plan.monthly_profit));
    line(
        &mut out,
        "Perubahan laba bulanan",
        rupiah(report.monthly_profit_change),
    );
    line(&mut out, "Status", plan.verdict.label());

    let target_price = round_up_hundred(report.target_margin_price) as f64;
    let break_even = round_up_hundred(report.break_even_price) as f64;

    let _ = writeln!(out);
    let _ = writeln!(out, "Target harga:");
    line(&mut out, "Harga impas biaya baru", rupiah(break_even));
    line(
        &mut out,
        "Harga jaga margin rupiah",
        rupiah(report.price_keep_margin_rp),
    );
    line(
        &mut out,
        "Harga jaga margin persen",
        option_rupiah(report.price_keep_margin_pct),
    );
    line(&mut out, "Harga target margin", rupiah(target_price));
    line(
        &mut out,
        "Batas kenaikan biaya sebelum rugi",
        rupiah(report.max_cost_increase),
    );
    line(
        &mut out,
        "Batas kenaikan (% biaya tetap)",
        percent(report.max_cost_increase_pct),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario penyerapan kenaikan:");
    let _ = writeln!(
        out,
        "{:>8}  {:>12}  {:>12}  {:>14}  {:>9}  {:>14}  Status",
        "Diserap", "Harga baru", "Kenaikan", "Margin/pesanan", "Margin %", "Laba bulanan"
    );
    for row in &report.scenarios {
        let _ = writeln!(out, "{}", scenario_row(row));
    }
    let _ = writeln!(out, "* = porsi diserap yang sedang dipakai");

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
    let plan = &report.plan;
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
        "    \"shipping_subsidy\": {},",
        config.shipping_subsidy
    );
    let _ = writeln!(out, "    \"packaging\": {},", config.packaging);
    let _ = writeln!(out, "    \"processing\": {},", config.processing);
    let _ = writeln!(out, "    \"ads_per_order\": {},", config.ads_per_order);
    let _ = writeln!(
        out,
        "    \"orders_per_month\": {},",
        config.orders_per_month
    );
    let _ = writeln!(
        out,
        "    \"cogs_increase_pct\": {},",
        json_float(config.cogs_increase_pct)
    );
    let _ = writeln!(
        out,
        "    \"extra_cost_increase\": {},",
        config.extra_cost_increase
    );
    let _ = writeln!(
        out,
        "    \"absorb_pct\": {},",
        json_float(config.absorb_pct)
    );
    let _ = writeln!(
        out,
        "    \"target_margin_pct\": {}",
        json_float(config.target_margin_pct)
    );
    out.push_str("  },\n");

    out.push_str("  \"before\": {\n");
    let _ = writeln!(out, "    \"fee\": {},", json_float(report.old_fee));
    let _ = writeln!(
        out,
        "    \"other_cost\": {},",
        json_float(report.old_other_cost)
    );
    let _ = writeln!(
        out,
        "    \"fixed_cost\": {},",
        json_float(report.old_fixed_cost)
    );
    let _ = writeln!(
        out,
        "    \"total_cost\": {},",
        json_float(report.old_total_cost)
    );
    let _ = writeln!(out, "    \"margin\": {},", json_float(report.old_margin));
    let _ = writeln!(
        out,
        "    \"margin_pct\": {},",
        json_float(report.old_margin_pct)
    );
    let _ = writeln!(
        out,
        "    \"monthly_profit\": {}",
        json_float(report.old_monthly_profit)
    );
    out.push_str("  },\n");

    out.push_str("  \"increase\": {\n");
    let _ = writeln!(
        out,
        "    \"cogs_increase\": {},",
        json_float(report.cogs_increase)
    );
    let _ = writeln!(
        out,
        "    \"total_increase\": {},",
        json_float(report.total_increase)
    );
    let _ = writeln!(
        out,
        "    \"pct_of_fixed_cost\": {},",
        json_float(report.increase_pct_of_cost)
    );
    let _ = writeln!(
        out,
        "    \"new_fixed_cost\": {},",
        json_float(report.new_fixed_cost)
    );
    let _ = writeln!(
        out,
        "    \"monthly_increase\": {}",
        json_float(report.monthly_increase)
    );
    out.push_str("  },\n");

    out.push_str("  \"plan\": {\n");
    let _ = writeln!(out, "    \"absorb_pct\": {},", json_float(plan.absorb_pct));
    let _ = writeln!(out, "    \"price_increase\": {},", plan.price_increase);
    let _ = writeln!(out, "    \"new_price\": {},", plan.new_price);
    let _ = writeln!(
        out,
        "    \"margin_per_order\": {},",
        json_float(plan.margin_per_order)
    );
    let _ = writeln!(out, "    \"margin_pct\": {},", json_float(plan.margin_pct));
    let _ = writeln!(
        out,
        "    \"monthly_profit\": {},",
        json_float(plan.monthly_profit)
    );
    let _ = writeln!(
        out,
        "    \"monthly_profit_change\": {}",
        json_float(report.monthly_profit_change)
    );
    out.push_str("  },\n");

    let target_price = round_up_hundred(report.target_margin_price) as f64;
    let break_even = round_up_hundred(report.break_even_price) as f64;
    out.push_str("  \"targets\": {\n");
    let _ = writeln!(out, "    \"break_even_price\": {},", json_float(break_even));
    let _ = writeln!(
        out,
        "    \"price_keep_margin_rp\": {},",
        json_float(report.price_keep_margin_rp)
    );
    let _ = writeln!(
        out,
        "    \"price_keep_margin_pct\": {},",
        json_option_float(report.price_keep_margin_pct)
    );
    let _ = writeln!(
        out,
        "    \"target_margin_price\": {},",
        json_float(target_price)
    );
    let _ = writeln!(
        out,
        "    \"max_cost_increase\": {},",
        json_float(report.max_cost_increase)
    );
    let _ = writeln!(
        out,
        "    \"max_cost_increase_pct\": {}",
        json_float(report.max_cost_increase_pct)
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
        let _ = writeln!(out, "      \"absorb_pct\": {},", json_float(row.absorb_pct));
        let _ = writeln!(out, "      \"price_increase\": {},", row.price_increase);
        let _ = writeln!(out, "      \"new_price\": {},", row.new_price);
        let _ = writeln!(
            out,
            "      \"margin_per_order\": {},",
            json_float(row.margin_per_order)
        );
        let _ = writeln!(out, "      \"margin_pct\": {},", json_float(row.margin_pct));
        let _ = writeln!(
            out,
            "      \"monthly_profit\": {},",
            json_float(row.monthly_profit)
        );
        let _ = writeln!(out, "      \"is_actual\": {},", row.is_actual);
        let _ = writeln!(out, "      \"status\": \"{}\"", escape(row.verdict.label()));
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

/// CSV with one row per summary point and absorption scenario.
pub fn csv(report: &Report) -> String {
    let mut out = String::new();
    let _ = writeln!(
        out,
        "jenis,harga,kenaikan_harga,diserap_persen,margin_per_pesanan,margin_persen,laba_bulanan,status"
    );

    let _ = writeln!(
        out,
        "sebelum,{},0,,{},{},{},Sebelum kenaikan",
        report.config.price,
        decimal(report.old_margin, 0),
        decimal(report.old_margin_pct, 2),
        decimal(report.old_monthly_profit, 0)
    );

    let plan = &report.plan;
    let _ = writeln!(
        out,
        "aktual,{},{},{},{},{},{},{}",
        plan.new_price,
        plan.price_increase,
        decimal(plan.absorb_pct, 2),
        decimal(plan.margin_per_order, 0),
        decimal(plan.margin_pct, 2),
        decimal(plan.monthly_profit, 0),
        plan.verdict.label()
    );

    let target_price = round_up_hundred(report.target_margin_price);
    let target_margin =
        target_price as f64 * (1.0 - report.config.platform_pct / 100.0) - report.new_fixed_cost;
    let target_margin_pct = target_margin / target_price as f64 * 100.0;
    let target_monthly = target_margin * f64::from(report.config.orders_per_month);
    let _ = writeln!(
        out,
        "target_margin,{},{},,{},{},{},Target margin",
        target_price,
        target_price - report.config.price,
        decimal(target_margin, 0),
        decimal(target_margin_pct, 2),
        decimal(target_monthly, 0)
    );

    let break_even = round_up_hundred(report.break_even_price);
    let _ = writeln!(out, "impas,{},,,0,0.00,0,Impas", break_even);

    for row in &report.scenarios {
        let _ = writeln!(
            out,
            "serap_{},{},{},{},{},{},{},{}",
            decimal(row.absorb_pct, 2),
            row.new_price,
            row.price_increase,
            decimal(row.absorb_pct, 2),
            decimal(row.margin_per_order, 0),
            decimal(row.margin_pct, 2),
            decimal(row.monthly_profit, 0),
            row.verdict.label()
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text};
    use crate::cost::{analyze, Config};

    fn report() -> crate::cost::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_the_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Dampak Kenaikan HPP"));
        assert!(output.contains("Ekonomi sebelum kenaikan"));
        assert!(output.contains("Dampak kenaikan biaya"));
        assert!(output.contains("Rencana penyesuaian"));
        assert!(output.contains("Target harga"));
        assert!(output.contains("Skenario penyerapan kenaikan"));
        assert!(output.contains("Rp 40.280"));
        assert!(output.contains("Rp 160.200"));
        assert!(output.contains("Rp 30.084"));
        assert!(output.contains("Rp 127.500"));
        assert!(output.contains("Aman"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_marks_the_actual_scenario() {
        let output = text(&report());
        assert!(output.contains("50,00% *"));
        assert!(output.contains("* = porsi diserap yang sedang dipakai"));
    }

    #[test]
    fn json_contains_expected_fields_and_values() {
        let output = json(&report());
        assert!(output.contains("\"price\": 149000"));
        assert!(output.contains("\"cogs_increase_pct\": 25"));
        assert!(output.contains("\"margin\": 40280"));
        assert!(output.contains("\"new_price\": 160200"));
        assert!(output.contains("\"monthly_profit\": 9025200"));
        assert!(output.contains("\"break_even_price\": 127500"));
        assert!(output.contains("\"target_margin_price\": 152400"));
        assert!(output.contains("\"verdict\": \"Aman\""));
        assert!(output.contains("\"recommendation\":"));
    }

    #[test]
    fn json_has_null_when_margin_percentage_is_unavailable() {
        let mut config = Config::new();
        config.cogs = 0;
        config.shipping_subsidy = 0;
        config.packaging = 0;
        config.processing = 0;
        config.ads_per_order = 0;
        let report = analyze(&config).expect("zero cost is valid");
        let output = json(&report);
        assert!(output.contains("\"price_keep_margin_pct\": null"));
    }

    #[test]
    fn csv_contains_a_header_and_expected_rows() {
        let output = csv(&report());
        assert!(output.starts_with("jenis,harga,kenaikan_harga"));
        assert!(output.contains("sebelum,149000,0,,40280,27.03,12084000,Sebelum kenaikan"));
        assert!(output.contains("aktual,160200,11200,50.00,30084,18.78,9025200,Aman"));
        assert!(output.contains("target_margin,152400,3400,,22908,15.03,6872400,Target margin"));
        assert!(output.contains("impas,127500,,,0,0.00,0,Impas"));
        assert!(output.contains("serap_100.00,149000,0,100.00,19780,13.28,5934000,Margin tipis"));
        assert_eq!(output.lines().count(), 10);
    }

    #[test]
    fn csv_marks_negative_margin_in_loss_scenario() {
        let mut config = Config::new();
        config.absorb_pct = 100.0;
        config.cogs_increase_pct = 100.0;
        let report = analyze(&config).expect("large increase is valid");
        let output = csv(&report);
        assert!(output.contains("Rugi"));
        assert!(output.contains("serap_100.00,149000,0,100.00,-41720"));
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
