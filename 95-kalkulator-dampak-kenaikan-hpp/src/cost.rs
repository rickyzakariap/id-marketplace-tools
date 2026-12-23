//! Pure cost-increase economics: margin before and after a cost increase,
//! price recovery targets, absorption scenarios and a verdict.
//! No I/O happens here.

use crate::format;

const EPSILON: f64 = 1e-9;
const ABSORB_LADDER: [f64; 5] = [0.0, 25.0, 50.0, 75.0, 100.0];

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Config {
    pub price: i64,
    pub cogs: i64,
    pub platform_pct: f64,
    pub shipping_subsidy: i64,
    pub packaging: i64,
    pub processing: i64,
    pub ads_per_order: i64,
    pub orders_per_month: u32,
    pub cogs_increase_pct: f64,
    pub extra_cost_increase: i64,
    pub absorb_pct: f64,
    pub target_margin_pct: f64,
}

impl Config {
    pub fn new() -> Self {
        Self {
            price: 149_000,
            cogs: 82_000,
            platform_pct: 8.0,
            shipping_subsidy: 6_000,
            packaging: 1_800,
            processing: 2_000,
            ads_per_order: 5_000,
            orders_per_month: 300,
            cogs_increase_pct: 25.0,
            extra_cost_increase: 0,
            absorb_pct: 50.0,
            target_margin_pct: 15.0,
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
    Aman,
    MarginTipis,
    Rugi,
}

impl Verdict {
    pub fn label(self) -> &'static str {
        match self {
            Self::Aman => "Aman",
            Self::MarginTipis => "Margin tipis",
            Self::Rugi => "Rugi",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Scenario {
    pub absorb_pct: f64,
    pub price_increase: i64,
    pub new_price: i64,
    pub margin_per_order: f64,
    pub margin_pct: f64,
    pub monthly_profit: f64,
    pub is_actual: bool,
    pub verdict: Verdict,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Report {
    pub config: Config,
    pub old_fee: f64,
    pub old_other_cost: f64,
    pub old_fixed_cost: f64,
    pub old_total_cost: f64,
    pub old_margin: f64,
    pub old_margin_pct: f64,
    pub old_monthly_profit: f64,
    pub cogs_increase: f64,
    pub total_increase: f64,
    pub increase_pct_of_cost: f64,
    pub new_fixed_cost: f64,
    pub monthly_increase: f64,
    pub plan: Scenario,
    pub monthly_profit_change: f64,
    pub break_even_price: f64,
    pub price_keep_margin_rp: f64,
    pub price_keep_margin_pct: Option<f64>,
    pub target_margin_price: f64,
    pub max_cost_increase: f64,
    pub max_cost_increase_pct: f64,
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
    check_i64("Harga jual", config.price, 1, 1_000_000_000)?;
    check_i64("HPP", config.cogs, 0, 1_000_000_000)?;
    check_f64("Biaya platform persen", config.platform_pct, 0.0, 100.0)?;
    check_i64("Subsidi ongkir", config.shipping_subsidy, 0, 100_000_000)?;
    check_i64("Kemasan", config.packaging, 0, 100_000_000)?;
    check_i64("Biaya proses", config.processing, 0, 100_000_000)?;
    check_i64("Iklan per pesanan", config.ads_per_order, 0, 100_000_000)?;
    check_i64(
        "Pesanan per bulan",
        i64::from(config.orders_per_month),
        1,
        10_000_000,
    )?;
    check_f64("Kenaikan HPP persen", config.cogs_increase_pct, 0.0, 500.0)?;
    check_i64(
        "Kenaikan biaya lain",
        config.extra_cost_increase,
        0,
        1_000_000_000,
    )?;
    check_f64("Porsi diserap persen", config.absorb_pct, 0.0, 100.0)?;
    check_f64("Target margin persen", config.target_margin_pct, 0.0, 100.0)?;

    if config.platform_pct + config.target_margin_pct >= 100.0 {
        return Err(
            "Biaya platform persen ditambah target margin persen harus di bawah 100.".to_string(),
        );
    }

    Ok(())
}

pub fn round_up_hundred(value: f64) -> i64 {
    if !value.is_finite() || value <= EPSILON {
        return 0;
    }
    let units = ((value - EPSILON) / 100.0).ceil();
    (units as i64) * 100
}

fn classify(margin: f64, margin_pct: f64, target_margin_pct: f64) -> Verdict {
    if margin <= EPSILON {
        Verdict::Rugi
    } else if margin_pct + EPSILON < target_margin_pct {
        Verdict::MarginTipis
    } else {
        Verdict::Aman
    }
}

fn scenario_at(
    config: &Config,
    total_increase: f64,
    new_fixed_cost: f64,
    absorb_pct: f64,
    is_actual: bool,
) -> Scenario {
    let net_price_share = 1.0 - config.platform_pct / 100.0;
    let passed_share = 1.0 - absorb_pct / 100.0;
    let raw_increase = passed_share * total_increase / net_price_share;
    let price_increase = round_up_hundred(raw_increase);
    let new_price = config.price + price_increase;
    let margin = new_price as f64 * net_price_share - new_fixed_cost;
    let margin_pct = margin / new_price as f64 * 100.0;
    let monthly_profit = margin * f64::from(config.orders_per_month);
    let verdict = classify(margin, margin_pct, config.target_margin_pct);

    Scenario {
        absorb_pct,
        price_increase,
        new_price,
        margin_per_order: margin,
        margin_pct,
        monthly_profit,
        is_actual,
        verdict,
    }
}

fn build_recommendation(report: &Report) -> String {
    let plan = &report.plan;
    let target_price = round_up_hundred(report.target_margin_price);
    let break_even = round_up_hundred(report.break_even_price);

    match report.verdict {
        Verdict::Aman => format!(
            "Status Aman. Harga naik {} menjadi {} setelah menyerap {} dari kenaikan. Margin per pesanan {} ({}), di atas target {}. Laba bulanan {} setelah kenaikan biaya bulanan {}. Harga impas biaya baru {}.",
            format::rupiah(plan.price_increase as f64),
            format::rupiah(plan.new_price as f64),
            format::percent(plan.absorb_pct),
            format::rupiah(plan.margin_per_order),
            format::percent(plan.margin_pct),
            format::percent(report.config.target_margin_pct),
            format::rupiah(plan.monthly_profit),
            format::rupiah(report.monthly_increase),
            format::rupiah(break_even as f64)
        ),
        Verdict::MarginTipis => format!(
            "Status Margin tipis. Margin turun ke {} ({}) pada harga {}, di bawah target {}. Naikkan harga ke minimal {} atau negosiasi HPP sehingga kenaikan terserap maksimal {}. Harga impas biaya baru {}.",
            format::rupiah(plan.margin_per_order),
            format::percent(plan.margin_pct),
            format::rupiah(plan.new_price as f64),
            format::percent(report.config.target_margin_pct),
            format::rupiah(target_price as f64),
            format::rupiah(report.max_cost_increase),
            format::rupiah(break_even as f64)
        ),
        Verdict::Rugi => format!(
            "Status Rugi. Harga {} tidak menutup biaya baru; margin {} ({}). Naikkan harga minimal ke harga impas {} atau hentikan SKU sampai HPP turun. Laba bulanan saat ini {}.",
            format::rupiah(plan.new_price as f64),
            format::rupiah(plan.margin_per_order),
            format::percent(plan.margin_pct),
            format::rupiah(break_even as f64),
            format::rupiah(plan.monthly_profit)
        ),
    }
}

pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;

    let net_price_share = 1.0 - config.platform_pct / 100.0;
    let old_fee = config.price as f64 * config.platform_pct / 100.0;
    let old_other_cost =
        (config.shipping_subsidy + config.packaging + config.processing + config.ads_per_order)
            as f64;
    let old_fixed_cost = config.cogs as f64 + old_other_cost;
    let old_total_cost = old_fixed_cost + old_fee;
    let old_margin = config.price as f64 - old_total_cost;
    let old_margin_pct = old_margin / config.price as f64 * 100.0;
    let old_monthly_profit = old_margin * f64::from(config.orders_per_month);

    let cogs_increase = config.cogs as f64 * config.cogs_increase_pct / 100.0;
    let total_increase = cogs_increase + config.extra_cost_increase as f64;
    let new_fixed_cost = old_fixed_cost + total_increase;
    let increase_pct_of_cost = if old_fixed_cost > 0.0 {
        total_increase / old_fixed_cost * 100.0
    } else {
        0.0
    };
    let monthly_increase = total_increase * f64::from(config.orders_per_month);

    let plan = scenario_at(
        config,
        total_increase,
        new_fixed_cost,
        config.absorb_pct,
        true,
    );
    let monthly_profit_change = plan.monthly_profit - old_monthly_profit;
    let verdict = plan.verdict;

    let break_even_price = new_fixed_cost / net_price_share;
    let price_keep_margin_rp = config.price as f64 + total_increase / net_price_share;
    let price_keep_margin_pct = if old_fixed_cost > 0.0 {
        Some(config.price as f64 * new_fixed_cost / old_fixed_cost)
    } else {
        None
    };
    let target_denominator = net_price_share - config.target_margin_pct / 100.0;
    let target_margin_price = new_fixed_cost / target_denominator;
    let max_cost_increase = old_margin.max(0.0);
    let max_cost_increase_pct = if old_fixed_cost > 0.0 {
        max_cost_increase / old_fixed_cost * 100.0
    } else {
        0.0
    };

    let mut ladder: Vec<f64> = ABSORB_LADDER.to_vec();
    if !ladder
        .iter()
        .any(|value| (value - config.absorb_pct).abs() < EPSILON)
    {
        ladder.push(config.absorb_pct);
    }
    ladder.sort_by(|left, right| left.partial_cmp(right).unwrap_or(std::cmp::Ordering::Equal));
    let scenarios = ladder
        .into_iter()
        .map(|absorb| {
            let is_actual = (absorb - config.absorb_pct).abs() < EPSILON;
            scenario_at(config, total_increase, new_fixed_cost, absorb, is_actual)
        })
        .collect();

    let mut report = Report {
        config: *config,
        old_fee,
        old_other_cost,
        old_fixed_cost,
        old_total_cost,
        old_margin,
        old_margin_pct,
        old_monthly_profit,
        cogs_increase,
        total_increase,
        increase_pct_of_cost,
        new_fixed_cost,
        monthly_increase,
        plan,
        monthly_profit_change,
        break_even_price,
        price_keep_margin_rp,
        price_keep_margin_pct,
        target_margin_price,
        max_cost_increase,
        max_cost_increase_pct,
        verdict,
        scenarios,
        recommendation: String::new(),
    };
    report.recommendation = build_recommendation(&report);
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::{analyze, validate, Config, Verdict};
    use crate::format::{number, percent, rupiah};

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
    fn default_old_economics() {
        let report = report();
        close(report.old_fee, 11_920.0);
        close(report.old_other_cost, 14_800.0);
        close(report.old_fixed_cost, 96_800.0);
        close(report.old_total_cost, 108_720.0);
        close(report.old_margin, 40_280.0);
        close(report.old_margin_pct, 27.033_557);
        close(report.old_monthly_profit, 12_084_000.0);
    }

    #[test]
    fn default_increase_and_new_cost() {
        let report = report();
        close(report.cogs_increase, 20_500.0);
        close(report.total_increase, 20_500.0);
        close(report.new_fixed_cost, 117_300.0);
        close(report.monthly_increase, 6_150_000.0);
        close(report.increase_pct_of_cost, 21.177_686);
    }

    #[test]
    fn default_plan_absorbs_half_and_rounds_price_increase() {
        let report = report();
        close(report.plan.absorb_pct, 50.0);
        assert_eq!(report.plan.price_increase, 11_200);
        assert_eq!(report.plan.new_price, 160_200);
        close(report.plan.margin_per_order, 30_084.0);
        close(report.plan.margin_pct, 18.779_026);
        close(report.plan.monthly_profit, 9_025_200.0);
        close(report.monthly_profit_change, -3_058_800.0);
        assert_eq!(report.plan.verdict, Verdict::Aman);
        assert_eq!(report.verdict, Verdict::Aman);
    }

    #[test]
    fn full_absorption_falls_below_target_margin() {
        let mut config = Config::new();
        config.absorb_pct = 100.0;
        let report = analyze(&config).expect("full absorption is valid");
        assert_eq!(report.plan.price_increase, 0);
        assert_eq!(report.plan.new_price, 149_000);
        close(report.plan.margin_per_order, 19_780.0);
        close(report.plan.margin_pct, 13.275_168);
        assert_eq!(report.plan.verdict, Verdict::MarginTipis);
    }

    #[test]
    fn full_pass_through_restores_margin() {
        let mut config = Config::new();
        config.absorb_pct = 0.0;
        let report = analyze(&config).expect("full pass through is valid");
        assert_eq!(report.plan.price_increase, 22_300);
        assert_eq!(report.plan.new_price, 171_300);
        close(report.plan.margin_per_order, 40_296.0);
        assert!(report.plan.margin_per_order > report.old_margin);
        assert_eq!(report.plan.verdict, Verdict::Aman);
    }

    #[test]
    fn scenario_ladder_is_sorted_and_marks_actual() {
        let report = report();
        assert_eq!(report.scenarios.len(), 5);
        let actual_count = report.scenarios.iter().filter(|row| row.is_actual).count();
        assert_eq!(actual_count, 1);
        for pair in report.scenarios.windows(2) {
            assert!(pair[0].absorb_pct < pair[1].absorb_pct);
        }
        let actual = report
            .scenarios
            .iter()
            .find(|row| row.is_actual)
            .expect("actual row should exist");
        assert_eq!(actual, &report.plan);
    }

    #[test]
    fn custom_absorption_is_added_to_the_ladder() {
        let mut config = Config::new();
        config.absorb_pct = 33.0;
        let report = analyze(&config).expect("custom absorb should be valid");
        assert_eq!(report.scenarios.len(), 6);
        assert!(report
            .scenarios
            .iter()
            .any(|row| row.is_actual && (row.absorb_pct - 33.0).abs() < 0.000_001));
    }

    #[test]
    fn price_targets_of_default_case() {
        let report = report();
        close(report.break_even_price, 127_500.0);
        close(report.price_keep_margin_rp, 171_282.608_7);
        close(
            report.price_keep_margin_pct.expect("cogs is positive"),
            180_554.752_1,
        );
        close(report.target_margin_price, 152_337.662_3);
    }

    #[test]
    fn max_cost_increase_before_loss() {
        let report = report();
        close(report.max_cost_increase, 40_280.0);
        close(report.max_cost_increase_pct, 41.611_570);
    }

    #[test]
    fn zero_cogs_increase_keeps_position_when_plan_absorbs() {
        let mut config = Config::new();
        config.cogs_increase_pct = 0.0;
        let report = analyze(&config).expect("zero increase is valid");
        close(report.total_increase, 0.0);
        assert_eq!(report.plan.new_price, 149_000);
        close(report.plan.margin_per_order, report.old_margin);
        close(report.monthly_profit_change, 0.0);
        assert_eq!(report.verdict, Verdict::Aman);
    }

    #[test]
    fn extra_cost_increase_is_included() {
        let mut config = Config::new();
        config.cogs_increase_pct = 0.0;
        config.extra_cost_increase = 8_000;
        let report = analyze(&config).expect("extra cost is valid");
        close(report.total_increase, 8_000.0);
        close(report.new_fixed_cost, 104_800.0);
        close(report.monthly_increase, 2_400_000.0);
    }

    #[test]
    fn large_increase_can_push_plan_into_loss() {
        let mut config = Config::new();
        config.absorb_pct = 100.0;
        config.cogs_increase_pct = 100.0;
        let report = analyze(&config).expect("large increase is valid");
        assert!(report.plan.margin_per_order < 0.0);
        assert_eq!(report.plan.verdict, Verdict::Rugi);
        assert_eq!(report.verdict, Verdict::Rugi);
        assert!(report.recommendation.contains("Status Rugi"));
    }

    #[test]
    fn old_margin_negative_has_no_cost_increase_headroom() {
        let mut config = Config::new();
        config.price = 80_000;
        let report = analyze(&config).expect("low price is still valid");
        assert!(report.old_margin < 0.0);
        close(report.max_cost_increase, 0.0);
        close(report.max_cost_increase_pct, 0.0);
    }

    #[test]
    fn zero_cogs_skips_margin_percentage_target() {
        let mut config = Config::new();
        config.cogs = 0;
        config.shipping_subsidy = 0;
        config.packaging = 0;
        config.processing = 0;
        config.ads_per_order = 0;
        let report = analyze(&config).expect("zero fixed cost is valid");
        assert!(report.price_keep_margin_pct.is_none());
        close(report.old_fixed_cost, 0.0);
        close(report.increase_pct_of_cost, 0.0);
    }

    #[test]
    fn zero_target_margin_still_allows_classification() {
        let mut config = Config::new();
        config.target_margin_pct = 0.0;
        config.absorb_pct = 100.0;
        let report = analyze(&config).expect("zero target is valid");
        assert_eq!(report.plan.verdict, Verdict::Aman);
    }

    #[test]
    fn invalid_price_and_cogs_are_rejected() {
        let mut config = Config::new();
        config.price = 0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.price = 1_000_000_001;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.cogs = -1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn invalid_percentages_are_rejected() {
        let mut config = Config::new();
        config.platform_pct = 101.0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.cogs_increase_pct = -0.1;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.cogs_increase_pct = 501.0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.absorb_pct = 120.0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.target_margin_pct = 15.0;
        config.platform_pct = 8.0;
        assert!(validate(&config).is_ok());
        config = Config::new();
        config.target_margin_pct = -1.0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn platform_plus_target_must_stay_below_one_hundred() {
        let mut config = Config::new();
        config.platform_pct = 90.0;
        config.target_margin_pct = 10.0;
        assert!(validate(&config).is_err());
        config.target_margin_pct = 9.9;
        assert!(validate(&config).is_ok());
    }

    #[test]
    fn invalid_orders_and_costs_are_rejected() {
        let mut config = Config::new();
        config.orders_per_month = 0;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.packaging = -5;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.shipping_subsidy = 100_000_001;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.extra_cost_increase = -1;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.ads_per_order = 200_000_000;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn non_finite_input_is_rejected() {
        let mut config = Config::new();
        config.platform_pct = f64::NAN;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.cogs_increase_pct = f64::INFINITY;
        assert!(validate(&config).is_err());
        config = Config::new();
        config.absorb_pct = f64::NEG_INFINITY;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn recommendation_mentions_the_main_numbers() {
        let report = report();
        assert!(report.recommendation.contains("Status Aman"));
        assert!(report.recommendation.contains("Rp 11.200"));
        assert!(report.recommendation.contains("Rp 160.200"));
        assert!(report.recommendation.contains("Rp 30.084"));
        assert!(report.recommendation.contains("Rp 127.500"));
    }

    #[test]
    fn margin_tipis_recommendation_mentions_target_price() {
        let mut config = Config::new();
        config.absorb_pct = 100.0;
        let report = analyze(&config).expect("full absorption is valid");
        assert!(report.recommendation.contains("Status Margin tipis"));
        assert!(report.recommendation.contains("Rp 152.400"));
        assert!(report.recommendation.contains("Rp 40.280"));
    }

    #[test]
    fn formatting_helpers_keep_indonesian_conventions() {
        assert_eq!(rupiah(1_234_567.0), "Rp 1.234.567");
        assert_eq!(percent(18.779_026), "18,78%");
        assert_eq!(number(0.632_911, 2), "0,63");
    }
}
