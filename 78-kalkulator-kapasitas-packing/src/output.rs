//! Text, JSON and CSV writers for a capacity report.

use std::fmt::Write;

use crate::capacity::{Report, Scenario};
use crate::format::{decimal, number, percent, rupiah};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<32}: {value}");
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

fn days_text(report: &Report) -> String {
    if report.backlog_after_overtime == 0 {
        "Tidak ada backlog".to_string()
    } else {
        match report.days_to_clear {
            Some(days) => format!("{days} hari"),
            None => "Tidak terkejar".to_string(),
        }
    }
}

fn scenario_row(scenario: &Scenario) -> String {
    let marker = if scenario.is_active { " *" } else { "" };
    let surge = format!("{}{}", percent(scenario.surge_pct), marker);
    format!(
        "{:>10}  {:>10}  {:>9}  {:<7}  {:>6}  {:>6}  {:>13}",
        surge,
        number(f64::from(scenario.demand), 0),
        percent(scenario.utilization_pct),
        scenario.status.label(),
        scenario.packers_needed,
        number(f64::from(scenario.shortfall), 0),
        format!("{} jam", number(scenario.overtime_per_packer, 1))
    )
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Kapasitas Packing");
    let _ = writeln!(out, "============================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(
        &mut out,
        "Pesanan harian rata-rata",
        format!("{} pesanan", number(f64::from(config.daily_orders), 0)),
    );
    line(&mut out, "Lonjakan yang diuji", percent(config.surge_pct));
    line(
        &mut out,
        "Permintaan saat lonjakan",
        format!("{} pesanan", number(f64::from(report.peak_demand), 0)),
    );
    line(
        &mut out,
        "Waktu packing per pesanan",
        format!("{} menit", number(config.minutes_per_order, 1)),
    );
    line(
        &mut out,
        "Jumlah packer",
        format!("{} orang", config.packers),
    );
    line(
        &mut out,
        "Jam kerja per shift",
        format!("{} jam", number(config.work_hours, 1)),
    );
    line(&mut out, "Jumlah shift", config.shifts);
    line(
        &mut out,
        "Istirahat per shift",
        format!("{} menit", config.break_minutes),
    );
    line(
        &mut out,
        "Target utilisasi",
        percent(config.target_utilization_pct),
    );
    line(
        &mut out,
        "Lembur tersedia",
        format!("{} jam per packer", number(config.overtime_hours, 1)),
    );
    line(&mut out, "Upah per jam", rupiah(config.hourly_wage as f64));

    let _ = writeln!(out);
    let _ = writeln!(out, "Kapasitas:");
    line(
        &mut out,
        "Menit efektif per packer/hari",
        format!("{} menit", number(report.minutes_per_packer_day, 0)),
    );
    line(
        &mut out,
        "Kapasitas per packer",
        format!("{} pesanan", report.capacity_per_packer),
    );
    line(
        &mut out,
        "Kapasitas dasar",
        format!("{} pesanan", report.base_capacity),
    );
    line(
        &mut out,
        "Kapasitas berguna (target)",
        format!("{} pesanan", report.usable_capacity),
    );
    line(
        &mut out,
        "Utilisasi rata-rata",
        percent(report.average_utilization_pct),
    );
    line(
        &mut out,
        "Utilisasi saat lonjakan",
        percent(report.peak_utilization_pct),
    );
    line(&mut out, "Status", report.status.label());
    line(
        &mut out,
        "Kekurangan kapasitas",
        format!("{} pesanan", report.shortfall),
    );
    line(
        &mut out,
        "Packer dibutuhkan",
        format!("{} orang", report.packers_needed),
    );
    line(
        &mut out,
        "Packer tambahan",
        format!("{} orang", report.extra_packers_needed),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Lembur:");
    line(
        &mut out,
        "Lembur perlu per packer",
        format!("{} jam", number(report.overtime_needed_per_packer, 1)),
    );
    line(
        &mut out,
        "Lembur tersedia per packer",
        format!("{} jam", number(config.overtime_hours, 1)),
    );
    line(
        &mut out,
        "Lembur terpakai per packer",
        format!("{} jam", number(report.overtime_used_per_packer, 1)),
    );
    line(
        &mut out,
        "Kapasitas dengan lembur",
        format!("{} pesanan", report.capacity_with_overtime),
    );
    line(
        &mut out,
        "Sisa backlog",
        format!("{} pesanan", report.backlog_after_overtime),
    );
    line(&mut out, "Hari membersihkan backlog", days_text(report));
    line(
        &mut out,
        "Packer cukup dengan lembur",
        format!("{} orang", report.packers_needed_with_overtime),
    );
    line(
        &mut out,
        "Packer tambahan dengan lembur",
        format!("{} orang", report.extra_packers_with_overtime),
    );
    line(
        &mut out,
        "Biaya lembur",
        rupiah(report.overtime_cost as f64),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Biaya:");
    line(
        &mut out,
        "Upah reguler per hari",
        rupiah(report.regular_labor_cost as f64),
    );
    line(
        &mut out,
        "Total biaya tenaga kerja",
        rupiah(report.total_labor_cost as f64),
    );
    line(
        &mut out,
        "Biaya tenaga kerja per pesanan",
        rupiah(report.labor_cost_per_order),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario lonjakan:");
    let _ = writeln!(
        out,
        "Lonjakan     Permintaan  Utilisasi  Status   Packer  Kurang  Lembur/packer"
    );
    for scenario in &report.scenarios {
        let _ = writeln!(out, "{}", scenario_row(scenario));
    }
    let _ = writeln!(out, "* = skenario yang diuji");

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
    let _ = writeln!(out, "    \"daily_orders\": {},", config.daily_orders);
    let _ = writeln!(out, "    \"surge_pct\": {},", json_float(config.surge_pct));
    let _ = writeln!(
        out,
        "    \"minutes_per_order\": {},",
        json_float(config.minutes_per_order)
    );
    let _ = writeln!(out, "    \"packers\": {},", config.packers);
    let _ = writeln!(
        out,
        "    \"work_hours\": {},",
        json_float(config.work_hours)
    );
    let _ = writeln!(out, "    \"shifts\": {},", config.shifts);
    let _ = writeln!(out, "    \"break_minutes\": {},", config.break_minutes);
    let _ = writeln!(
        out,
        "    \"target_utilization_pct\": {},",
        json_float(config.target_utilization_pct)
    );
    let _ = writeln!(
        out,
        "    \"overtime_hours\": {},",
        json_float(config.overtime_hours)
    );
    let _ = writeln!(out, "    \"hourly_wage\": {}", config.hourly_wage);
    out.push_str("  },\n");

    let _ = writeln!(
        out,
        "  \"minutes_per_packer_day\": {},",
        json_float(report.minutes_per_packer_day)
    );
    let _ = writeln!(
        out,
        "  \"capacity_per_packer\": {},",
        report.capacity_per_packer
    );
    let _ = writeln!(out, "  \"base_capacity\": {},", report.base_capacity);
    let _ = writeln!(out, "  \"usable_capacity\": {},", report.usable_capacity);
    let _ = writeln!(out, "  \"peak_demand\": {},", report.peak_demand);
    let _ = writeln!(
        out,
        "  \"average_utilization_pct\": {},",
        json_float(report.average_utilization_pct)
    );
    let _ = writeln!(
        out,
        "  \"peak_utilization_pct\": {},",
        json_float(report.peak_utilization_pct)
    );
    let _ = writeln!(out, "  \"status\": \"{}\",", report.status.label());
    let _ = writeln!(out, "  \"shortfall\": {},", report.shortfall);
    let _ = writeln!(out, "  \"packers_needed\": {},", report.packers_needed);
    let _ = writeln!(
        out,
        "  \"extra_packers_needed\": {},",
        report.extra_packers_needed
    );
    let _ = writeln!(
        out,
        "  \"overtime_needed_per_packer\": {},",
        json_float(report.overtime_needed_per_packer)
    );
    let _ = writeln!(
        out,
        "  \"overtime_used_per_packer\": {},",
        json_float(report.overtime_used_per_packer)
    );
    let _ = writeln!(
        out,
        "  \"capacity_with_overtime\": {},",
        report.capacity_with_overtime
    );
    let _ = writeln!(
        out,
        "  \"packers_needed_with_overtime\": {},",
        report.packers_needed_with_overtime
    );
    let _ = writeln!(
        out,
        "  \"extra_packers_with_overtime\": {},",
        report.extra_packers_with_overtime
    );
    let _ = writeln!(
        out,
        "  \"backlog_after_overtime\": {},",
        report.backlog_after_overtime
    );
    match report.days_to_clear {
        Some(days) => {
            let _ = writeln!(out, "  \"days_to_clear\": {days},");
        }
        None => out.push_str("  \"days_to_clear\": null,\n"),
    }
    let _ = writeln!(
        out,
        "  \"regular_labor_cost\": {},",
        report.regular_labor_cost
    );
    let _ = writeln!(out, "  \"overtime_cost\": {},", report.overtime_cost);
    let _ = writeln!(out, "  \"total_labor_cost\": {},", report.total_labor_cost);
    let _ = writeln!(
        out,
        "  \"labor_cost_per_order\": {},",
        json_float(report.labor_cost_per_order)
    );
    let _ = writeln!(
        out,
        "  \"recommendation\": \"{}\",",
        escape(&report.recommendation)
    );
    out.push_str("  \"scenarios\": [\n");

    for (index, scenario) in report.scenarios.iter().enumerate() {
        out.push_str("    {\n");
        let _ = writeln!(
            out,
            "      \"surge_pct\": {},",
            json_float(scenario.surge_pct)
        );
        let _ = writeln!(out, "      \"demand\": {},", scenario.demand);
        let _ = writeln!(out, "      \"capacity\": {},", scenario.capacity);
        let _ = writeln!(
            out,
            "      \"utilization_pct\": {},",
            json_float(scenario.utilization_pct)
        );
        let _ = writeln!(out, "      \"status\": \"{}\",", scenario.status.label());
        let _ = writeln!(
            out,
            "      \"packers_needed\": {},",
            scenario.packers_needed
        );
        let _ = writeln!(out, "      \"shortfall\": {},", scenario.shortfall);
        let _ = writeln!(
            out,
            "      \"overtime_per_packer\": {},",
            json_float(scenario.overtime_per_packer)
        );
        let _ = writeln!(out, "      \"labor_cost\": {},", scenario.labor_cost);
        let _ = writeln!(out, "      \"is_active\": {}", scenario.is_active);
        if index + 1 < report.scenarios.len() {
            out.push_str("    },\n");
        } else {
            out.push_str("    }\n");
        }
    }

    out.push_str("  ]\n}\n");
    out
}

/// CSV with one summary row and one row per surge scenario.
pub fn csv(report: &Report) -> String {
    let config = &report.config;
    let mut out = String::new();

    let _ = writeln!(
        out,
        "jenis,lonjakan_persen,permintaan,kapasitas_dasar,utilisasi_persen,status,\
         packer_dibutuhkan,kekurangan_pesanan,lembur_per_packer_jam,biaya_tenaga_kerja"
    );
    let _ = writeln!(
        out,
        "ringkasan,{},{},{},{},{},{},{},{},{}",
        decimal(config.surge_pct, 2),
        report.peak_demand,
        report.base_capacity,
        decimal(report.peak_utilization_pct, 2),
        report.status.label(),
        report.packers_needed,
        report.shortfall,
        decimal(report.overtime_needed_per_packer, 2),
        report.total_labor_cost
    );

    for scenario in &report.scenarios {
        let _ = writeln!(
            out,
            "skenario,{},{},{},{},{},{},{},{},{}",
            decimal(scenario.surge_pct, 2),
            scenario.demand,
            scenario.capacity,
            decimal(scenario.utilization_pct, 2),
            scenario.status.label(),
            scenario.packers_needed,
            scenario.shortfall,
            decimal(scenario.overtime_per_packer, 2),
            scenario.labor_cost
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text, wrap};
    use crate::capacity::{analyze, Config};

    fn report() -> crate::capacity::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Kapasitas Packing"));
        assert!(output.contains("Kapasitas dasar"));
        assert!(output.contains("216 pesanan"));
        assert!(output.contains("Status"));
        assert!(output.contains("Kurang"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_uses_indonesian_separators() {
        let output = text(&report());
        assert!(output.contains("Rp 25.000"));
        assert!(output.contains("208,33%"));
    }

    #[test]
    fn user_facing_output_has_no_dash_characters() {
        let output = text(&report());
        assert!(!output.contains('\u{2014}'));
        assert!(!output.contains('\u{2013}'));
        let machine = json(&report());
        assert!(!machine.contains('\u{2014}'));
        assert!(!machine.contains('\u{2013}'));
    }

    #[test]
    fn json_contains_config_and_results() {
        let output = json(&report());
        assert!(output.starts_with('{'));
        assert!(output.trim_end().ends_with('}'));
        assert!(output.contains("\"daily_orders\": 180"));
        assert!(output.contains("\"status\": \"Kurang\""));
        assert!(output.contains("\"scenarios\": ["));
        assert!(output.contains("\"is_active\": true"));
    }

    #[test]
    fn csv_has_header_summary_and_scenarios() {
        let output = csv(&report());
        let lines: Vec<&str> = output.lines().collect();
        assert_eq!(lines.len(), 7);
        assert!(lines[0].starts_with("jenis,lonjakan_persen"));
        assert!(lines[1].starts_with("ringkasan,250.00,450,216,208.33,Kurang,7,234,7.80,750000"));
        assert!(lines[2].starts_with("skenario,100.00,180,216,83.33,Aman,3,0,0.00"));
    }

    #[test]
    fn wrap_keeps_words_and_respects_width() {
        let lines = wrap(
            "Kapasitas cukup untuk lonjakan dua ratus lima puluh persen.",
            20,
        );
        assert!(lines.iter().all(|line| line.len() <= 20));
        assert_eq!(
            lines.join(" "),
            "Kapasitas cukup untuk lonjakan dua ratus lima puluh persen."
        );
    }
}
