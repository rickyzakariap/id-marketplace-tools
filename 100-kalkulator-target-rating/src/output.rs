//! Text, JSON and CSV writers for a rating target report.

use std::fmt::Write;

use crate::format::{decimal, number, percent, rupiah};
use crate::rating::{Buffer, Plan, Report, Scenario};

fn line<T: std::fmt::Display>(out: &mut String, label: &str, value: T) {
    let _ = writeln!(out, "{label:<38}: {value}");
}

fn option_count(value: Option<u64>, suffix: &str) -> String {
    match value {
        Some(value) => format!("{} {suffix}", number(value as f64, 0)),
        None => "Tidak mungkin".to_string(),
    }
}

fn option_months(value: Option<f64>) -> String {
    match value {
        Some(value) => format!("{} bulan", number(value, 1)),
        None => "Tidak tersedia".to_string(),
    }
}

fn option_cost(value: Option<f64>) -> String {
    match value {
        Some(value) => rupiah(value),
        None => "Tidak tersedia".to_string(),
    }
}

fn option_recovery(value: Option<u64>) -> String {
    match value {
        Some(value) => format!("{} ulasan bintang 5", number(value as f64, 0)),
        None => "Tidak tersedia".to_string(),
    }
}

fn signed_points(value: f64) -> String {
    if value > 0.0000001 {
        format!("+{} poin", number(value, 3))
    } else {
        format!("{} poin", number(value, 3))
    }
}

fn scenario_row(row: &Scenario) -> String {
    let marker = if row.is_actual { " *" } else { "" };
    format!(
        "{:>8}  {:>9}  {:>9}  {:>8}  {:>14}  {}",
        format!("{}{}", number(row.new_review_rating, 2), marker),
        option_count(row.required_reviews, "ulasan"),
        option_count(row.contacts, "pembeli"),
        option_months(row.months).replace(" bulan", ""),
        option_cost(row.total_cost),
        row.status.label()
    )
}

fn describe_buffer(buffer: &Buffer) -> (String, String) {
    let tolerated = match buffer.tolerated_one_star {
        Some(value) => format!("{} ulasan", number(value as f64, 0)),
        None => "Tidak tersedia".to_string(),
    };
    let recovery = option_recovery(buffer.recovery_five_star);
    (tolerated, recovery)
}

/// Human readable report.
pub fn text(report: &Report) -> String {
    let config = &report.config;
    let display = &report.display_plan;
    let exact = &report.exact_plan;
    let (tolerated, recovery) = describe_buffer(&report.buffer);
    let mut out = String::new();

    let _ = writeln!(out, "Kalkulator Target Rating Toko");
    let _ = writeln!(out, "=============================");
    let _ = writeln!(out);

    let _ = writeln!(out, "Input:");
    line(
        &mut out,
        "Rating sekarang",
        format!(
            "{} bintang ({} ulasan)",
            number(config.current_rating, 2),
            number(config.review_count as f64, 0)
        ),
    );
    line(
        &mut out,
        "Target rating tampil",
        number(config.target_rating, 2),
    );
    line(
        &mut out,
        "Rata-rata ulasan baru",
        format!("{} bintang", number(config.new_review_rating, 2)),
    );
    line(
        &mut out,
        "Pesanan selesai per bulan",
        format!("{} pesanan", number(config.orders_per_month as f64, 0)),
    );
    line(
        &mut out,
        "Tingkat respons ulasan",
        percent(config.response_rate_pct),
    );
    line(
        &mut out,
        "Biaya per pembeli dihubungi",
        rupiah(config.cost_per_contact as f64),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Posisi rating sekarang:");
    line(
        &mut out,
        "Total nilai bintang",
        number(report.rating_sum, 2),
    );
    line(
        &mut out,
        &format!("Ambang tampil target {}", number(config.target_rating, 2)),
        number(report.display_threshold, 3),
    );
    line(
        &mut out,
        "Selisih ke target",
        signed_points(report.gap_to_target),
    );
    line(
        &mut out,
        "Selisih ke ambang tampil",
        signed_points(report.gap_to_display),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Kebutuhan ulasan:");
    line(
        &mut out,
        &format!("Ulasan untuk tampil {}", number(config.target_rating, 2)),
        option_count(display.required_reviews, "ulasan"),
    );
    line(
        &mut out,
        "Total ulasan setelah tampil",
        option_count(display.total_reviews_after, "ulasan"),
    );
    line(
        &mut out,
        &format!(
            "Ulasan untuk rata-rata tepat {}",
            number(config.target_rating, 2)
        ),
        option_count(exact.required_reviews, "ulasan"),
    );
    line(
        &mut out,
        "Total ulasan setelah tepat",
        option_count(exact.total_reviews_after, "ulasan"),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Program permintaan ulasan:");
    line(
        &mut out,
        "Pembeli dihubungi (tampil)",
        option_count(display.contacts, "pembeli"),
    );
    line(
        &mut out,
        "Waktu ke target tampil",
        option_months(display.months),
    );
    line(
        &mut out,
        "Biaya per ulasan tambahan",
        rupiah(report.cost_per_review),
    );
    line(
        &mut out,
        "Total biaya ke target tampil",
        option_cost(display.total_cost),
    );
    line(
        &mut out,
        "Pembeli dihubungi (tepat)",
        option_count(exact.contacts, "pembeli"),
    );
    line(
        &mut out,
        "Waktu ke target tepat",
        option_months(exact.months),
    );
    line(
        &mut out,
        "Total biaya ke target tepat",
        option_cost(exact.total_cost),
    );

    let _ = writeln!(out);
    let _ = writeln!(out, "Batas bintang 1:");
    line(&mut out, "Bintang 1 yang ditoleransi", tolerated);
    line(&mut out, "Pemulihan setelah 1 bintang 1", recovery);
    line(&mut out, "Status", report.verdict.label());

    let _ = writeln!(out);
    let _ = writeln!(out, "Skenario rata-rata ulasan baru:");
    let _ = writeln!(
        out,
        "{:>8}  {:>9}  {:>9}  {:>8}  {:>14}  Status",
        "Rata-rata", "Ulasan", "Pembeli", "Bulan", "Biaya"
    );
    for row in &report.scenarios {
        let _ = writeln!(out, "{}", scenario_row(row));
    }
    let _ = writeln!(out, "* = rata-rata ulasan baru yang sedang dipakai");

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

fn write_plan_json(out: &mut String, plan: &Plan, last_field_has_value: bool) {
    let _ = writeln!(
        out,
        "    \"required_reviews\": {},",
        json_option_u64(plan.required_reviews)
    );
    let _ = writeln!(
        out,
        "    \"total_reviews_after\": {},",
        json_option_u64(plan.total_reviews_after)
    );
    let _ = writeln!(out, "    \"contacts\": {},", json_option_u64(plan.contacts));
    let _ = writeln!(out, "    \"months\": {},", json_option_float(plan.months));
    let _ = writeln!(
        out,
        "    \"total_cost\": {},",
        json_option_float(plan.total_cost)
    );
    if last_field_has_value {
        let _ = writeln!(out, "    \"status\": \"{}\",", escape(plan.status.label()));
    } else {
        let _ = writeln!(out, "    \"status\": \"{}\"", escape(plan.status.label()));
    }
}

/// Machine readable report.
pub fn json(report: &Report) -> String {
    let config = &report.config;
    let mut out = String::new();

    out.push_str("{\n");
    out.push_str("  \"config\": {\n");
    let _ = writeln!(
        out,
        "    \"current_rating\": {},",
        json_float(config.current_rating)
    );
    let _ = writeln!(out, "    \"review_count\": {},", config.review_count);
    let _ = writeln!(
        out,
        "    \"target_rating\": {},",
        json_float(config.target_rating)
    );
    let _ = writeln!(
        out,
        "    \"new_review_rating\": {},",
        json_float(config.new_review_rating)
    );
    let _ = writeln!(
        out,
        "    \"orders_per_month\": {},",
        config.orders_per_month
    );
    let _ = writeln!(
        out,
        "    \"response_rate_pct\": {},",
        json_float(config.response_rate_pct)
    );
    let _ = writeln!(out, "    \"cost_per_contact\": {}", config.cost_per_contact);
    out.push_str("  },\n");

    out.push_str("  \"current\": {\n");
    let _ = writeln!(
        out,
        "    \"rating_sum\": {},",
        json_float(report.rating_sum)
    );
    let _ = writeln!(
        out,
        "    \"display_threshold\": {},",
        json_float(report.display_threshold)
    );
    let _ = writeln!(
        out,
        "    \"gap_to_target\": {},",
        json_float(report.gap_to_target)
    );
    let _ = writeln!(
        out,
        "    \"gap_to_display_target\": {}",
        json_float(report.gap_to_display)
    );
    out.push_str("  },\n");

    out.push_str("  \"display_target\": {\n");
    write_plan_json(&mut out, &report.display_plan, true);
    let _ = writeln!(
        out,
        "    \"cost_per_review\": {}",
        json_float(report.cost_per_review)
    );
    out.push_str("  },\n");

    out.push_str("  \"exact_target\": {\n");
    write_plan_json(&mut out, &report.exact_plan, false);
    out.push_str("  },\n");

    out.push_str("  \"buffer\": {\n");
    let _ = writeln!(
        out,
        "    \"tolerated_one_star\": {},",
        json_option_u64(report.buffer.tolerated_one_star)
    );
    let _ = writeln!(
        out,
        "    \"recovery_five_star\": {}",
        json_option_u64(report.buffer.recovery_five_star)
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
        let _ = writeln!(
            out,
            "      \"new_review_rating\": {},",
            json_float(row.new_review_rating)
        );
        let _ = writeln!(
            out,
            "      \"required_reviews\": {},",
            json_option_u64(row.required_reviews)
        );
        let _ = writeln!(
            out,
            "      \"contacts\": {},",
            json_option_u64(row.contacts)
        );
        let _ = writeln!(out, "      \"months\": {},", json_option_float(row.months));
        let _ = writeln!(
            out,
            "      \"total_cost\": {},",
            json_option_float(row.total_cost)
        );
        let _ = writeln!(out, "      \"is_actual\": {},", row.is_actual);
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

fn csv_plan_row(kind: &str, report: &Report, plan: &Plan, new_rating: f64) -> String {
    format!(
        "{},{},{},{},{},{},{},{}",
        kind,
        decimal(report.config.target_rating, 2),
        decimal(new_rating, 2),
        csv_option_u64(plan.required_reviews),
        csv_option_u64(plan.contacts),
        csv_option_decimal(plan.months, 2),
        csv_option_decimal(plan.total_cost, 0),
        plan.status.label()
    )
}

/// CSV with target summary rows and new-review-rating scenarios.
pub fn csv(report: &Report) -> String {
    let mut out = String::new();
    let _ = writeln!(
        out,
        "jenis,target,rating_baru,ulasan_dibutuhkan,pembeli_dihubungi,bulan,biaya_total,status"
    );

    let _ = writeln!(
        out,
        "{}",
        csv_plan_row(
            "tampil",
            report,
            &report.display_plan,
            report.config.new_review_rating
        )
    );
    let _ = writeln!(
        out,
        "{}",
        csv_plan_row(
            "tepat",
            report,
            &report.exact_plan,
            report.config.new_review_rating
        )
    );
    for row in &report.scenarios {
        let kind = format!("skenario_{}", decimal(row.new_review_rating, 2));
        let plan = Plan {
            required_reviews: row.required_reviews,
            total_reviews_after: None,
            contacts: row.contacts,
            months: row.months,
            total_cost: row.total_cost,
            status: row.status,
        };
        let _ = writeln!(
            out,
            "{}",
            csv_plan_row(&kind, report, &plan, row.new_review_rating)
        );
    }

    out
}

#[cfg(test)]
mod tests {
    use super::{csv, json, text};
    use crate::rating::{analyze, Config};

    fn report() -> crate::rating::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn text_contains_the_main_sections_and_numbers() {
        let output = text(&report());
        assert!(output.contains("Kalkulator Target Rating Toko"));
        assert!(output.contains("Posisi rating sekarang"));
        assert!(output.contains("Kebutuhan ulasan"));
        assert!(output.contains("Program permintaan ulasan"));
        assert!(output.contains("Batas bintang 1"));
        assert!(output.contains("Skenario rata-rata ulasan baru"));
        assert!(output.contains("Ulasan untuk tampil 4,80"));
        assert!(output.contains("115 ulasan"));
        assert!(output.contains("120 ulasan"));
        assert!(output.contains("1.150 pembeli"));
        assert!(output.contains("Rp 1.725.000"));
        assert!(output.contains("Rp 1.800.000"));
        assert!(output.contains("18 ulasan bintang 5"));
        assert!(output.contains("Wajar"));
        assert!(output.contains("Rekomendasi:"));
    }

    #[test]
    fn text_marks_the_actual_scenario() {
        let output = text(&report());
        assert!(output.contains("5,00 *"));
        assert!(output.contains("* = rata-rata ulasan baru yang sedang dipakai"));
    }

    #[test]
    fn text_shows_impossible_target_messages() {
        let mut config = Config::new();
        config.new_review_rating = 4.5;
        let report = analyze(&config).expect("low average is valid");
        let output = text(&report);
        assert!(output.contains("Tidak mungkin"));
        assert!(output.contains("Tidak tersedia"));
        assert!(output.contains("tidak mungkin dicapai dengan rata-rata ulasan baru 4,50"));
    }

    #[test]
    fn json_contains_expected_fields_and_values() {
        let output = json(&report());
        assert!(output.contains("\"current_rating\": 4.6"));
        assert!(output.contains("\"review_count\": 120"));
        assert!(output.contains("\"target_rating\": 4.8"));
        assert!(output.contains("\"rating_sum\": 552"));
        assert!(output.contains("\"display_threshold\": 4.795"));
        assert!(output.contains("\"required_reviews\": 115"));
        assert!(output.contains("\"total_reviews_after\": 235"));
        assert!(output.contains("\"contacts\": 1150"));
        assert!(output.contains("\"months\": 5.75"));
        assert!(output.contains("\"total_cost\": 1725000"));
        assert!(output.contains("\"cost_per_review\": 15000"));
        assert!(output.contains("\"tolerated_one_star\": 0"));
        assert!(output.contains("\"recovery_five_star\": 18"));
        assert!(output.contains("\"verdict\": \"Wajar\""));
        assert!(output.contains("\"recommendation\":"));
    }

    #[test]
    fn json_has_null_when_target_is_impossible() {
        let mut config = Config::new();
        config.new_review_rating = 4.5;
        let report = analyze(&config).expect("low average is valid");
        let output = json(&report);
        assert!(output.contains("\"required_reviews\": null"));
        assert!(output.contains("\"months\": null"));
        assert!(output.contains("\"tolerated_one_star\": null"));
        assert!(output.contains("\"verdict\": \"Tidak mungkin\""));
    }

    #[test]
    fn csv_contains_a_header_and_expected_rows() {
        let output = csv(&report());
        assert!(output.starts_with(
            "jenis,target,rating_baru,ulasan_dibutuhkan,pembeli_dihubungi,bulan,biaya_total,status"
        ));
        assert!(output.contains("tampil,4.80,5.00,115,1150,5.75,1725000,Wajar"));
        assert!(output.contains("tepat,4.80,5.00,120,1200,6.00,1800000,Wajar"));
        assert!(output.contains("skenario_5.00,4.80,5.00,115,1150,5.75,1725000,Wajar"));
        assert!(output.contains("skenario_4.90,4.80,4.90,223,2230,11.15,3345000,Lama"));
        assert!(output.contains("skenario_4.80,4.80,4.80,4680,46800,234.00,70200000,Sangat lama"));
        assert_eq!(output.lines().count(), 6);
    }

    #[test]
    fn csv_leaves_blank_cells_when_target_is_impossible() {
        let mut config = Config::new();
        config.new_review_rating = 4.5;
        let report = analyze(&config).expect("low average is valid");
        let output = csv(&report);
        assert!(output.contains("tampil,4.80,4.50,,,,,Tidak mungkin"));
        assert!(output.contains("skenario_4.50,4.80,4.50,,,,,Tidak mungkin"));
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
