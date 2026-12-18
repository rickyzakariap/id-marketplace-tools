//! Pure insurance economics: premium, expected claims, break-even risk and
//! monthly cost comparison. No I/O happens here.

use crate::format;

const SCENARIO_RISKS: [f64; 7] = [0.2, 0.5, 1.0, 1.5, 2.0, 3.0, 5.0];
const EPSILON: f64 = 1e-9;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Config {
    pub orders_per_month: u32,
    pub item_value: i64,
    pub premium_pct: f64,
    pub premium_min: i64,
    pub coverage_cap: i64,
    pub deductible: i64,
    pub risk_pct: f64,
    pub average_loss: i64,
    pub approval_pct: f64,
    pub claim_admin: i64,
}

impl Config {
    pub fn new() -> Self {
        Self {
            orders_per_month: 2_000,
            item_value: 250_000,
            premium_pct: 0.5,
            premium_min: 1_000,
            coverage_cap: 1_000_000,
            deductible: 0,
            risk_pct: 1.0,
            average_loss: 260_000,
            approval_pct: 85.0,
            claim_admin: 15_000,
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
    Layak,
    LayakTipis,
    TidakLayak,
}

impl Verdict {
    pub fn label(self) -> &'static str {
        match self {
            Self::Layak => "Layak",
            Self::LayakTipis => "Layak tipis",
            Self::TidakLayak => "Tidak layak",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Scenario {
    pub risk_pct: f64,
    pub incidents: f64,
    pub premium_monthly: f64,
    pub claim_admin_monthly: f64,
    pub recovery_monthly: f64,
    pub cost_without: f64,
    pub cost_with: f64,
    pub savings: f64,
    pub is_actual: bool,
    pub verdict: Verdict,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Report {
    pub config: Config,
    pub premium_per_order: f64,
    pub premium_monthly: f64,
    pub premium_yearly: f64,
    pub incidents_monthly: f64,
    pub approved_claims: f64,
    pub rejected_claims: f64,
    pub compensation_per_claim: f64,
    pub coverage_gap_per_claim: f64,
    pub recovery_monthly: f64,
    pub claim_admin_monthly: f64,
    pub cost_without_monthly: f64,
    pub cost_with_monthly: f64,
    pub savings_monthly: f64,
    pub savings_yearly: f64,
    pub break_even_risk_pct: Option<f64>,
    pub max_premium_per_order: f64,
    pub max_premium_monthly: f64,
    pub premium_ratio: Option<f64>,
    pub verdict: Verdict,
    pub scenarios: Vec<Scenario>,
    pub recommendation: String,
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

fn check_f64(name: &str, value: f64, min: f64, max: f64) -> Result<(), String> {
    if !value.is_finite() {
        return Err(format!("{name} harus angka yang valid."));
    }
    if !(min..=max).contains(&value) {
        return Err(format!(
            "{name} harus antara {} dan {}.",
            format::number(min, 0),
            format::number(max, 0)
        ));
    }
    Ok(())
}

pub fn validate(config: &Config) -> Result<(), String> {
    check_i64(
        "Pesanan per bulan",
        i64::from(config.orders_per_month),
        1,
        10_000_000,
    )?;
    check_i64("Nilai barang", config.item_value, 1, 1_000_000_000)?;
    check_f64("Premi persen", config.premium_pct, 0.0, 100.0)?;
    check_i64("Premi minimum", config.premium_min, 0, 100_000_000)?;
    check_i64("Batas ganti", config.coverage_cap, 1, 1_000_000_000)?;
    check_i64("Potongan klaim", config.deductible, 0, 1_000_000_000)?;
    check_f64("Risiko klaim", config.risk_pct, 0.0, 100.0)?;
    check_i64("Kerugian rata-rata", config.average_loss, 0, 1_000_000_000)?;
    check_f64("Klaim disetujui", config.approval_pct, 0.0, 100.0)?;
    check_i64("Biaya klaim", config.claim_admin, 0, 100_000_000)?;

    if config.deductible > config.coverage_cap {
        return Err("Potongan klaim tidak boleh lebih besar dari batas ganti.".to_string());
    }

    Ok(())
}

fn premium_per_order(config: &Config) -> f64 {
    let proportional = config.item_value as f64 * config.premium_pct / 100.0;
    proportional.max(config.premium_min as f64)
}

fn compensation_per_claim(config: &Config) -> f64 {
    let base = (config.item_value as f64)
        .min(config.coverage_cap as f64)
        .min(config.average_loss as f64);
    (base - config.deductible as f64).max(0.0)
}

fn net_recovery_per_incident(config: &Config) -> f64 {
    let approval = config.approval_pct / 100.0;
    approval * compensation_per_claim(config) - config.claim_admin as f64
}

fn classify(savings: f64, premium_monthly: f64) -> Verdict {
    if savings <= EPSILON {
        Verdict::TidakLayak
    } else if premium_monthly > 0.0 && savings < 0.2 * premium_monthly {
        Verdict::LayakTipis
    } else {
        Verdict::Layak
    }
}

fn scenario_at(config: &Config, risk_pct: f64, is_actual: bool) -> Scenario {
    let premium_monthly = premium_per_order(config) * f64::from(config.orders_per_month);
    let incidents = f64::from(config.orders_per_month) * risk_pct / 100.0;
    let approved = incidents * config.approval_pct / 100.0;
    let recovery = approved * compensation_per_claim(config);
    let claim_admin = incidents * config.claim_admin as f64;
    let cost_without = incidents * config.average_loss as f64;
    let cost_with = premium_monthly + claim_admin + cost_without - recovery;
    let savings = cost_without - cost_with;
    let verdict = classify(savings, premium_monthly);

    Scenario {
        risk_pct,
        incidents,
        premium_monthly,
        claim_admin_monthly: claim_admin,
        recovery_monthly: recovery,
        cost_without,
        cost_with,
        savings,
        is_actual,
        verdict,
    }
}

fn build_recommendation(report: &Report) -> String {
    let break_even = match report.break_even_risk_pct {
        Some(value) => format!("{} per pesanan", format::percent(value)),
        None => "tidak tercapai".to_string(),
    };
    let max_premium = if report.max_premium_per_order > 0.0 {
        format!(
            "{} per pesanan atau {} per bulan",
            format::rupiah(report.max_premium_per_order),
            format::rupiah(report.max_premium_monthly)
        )
    } else {
        "tidak ada premi yang menutup biaya klaim".to_string()
    };

    match report.verdict {
        Verdict::Layak => format!(
            "Asuransi layak dibeli untuk data ini. Perkiraan penghematan {} per bulan atau {} per tahun setelah premi dan biaya klaim. Titik impas risiko {}, sedangkan risiko saat ini {}. Premi maksimum yang masih layak {}.",
            format::rupiah(report.savings_monthly),
            format::rupiah(report.savings_yearly),
            break_even,
            format::percent(report.config.risk_pct),
            max_premium
        ),
        Verdict::LayakTipis => format!(
            "Manfaat asuransi tipis. Penghematan {} per bulan atau {} per tahun, kurang dari 20 persen premi. Pertimbangkan hanya untuk produk rentan atau negosiasi premi sampai {}.",
            format::rupiah(report.savings_monthly),
            format::rupiah(report.savings_yearly),
            max_premium
        ),
        Verdict::TidakLayak => format!(
            "Asuransi belum layak untuk data ini. Premi dan biaya klaim lebih besar {} per bulan dari pemulihan. Titik impas risiko {}, sedangkan risiko saat ini {}. Batas premi yang masih layak {}.",
            format::rupiah((-report.savings_monthly).max(0.0)),
            break_even,
            format::percent(report.config.risk_pct),
            max_premium
        ),
    }
}

pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;

    let premium = premium_per_order(config);
    let premium_monthly = premium * f64::from(config.orders_per_month);
    let incidents = f64::from(config.orders_per_month) * config.risk_pct / 100.0;
    let approved = incidents * config.approval_pct / 100.0;
    let rejected = incidents - approved;
    let compensation = compensation_per_claim(config);
    let coverage_gap = (config.average_loss as f64 - compensation).max(0.0);
    let recovery = approved * compensation;
    let claim_admin = incidents * config.claim_admin as f64;
    let cost_without = incidents * config.average_loss as f64;
    let cost_with = premium_monthly + claim_admin + cost_without - recovery;
    let savings = cost_without - cost_with;
    let net_per_incident = net_recovery_per_incident(config);

    let break_even_risk_pct = if net_per_incident > 0.0 {
        let fraction = premium / net_per_incident;
        if fraction <= 1.0 {
            Some(fraction * 100.0)
        } else {
            None
        }
    } else {
        None
    };

    let max_premium_per_order = (config.risk_pct / 100.0 * net_per_incident).max(0.0);
    let max_premium_monthly = max_premium_per_order * f64::from(config.orders_per_month);
    let premium_ratio = if max_premium_per_order > 0.0 {
        Some(premium / max_premium_per_order)
    } else {
        None
    };

    let mut risks: Vec<f64> = SCENARIO_RISKS.to_vec();
    if !risks
        .iter()
        .any(|value| (value - config.risk_pct).abs() < EPSILON)
    {
        risks.push(config.risk_pct);
    }
    risks.sort_by(|left, right| left.partial_cmp(right).unwrap_or(std::cmp::Ordering::Equal));
    let scenarios = risks
        .into_iter()
        .map(|risk| scenario_at(config, risk, (risk - config.risk_pct).abs() < EPSILON))
        .collect();

    let mut report = Report {
        config: *config,
        premium_per_order: premium,
        premium_monthly,
        premium_yearly: premium_monthly * 12.0,
        incidents_monthly: incidents,
        approved_claims: approved,
        rejected_claims: rejected,
        compensation_per_claim: compensation,
        coverage_gap_per_claim: coverage_gap,
        recovery_monthly: recovery,
        claim_admin_monthly: claim_admin,
        cost_without_monthly: cost_without,
        cost_with_monthly: cost_with,
        savings_monthly: savings,
        savings_yearly: savings * 12.0,
        break_even_risk_pct,
        max_premium_per_order,
        max_premium_monthly,
        premium_ratio,
        verdict: classify(savings, premium_monthly),
        scenarios,
        recommendation: String::new(),
    };
    report.recommendation = build_recommendation(&report);
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::{analyze, validate, Config, Verdict};

    fn close(actual: f64, expected: f64) {
        assert!(
            (actual - expected).abs() < 0.01,
            "expected {expected}, got {actual}"
        );
    }

    fn report() -> super::Report {
        analyze(&Config::new()).expect("default config should be valid")
    }

    #[test]
    fn default_premium_and_claim_counts() {
        let report = report();
        close(report.premium_per_order, 1_250.0);
        close(report.premium_monthly, 2_500_000.0);
        close(report.premium_yearly, 30_000_000.0);
        close(report.incidents_monthly, 20.0);
        close(report.approved_claims, 17.0);
        close(report.rejected_claims, 3.0);
        close(report.compensation_per_claim, 250_000.0);
        close(report.coverage_gap_per_claim, 10_000.0);
        close(report.recovery_monthly, 4_250_000.0);
        close(report.claim_admin_monthly, 300_000.0);
    }

    #[test]
    fn default_monthly_comparison_is_positive() {
        let report = report();
        close(report.cost_without_monthly, 5_200_000.0);
        close(report.cost_with_monthly, 3_750_000.0);
        close(report.savings_monthly, 1_450_000.0);
        close(report.savings_yearly, 17_400_000.0);
        assert_eq!(report.verdict, Verdict::Layak);
    }

    #[test]
    fn default_break_even_and_maximum_premium() {
        let report = report();
        let break_even = report.break_even_risk_pct.expect("break even should exist");
        close(break_even, 0.632_911);
        close(report.max_premium_per_order, 1_975.0);
        close(report.max_premium_monthly, 3_950_000.0);
        let ratio = report.premium_ratio.expect("ratio should exist");
        close(ratio, 0.632_911);
    }

    #[test]
    fn scenarios_are_sorted_and_include_the_actual_risk() {
        let report = report();
        assert_eq!(report.scenarios.len(), 7);
        assert!(report.scenarios.iter().any(|row| row.is_actual));
        assert!(report.scenarios[0].risk_pct < report.scenarios[1].risk_pct);
        let actual = report
            .scenarios
            .iter()
            .find(|row| row.is_actual)
            .expect("actual row should exist");
        close(actual.savings, report.savings_monthly);
    }

    #[test]
    fn custom_risk_is_added_to_the_scenario_table() {
        let mut config = Config::new();
        config.risk_pct = 4.25;
        let report = analyze(&config).expect("custom risk should be valid");
        assert_eq!(report.scenarios.len(), 8);
        assert!(report
            .scenarios
            .iter()
            .any(|row| row.is_actual && (row.risk_pct - 4.25).abs() < 0.000_001));
    }

    #[test]
    fn zero_claims_remove_recovery_and_admin() {
        let mut config = Config::new();
        config.risk_pct = 0.0;
        let report = analyze(&config).expect("zero risk should be valid");
        close(report.incidents_monthly, 0.0);
        close(report.recovery_monthly, 0.0);
        close(report.claim_admin_monthly, 0.0);
        close(report.cost_with_monthly, report.premium_monthly);
        assert_eq!(report.verdict, Verdict::TidakLayak);
    }

    #[test]
    fn claim_admin_above_recovery_makes_break_even_unreachable() {
        let mut config = Config::new();
        config.claim_admin = 250_000;
        let report = analyze(&config).expect("high admin cost should be valid");
        assert!(report.break_even_risk_pct.is_none());
        close(report.max_premium_per_order, 0.0);
        assert!(report.premium_ratio.is_none());
        assert_eq!(report.verdict, Verdict::TidakLayak);
    }

    #[test]
    fn deductible_reduces_the_payout() {
        let mut config = Config::new();
        config.deductible = 50_000;
        let report = analyze(&config).expect("deductible should be valid");
        close(report.compensation_per_claim, 200_000.0);
        close(report.coverage_gap_per_claim, 60_000.0);
    }

    #[test]
    fn coverage_cap_limits_the_payout() {
        let mut config = Config::new();
        config.item_value = 2_000_000;
        config.coverage_cap = 500_000;
        config.average_loss = 2_100_000;
        let report = analyze(&config).expect("coverage cap should be valid");
        close(report.compensation_per_claim, 500_000.0);
        close(report.coverage_gap_per_claim, 1_600_000.0);
    }

    #[test]
    fn payout_never_exceeds_the_actual_loss() {
        let mut config = Config::new();
        config.item_value = 500_000;
        config.average_loss = 300_000;
        let report = analyze(&config).expect("loss cap should be valid");
        close(report.compensation_per_claim, 300_000.0);
    }

    #[test]
    fn zero_approval_removes_recovery() {
        let mut config = Config::new();
        config.approval_pct = 0.0;
        let report = analyze(&config).expect("zero approval should be valid");
        close(report.recovery_monthly, 0.0);
        close(report.approved_claims, 0.0);
        close(report.rejected_claims, report.incidents_monthly);
    }

    #[test]
    fn minimum_premium_can_beat_the_percentage() {
        let mut config = Config::new();
        config.item_value = 100_000;
        config.premium_pct = 0.5;
        config.premium_min = 2_000;
        let report = analyze(&config).expect("minimum premium should be valid");
        close(report.premium_per_order, 2_000.0);
    }

    #[test]
    fn percentage_premium_can_beat_the_minimum() {
        let mut config = Config::new();
        config.item_value = 1_000_000;
        config.premium_pct = 0.8;
        config.premium_min = 1_000;
        let report = analyze(&config).expect("percentage premium should be valid");
        close(report.premium_per_order, 8_000.0);
    }

    #[test]
    fn invalid_order_count_is_rejected() {
        let mut config = Config::new();
        config.orders_per_month = 0;
        assert!(validate(&config).is_err());
        config.orders_per_month = 10_000_001;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn invalid_money_values_are_rejected() {
        let mut config = Config::new();
        config.item_value = 0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.coverage_cap = 0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.deductible = -1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn invalid_percentages_are_rejected() {
        let mut config = Config::new();
        config.premium_pct = 101.0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.risk_pct = -0.1;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.approval_pct = 120.0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn non_finite_input_is_rejected() {
        let mut config = Config::new();
        config.premium_pct = f64::NAN;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.risk_pct = f64::INFINITY;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn deductible_above_cap_is_rejected() {
        let mut config = Config::new();
        config.deductible = 1_500_000;
        config.coverage_cap = 1_000_000;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn recommendation_mentions_the_main_numbers() {
        let report = report();
        assert!(report.recommendation.contains("Rp 1.450.000"));
        assert!(report.recommendation.contains("Rp 17.400.000"));
        assert!(report.recommendation.contains("0,63%"));
        assert!(report.recommendation.contains("Rp 1.975"));
    }
}
