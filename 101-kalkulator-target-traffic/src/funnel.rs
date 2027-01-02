//! Pure traffic and conversion math: revenue gap, visitor and conversion
//! targets, ad budget limit, scenarios and recommendation. No I/O happens here.

use crate::format;

const EPSILON: f64 = 1e-9;
const MAX_VISITORS: u64 = 1_000_000_000_000;
const MAX_ORDERS: u64 = 1_000_000_000_000;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Config {
    pub visitors: u64,
    pub conversion_pct: f64,
    pub average_order_value: i64,
    pub target_revenue: i64,
    pub cost_per_visit: i64,
    pub gross_margin_pct: f64,
}

impl Config {
    pub fn new() -> Self {
        Self {
            visitors: 12_000,
            conversion_pct: 1.8,
            average_order_value: 85_000,
            target_revenue: 25_000_000,
            cost_per_visit: 250,
            gross_margin_pct: 30.0,
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    Tercapai,
    Ringan,
    Sedang,
    Berat,
    SangatBerat,
    TidakMungkin,
}

impl Verdict {
    pub fn label(self) -> &'static str {
        match self {
            Self::Tercapai => "Tercapai",
            Self::Ringan => "Ringan",
            Self::Sedang => "Sedang",
            Self::Berat => "Berat",
            Self::SangatBerat => "Sangat berat",
            Self::TidakMungkin => "Tidak mungkin",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProfitStatus {
    Sehat,
    Rugi,
}

impl ProfitStatus {
    pub fn label(self) -> &'static str {
        match self {
            Self::Sehat => "Sehat",
            Self::Rugi => "Rugi",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Current {
    pub expected_orders: f64,
    pub revenue: f64,
    pub visitors_per_day: f64,
    pub orders_per_day: f64,
    pub gap_to_target: f64,
    pub gap_to_target_pct: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TargetPlan {
    pub orders_needed: u64,
    pub required_conversion_pct: f64,
    pub conversion_uplift_points: f64,
    pub conversion_uplift_pct: f64,
    pub visitors_needed: Option<u64>,
    pub extra_visitors: Option<u64>,
    pub visitor_multiple: Option<f64>,
    pub extra_visit_budget: Option<f64>,
    pub planned_visit_budget: Option<f64>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Profit {
    pub profit_per_order: f64,
    pub max_cost_per_visit: f64,
    pub break_even_conversion_pct: f64,
    pub current_visit_budget: f64,
    pub current_contribution: f64,
    pub incremental_contribution: Option<f64>,
    pub planned_contribution: Option<f64>,
    pub status: ProfitStatus,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Scenario {
    pub key: &'static str,
    pub name: &'static str,
    pub conversion_pct: f64,
    pub visitors_needed: Option<u64>,
    pub extra_visitors: Option<u64>,
    pub extra_visit_budget: Option<f64>,
    pub status: Verdict,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Report {
    pub config: Config,
    pub current: Current,
    pub target: TargetPlan,
    pub profit: Profit,
    pub verdict: Verdict,
    pub scenarios: Vec<Scenario>,
    pub recommendation: String,
}

fn check_f64(name: &str, value: f64, min: f64, max: f64) -> Result<(), String> {
    if !value.is_finite() {
        return Err(format!("{name} harus angka yang valid."));
    }
    if !(min..=max).contains(&value) {
        return Err(format!(
            "{name} harus antara {} dan {}.",
            format::number(min, 2),
            format::number(max, 2)
        ));
    }
    Ok(())
}

fn check_i64(name: &str, value: i64, min: i64, max: i64) -> Result<(), String> {
    if value < min || value > max {
        return Err(format!(
            "{name} harus antara {} dan {}.",
            format::number(min as f64, 0),
            format::number(max as f64, 0)
        ));
    }
    Ok(())
}

pub fn validate(config: &Config) -> Result<(), String> {
    if config.visitors < 1 || config.visitors > 1_000_000_000 {
        return Err("Pengunjung per bulan harus antara 1 dan 1.000.000.000.".to_string());
    }
    check_f64("Konversi persen", config.conversion_pct, 0.01, 100.0)?;
    check_i64(
        "Nilai pesanan rata-rata",
        config.average_order_value,
        1,
        1_000_000_000,
    )?;
    check_i64("Target omzet", config.target_revenue, 1, 1_000_000_000_000)?;
    check_i64(
        "Biaya per kunjungan",
        config.cost_per_visit,
        0,
        1_000_000_000,
    )?;
    check_f64("Margin kotor persen", config.gross_margin_pct, 1.0, 100.0)?;
    Ok(())
}

fn ceil_bounded(value: f64, max: u64) -> Option<u64> {
    if !value.is_finite() {
        return None;
    }
    if value <= 0.0 {
        return Some(0);
    }
    let rounded = (value - EPSILON).ceil();
    if !rounded.is_finite() || rounded < 0.0 || rounded > max as f64 {
        return None;
    }
    Some(rounded as u64)
}

fn classify_ratio(ratio: f64) -> Verdict {
    if ratio <= 1.25 + EPSILON {
        Verdict::Ringan
    } else if ratio <= 2.0 + EPSILON {
        Verdict::Sedang
    } else if ratio <= 4.0 + EPSILON {
        Verdict::Berat
    } else {
        Verdict::SangatBerat
    }
}

fn build_scenarios(config: &Config, plan: &TargetPlan, verdict: Verdict) -> Vec<Scenario> {
    if verdict == Verdict::Tercapai {
        let cases = [
            ("fokus_pengunjung", "Fokus pengunjung"),
            ("fokus_konversi", "Fokus konversi"),
            ("seimbang_25", "Seimbang (+25%)"),
        ];
        return cases
            .iter()
            .map(|(key, name)| Scenario {
                key,
                name,
                conversion_pct: config.conversion_pct,
                visitors_needed: Some(config.visitors),
                extra_visitors: Some(0),
                extra_visit_budget: Some(0.0),
                status: Verdict::Tercapai,
            })
            .collect();
    }

    let visitors = config.visitors as f64;
    let cost_per_visit = config.cost_per_visit as f64;
    let mut scenarios = Vec::new();

    scenarios.push(Scenario {
        key: "fokus_pengunjung",
        name: "Fokus pengunjung",
        conversion_pct: config.conversion_pct,
        visitors_needed: plan.visitors_needed,
        extra_visitors: plan.extra_visitors,
        extra_visit_budget: plan.extra_visit_budget,
        status: verdict,
    });

    let conversion_status =
        if plan.required_conversion_pct > 100.0 + EPSILON || plan.visitors_needed.is_none() {
            Verdict::TidakMungkin
        } else {
            let ratio = plan.required_conversion_pct / config.conversion_pct;
            classify_ratio(ratio.max(1.0))
        };
    scenarios.push(Scenario {
        key: "fokus_konversi",
        name: "Fokus konversi",
        conversion_pct: plan.required_conversion_pct,
        visitors_needed: Some(config.visitors),
        extra_visitors: Some(0),
        extra_visit_budget: Some(0.0),
        status: conversion_status,
    });

    let balanced_visitors = ceil_bounded(visitors * 1.25, MAX_VISITORS).unwrap_or(config.visitors);
    let balanced_conversion = plan.orders_needed as f64 / balanced_visitors as f64 * 100.0;
    let balanced_extra = balanced_visitors.saturating_sub(config.visitors);
    let balanced_budget = balanced_extra as f64 * cost_per_visit;
    let balanced_status = if balanced_conversion > 100.0 + EPSILON || plan.visitors_needed.is_none()
    {
        Verdict::TidakMungkin
    } else {
        let traffic_ratio = balanced_visitors as f64 / visitors;
        let conversion_ratio = balanced_conversion / config.conversion_pct;
        classify_ratio(traffic_ratio.max(conversion_ratio).max(1.0))
    };
    scenarios.push(Scenario {
        key: "seimbang_25",
        name: "Seimbang (+25%)",
        conversion_pct: balanced_conversion,
        visitors_needed: Some(balanced_visitors),
        extra_visitors: Some(balanced_extra),
        extra_visit_budget: Some(balanced_budget),
        status: balanced_status,
    });

    scenarios
}

fn build_recommendation(report: &Report) -> String {
    let config = &report.config;
    let current = &report.current;
    let target = &report.target;
    let profit = &report.profit;
    let target_revenue = config.target_revenue as f64;

    if report.verdict == Verdict::Tercapai {
        return format!(
            "Omzet bulan ini {} sudah memenuhi target {}. Tidak perlu menambah pengunjung \
             atau konversi. Pertahankan konversi minimal {} dan jaga biaya per kunjungan \
             di bawah {}.",
            format::rupiah(current.revenue),
            format::rupiah(target_revenue),
            format::percent(target.required_conversion_pct),
            format::rupiah(profit.max_cost_per_visit)
        );
    }

    let visitors_text = match target.visitors_needed {
        Some(value) => format!("{} pengunjung", format::number(value as f64, 0)),
        None => "lebih dari 1 triliun pengunjung".to_string(),
    };
    let extra_text = match target.extra_visitors {
        Some(value) => format!("tambahan {} pengunjung", format::number(value as f64, 0)),
        None => "tambahan pengunjung di luar batas hitung".to_string(),
    };
    let extra_budget_phrase = match target.extra_visit_budget {
        Some(value) => format!("biaya iklan tambahan {}", format::rupiah(value)),
        None => "biaya iklan tambahan tidak tersedia".to_string(),
    };

    let base = format!(
        "Untuk mencapai omzet {} dibutuhkan {} pesanan per bulan. Dengan konversi tetap, \
         butuh {} ({}), yaitu {}. Alternatifnya naikkan konversi ke {} ({} poin) atau \
         pakai rencana seimbang. Biaya per kunjungan saat ini {} dan batas agar tetap \
         untung {}.",
        format::rupiah(target_revenue),
        format::number(target.orders_needed as f64, 0),
        visitors_text,
        extra_text,
        extra_budget_phrase,
        format::percent(target.required_conversion_pct),
        format::number(target.conversion_uplift_points, 2),
        format::rupiah(config.cost_per_visit as f64),
        format::rupiah(profit.max_cost_per_visit)
    );

    if profit.status == ProfitStatus::Rugi {
        return format!(
            "{base} Status iklan Rugi: turunkan biaya per kunjungan atau naikkan konversi \
             minimal {} agar impas iklan.",
            format::percent(profit.break_even_conversion_pct)
        );
    }

    match report.scenarios.last() {
        Some(balanced) => format!(
            "{base} Status iklan Sehat. Rencana seimbang memakai {} pengunjung dengan \
             konversi {}.",
            format::number(
                balanced.visitors_needed.unwrap_or(config.visitors) as f64,
                0
            ),
            format::percent(balanced.conversion_pct)
        ),
        None => format!("{base} Status iklan Sehat."),
    }
}

pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;

    let visitors = config.visitors as f64;
    let conversion_fraction = config.conversion_pct / 100.0;
    let average_order_value = config.average_order_value as f64;
    let target_revenue = config.target_revenue as f64;
    let cost_per_visit = config.cost_per_visit as f64;
    let margin_fraction = config.gross_margin_pct / 100.0;

    let expected_orders = visitors * conversion_fraction;
    let revenue = expected_orders * average_order_value;
    let achieved = revenue + EPSILON >= target_revenue;
    let gap_to_target = (target_revenue - revenue).max(0.0);
    let gap_to_target_pct = if target_revenue > 0.0 {
        gap_to_target / target_revenue * 100.0
    } else {
        0.0
    };

    let current = Current {
        expected_orders,
        revenue,
        visitors_per_day: visitors / 30.0,
        orders_per_day: expected_orders / 30.0,
        gap_to_target,
        gap_to_target_pct,
    };

    let orders_needed = ceil_bounded(target_revenue / average_order_value, MAX_ORDERS)
        .ok_or_else(|| "Jumlah pesanan yang dibutuhkan melebihi batas hitung.".to_string())?;
    let required_conversion_pct = orders_needed as f64 / visitors * 100.0;
    let conversion_uplift_points = required_conversion_pct - config.conversion_pct;
    let conversion_uplift_pct = conversion_uplift_points / config.conversion_pct * 100.0;

    let raw_visitors_needed = orders_needed as f64 / conversion_fraction;
    let visitors_needed = if achieved {
        Some(config.visitors)
    } else {
        ceil_bounded(raw_visitors_needed, MAX_VISITORS)
    };
    let extra_visitors = visitors_needed.map(|value| value.saturating_sub(config.visitors));
    let visitor_multiple = visitors_needed.map(|value| value as f64 / visitors);
    let extra_visit_budget = extra_visitors.map(|value| value as f64 * cost_per_visit);
    let planned_visit_budget = visitors_needed.map(|value| value as f64 * cost_per_visit);

    let target = TargetPlan {
        orders_needed,
        required_conversion_pct,
        conversion_uplift_points,
        conversion_uplift_pct,
        visitors_needed,
        extra_visitors,
        visitor_multiple,
        extra_visit_budget,
        planned_visit_budget,
    };

    let profit_per_order = average_order_value * margin_fraction;
    let max_cost_per_visit = profit_per_order * conversion_fraction;
    let break_even_conversion_pct = cost_per_visit / profit_per_order * 100.0;
    let current_visit_budget = visitors * cost_per_visit;
    let current_contribution = revenue * margin_fraction - current_visit_budget;
    let (incremental_contribution, planned_contribution) =
        match (extra_visit_budget, planned_visit_budget) {
            (Some(extra_budget), Some(planned_budget)) => {
                let planned_revenue = revenue.max(target_revenue);
                let incremental = (planned_revenue - revenue) * margin_fraction - extra_budget;
                let planned = planned_revenue * margin_fraction - planned_budget;
                (Some(incremental), Some(planned))
            }
            _ => (None, None),
        };
    let status = if cost_per_visit <= max_cost_per_visit + EPSILON {
        ProfitStatus::Sehat
    } else {
        ProfitStatus::Rugi
    };
    let profit = Profit {
        profit_per_order,
        max_cost_per_visit,
        break_even_conversion_pct,
        current_visit_budget,
        current_contribution,
        incremental_contribution,
        planned_contribution,
        status,
    };

    let verdict = if achieved {
        Verdict::Tercapai
    } else {
        match visitors_needed {
            Some(value) => classify_ratio(value as f64 / visitors),
            None => Verdict::TidakMungkin,
        }
    };
    let scenarios = build_scenarios(config, &target, verdict);

    let mut report = Report {
        config: *config,
        current,
        target,
        profit,
        verdict,
        scenarios,
        recommendation: String::new(),
    };
    report.recommendation = build_recommendation(&report);
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::{analyze, Config, ProfitStatus, Verdict};

    fn default_report() -> super::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn default_report_matches_hand_calculation() {
        let report = default_report();
        assert_eq!(report.target.orders_needed, 295);
        assert!((report.current.expected_orders - 216.0).abs() < 1e-6);
        assert!((report.current.revenue - 18_360_000.0).abs() < 1e-6);
        assert!((report.current.gap_to_target - 6_640_000.0).abs() < 1e-6);
        assert!((report.current.gap_to_target_pct - 26.56).abs() < 1e-6);
        assert!((report.target.required_conversion_pct - 2.458_333_333).abs() < 1e-6);
        assert!((report.target.conversion_uplift_points - 0.658_333_333).abs() < 1e-6);
        assert_eq!(report.target.visitors_needed, Some(16_389));
        assert_eq!(report.target.extra_visitors, Some(4_389));
        assert_eq!(report.target.extra_visit_budget, Some(1_097_250.0));
        assert_eq!(report.target.planned_visit_budget, Some(4_097_250.0));
        assert_eq!(report.verdict, Verdict::Sedang);
    }

    #[test]
    fn default_profit_metrics_are_consistent() {
        let report = default_report();
        assert!((report.profit.profit_per_order - 25_500.0).abs() < 1e-6);
        assert!((report.profit.max_cost_per_visit - 459.0).abs() < 1e-6);
        assert!((report.profit.current_visit_budget - 3_000_000.0).abs() < 1e-6);
        assert!((report.profit.current_contribution - 2_508_000.0).abs() < 1e-6);
        assert!((report.profit.incremental_contribution.unwrap() - 894_750.0).abs() < 1e-6);
        assert!((report.profit.planned_contribution.unwrap() - 3_402_750.0).abs() < 1e-6);
        assert_eq!(report.profit.status, ProfitStatus::Sehat);
    }

    #[test]
    fn default_scenarios_have_expected_rows() {
        let report = default_report();
        assert_eq!(report.scenarios.len(), 3);
        let visitors = &report.scenarios[0];
        assert_eq!(visitors.key, "fokus_pengunjung");
        assert_eq!(visitors.visitors_needed, Some(16_389));
        assert_eq!(visitors.extra_visitors, Some(4_389));
        assert_eq!(visitors.status, Verdict::Sedang);
        let conversion = &report.scenarios[1];
        assert_eq!(conversion.key, "fokus_konversi");
        assert_eq!(conversion.visitors_needed, Some(12_000));
        assert_eq!(conversion.extra_visitors, Some(0));
        assert_eq!(conversion.status, Verdict::Sedang);
        let balanced = &report.scenarios[2];
        assert_eq!(balanced.key, "seimbang_25");
        assert_eq!(balanced.visitors_needed, Some(15_000));
        assert!((balanced.conversion_pct - 1.966_666_667).abs() < 1e-6);
        assert_eq!(balanced.extra_visit_budget, Some(750_000.0));
        assert_eq!(balanced.status, Verdict::Ringan);
    }

    #[test]
    fn already_achieved_target_reports_zero_extra() {
        let mut config = Config::new();
        config.target_revenue = 15_000_000;
        let report = analyze(&config).expect("low target is valid");
        assert_eq!(report.verdict, Verdict::Tercapai);
        assert_eq!(report.current.gap_to_target, 0.0);
        assert_eq!(report.target.extra_visitors, Some(0));
        assert_eq!(report.target.extra_visit_budget, Some(0.0));
        assert!(report.target.conversion_uplift_points < 0.0);
        assert_eq!(report.profit.incremental_contribution, Some(0.0));
        for scenario in &report.scenarios {
            assert_eq!(scenario.status, Verdict::Tercapai);
            assert_eq!(scenario.extra_visitors, Some(0));
        }
        assert!(report.recommendation.contains("sudah memenuhi target"));
    }

    #[test]
    fn target_just_above_current_uses_light_status() {
        let mut config = Config::new();
        config.target_revenue = 20_000_000;
        let report = analyze(&config).expect("moderate target is valid");
        assert_eq!(report.target.orders_needed, 236);
        assert!(report.verdict == Verdict::Ringan || report.verdict == Verdict::Sedang);
        assert!(report.verdict != Verdict::Tercapai);
    }

    #[test]
    fn impossible_conversion_only_plan_is_flagged() {
        let mut config = Config::new();
        config.visitors = 100;
        config.conversion_pct = 1.0;
        config.average_order_value = 50_000;
        config.target_revenue = 10_000_000;
        let report = analyze(&config).expect("high target is valid");
        assert_eq!(report.target.required_conversion_pct, 200.0);
        assert_eq!(report.scenarios[1].status, Verdict::TidakMungkin);
        assert_eq!(report.scenarios[0].status, Verdict::SangatBerat);
    }

    #[test]
    fn visitors_needed_past_cap_is_unavailable() {
        let mut config = Config::new();
        config.visitors = 1;
        config.conversion_pct = 0.01;
        config.average_order_value = 1;
        config.target_revenue = 1_000_000_000_000;
        let report = analyze(&config).expect("extreme target is valid");
        assert_eq!(report.verdict, Verdict::TidakMungkin);
        assert_eq!(report.target.visitors_needed, None);
        assert_eq!(report.target.extra_visitors, None);
        assert_eq!(report.profit.incremental_contribution, None);
        assert!(report.profit.planned_contribution.is_none());
    }

    #[test]
    fn expensive_traffic_flags_ad_loss() {
        let mut config = Config::new();
        config.cost_per_visit = 1_000;
        let report = analyze(&config).expect("valid config");
        assert_eq!(report.profit.status, ProfitStatus::Rugi);
        assert!(report.recommendation.contains("Status iklan Rugi"));
    }

    #[test]
    fn zero_cost_per_visit_is_healthy() {
        let mut config = Config::new();
        config.cost_per_visit = 0;
        let report = analyze(&config).expect("free traffic is valid");
        assert_eq!(report.profit.status, ProfitStatus::Sehat);
        assert_eq!(report.profit.current_visit_budget, 0.0);
        assert_eq!(report.target.extra_visit_budget, Some(0.0));
    }

    #[test]
    fn target_five_times_current_is_very_heavy() {
        let mut config = Config::new();
        config.target_revenue = 90_000_000;
        let report = analyze(&config).expect("valid config");
        assert_eq!(report.verdict, Verdict::SangatBerat);
    }

    #[test]
    fn validation_rejects_bad_inputs() {
        let mut config = Config::new();
        config.visitors = 0;
        assert!(analyze(&config).is_err());

        let mut config = Config::new();
        config.conversion_pct = 0.0;
        assert!(analyze(&config).is_err());

        let mut config = Config::new();
        config.conversion_pct = f64::NAN;
        assert!(analyze(&config).is_err());

        let mut config = Config::new();
        config.average_order_value = 0;
        assert!(analyze(&config).is_err());

        let mut config = Config::new();
        config.target_revenue = -1;
        assert!(analyze(&config).is_err());

        let mut config = Config::new();
        config.cost_per_visit = -1;
        assert!(analyze(&config).is_err());

        let mut config = Config::new();
        config.gross_margin_pct = 0.0;
        assert!(analyze(&config).is_err());
    }

    #[test]
    fn recommendation_mentions_key_numbers_without_dashes() {
        let report = default_report();
        assert!(report.recommendation.contains("Rp 25.000.000"));
        assert!(report.recommendation.contains("295 pesanan"));
        assert!(report.recommendation.contains("16.389 pengunjung"));
        assert!(report.recommendation.contains("Rp 1.097.250"));
        assert!(!report.recommendation.contains('\u{2014}'));
        assert!(!report.recommendation.contains('\u{2013}'));
    }
}
