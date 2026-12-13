//! Pure price error calculations for one marketplace listing.
//!
//! A price set too low creates orders that cost more than they pay. The model
//! compares the margin at the wrong price with the margin at the normal price,
//! totals the cash loss if every order is honored, estimates the cost of
//! cancelling, and finds how many normal orders are needed to recover.

use crate::format;

/// Input values for one price error incident.
#[derive(Debug, Clone, PartialEq)]
pub struct Config {
    pub normal_price: i64,
    pub wrong_price: i64,
    pub cogs: i64,
    pub platform_pct: f64,
    pub shipping_subsidy: i64,
    pub packaging: i64,
    pub processing: i64,
    pub orders: u32,
    pub cancel_fee: i64,
    pub compensation: i64,
    pub loss_budget: i64,
}

impl Config {
    /// Example values used when the CLI runs without flags.
    pub fn new() -> Self {
        Self {
            normal_price: 149_000,
            wrong_price: 14_900,
            cogs: 82_000,
            platform_pct: 8.0,
            shipping_subsidy: 6_000,
            packaging: 1_800,
            processing: 2_000,
            orders: 180,
            cancel_fee: 3_500,
            compensation: 5_000,
            loss_budget: 1_000_000,
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::new()
    }
}

/// Overall verdict when every order is honored.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Verdict {
    MarginTergerus,
    RugiTerkendali,
    RugiBesar,
}

impl Verdict {
    pub fn label(self) -> &'static str {
        match self {
            Self::MarginTergerus => "Margin tergerus",
            Self::RugiTerkendali => "Rugi terkendali",
            Self::RugiBesar => "Rugi besar",
        }
    }
}

/// Margin status of one price point in the discount ladder.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LadderStatus {
    Aman,
    Rugi,
}

impl LadderStatus {
    pub fn label(self) -> &'static str {
        match self {
            Self::Aman => "Aman",
            Self::Rugi => "Rugi",
        }
    }
}

/// Revenue and variable cost of one order at one price.
#[derive(Debug, Clone)]
pub struct UnitEconomics {
    pub price: f64,
    pub platform_fee: f64,
    pub cogs: f64,
    pub shipping: f64,
    pub packaging: f64,
    pub processing: f64,
    pub fixed_cost: f64,
    pub total_variable: f64,
    pub margin: f64,
    pub margin_pct: f64,
}

/// Total impact of the wrong price at the current order count.
#[derive(Debug, Clone)]
pub struct OrderImpact {
    pub orders: u64,
    pub revenue: f64,
    pub total_variable: f64,
    pub result: f64,
    pub loss: f64,
    pub loss_per_order: f64,
    pub lost_margin_per_order: f64,
    pub lost_margin_total: f64,
    pub loss_ratio_pct: f64,
}

/// Normal price economics plus the recovery and discount limits.
#[derive(Debug, Clone)]
pub struct NormalPlan {
    pub break_even_price: Option<f64>,
    pub max_discount_pct: Option<f64>,
    pub actual_discount_pct: f64,
    pub recovery_orders: Option<u64>,
    pub recovery_revenue: Option<f64>,
}

/// Cost of cancelling and the partial honor scenario inside the loss budget.
#[derive(Debug, Clone)]
pub struct CancelPlan {
    pub cost_per_order: f64,
    pub total: f64,
    pub savings_vs_honor: f64,
    pub max_honor_orders: u64,
    pub partial_honor_orders: u64,
    pub partial_cancel_orders: u64,
    pub partial_cost: f64,
}

/// One row in the discount sensitivity ladder.
#[derive(Debug, Clone)]
pub struct LadderRow {
    pub discount_pct: f64,
    pub price: f64,
    pub margin: f64,
    pub total_loss: f64,
    pub status: LadderStatus,
    pub is_active: bool,
}

/// Complete result of one price error incident.
#[derive(Debug, Clone)]
pub struct Report {
    pub config: Config,
    pub wrong: UnitEconomics,
    pub normal: UnitEconomics,
    pub impact: OrderImpact,
    pub normal_plan: NormalPlan,
    pub cancel: CancelPlan,
    pub verdict: Verdict,
    pub ladder: Vec<LadderRow>,
    pub recommendation: String,
}

fn unit_economics(config: &Config, price: f64) -> UnitEconomics {
    let platform_fee = price * config.platform_pct / 100.0;
    let cogs = config.cogs as f64;
    let shipping = config.shipping_subsidy as f64;
    let packaging = config.packaging as f64;
    let processing = config.processing as f64;
    let fixed_cost = cogs + shipping + packaging + processing;
    let total_variable = fixed_cost + platform_fee;
    let margin = price - total_variable;
    let margin_pct = if price > 0.0 {
        margin / price * 100.0
    } else {
        0.0
    };

    UnitEconomics {
        price,
        platform_fee,
        cogs,
        shipping,
        packaging,
        processing,
        fixed_cost,
        total_variable,
        margin,
        margin_pct,
    }
}

/// Validate every input before any calculation runs.
pub fn validate(config: &Config) -> Result<(), String> {
    if !(1..=1_000_000_000).contains(&config.normal_price) {
        return Err("Harga normal harus bilangan bulat 1 sampai 1000000000.".to_string());
    }
    if !(1..=1_000_000_000).contains(&config.wrong_price) {
        return Err("Harga salah harus bilangan bulat 1 sampai 1000000000.".to_string());
    }
    if config.wrong_price >= config.normal_price {
        return Err("Harga salah harus lebih rendah dari harga normal.".to_string());
    }
    if !(0..=1_000_000_000).contains(&config.cogs) {
        return Err("HPP harus bilangan bulat 0 sampai 1000000000.".to_string());
    }
    if !config.platform_pct.is_finite() || !(0.0..=100.0).contains(&config.platform_pct) {
        return Err("Biaya platform harus angka 0 sampai 100.".to_string());
    }
    if !(0..=100_000_000).contains(&config.shipping_subsidy) {
        return Err("Subsidi ongkir harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(0..=100_000_000).contains(&config.packaging) {
        return Err("Kemasan harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(0..=100_000_000).contains(&config.processing) {
        return Err("Biaya proses harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(1..=10_000_000).contains(&config.orders) {
        return Err("Pesanan masuk harus bilangan bulat 1 sampai 10000000.".to_string());
    }
    if !(0..=100_000_000).contains(&config.cancel_fee) {
        return Err("Biaya batal harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(0..=100_000_000).contains(&config.compensation) {
        return Err("Kompensasi harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(0..=1_000_000_000_000).contains(&config.loss_budget) {
        return Err("Batas kerugian harus bilangan bulat 0 sampai 1000000000000.".to_string());
    }
    Ok(())
}

fn verdict_for(wrong_margin: f64, total_loss: f64, loss_budget: i64) -> Verdict {
    if wrong_margin >= -1e-9 {
        Verdict::MarginTergerus
    } else if total_loss <= loss_budget as f64 + 1e-9 {
        Verdict::RugiTerkendali
    } else {
        Verdict::RugiBesar
    }
}

fn recovery_orders(total_loss: f64, normal_margin: f64) -> Option<u64> {
    if total_loss <= 0.0 {
        return Some(0);
    }
    if normal_margin <= 0.0 {
        return None;
    }
    let orders = (total_loss / normal_margin).ceil();
    if orders <= u64::MAX as f64 {
        Some(orders as u64)
    } else {
        None
    }
}

fn max_honor_orders(config: &Config, loss_per_order: f64, orders: u64) -> u64 {
    if loss_per_order <= 0.0 {
        return orders;
    }
    let affordable = (config.loss_budget as f64 / loss_per_order).floor();
    if affordable >= orders as f64 {
        orders
    } else {
        affordable as u64
    }
}

fn recommendation(
    config: &Config,
    normal: &UnitEconomics,
    wrong: &UnitEconomics,
    impact: &OrderImpact,
    plan: &NormalPlan,
    cancel: &CancelPlan,
    verdict: Verdict,
) -> String {
    let mut parts: Vec<String> = Vec::new();

    if verdict == Verdict::MarginTergerus {
        parts.push(format!(
            "Harga salah {} masih di atas biaya variabel {}, jadi setiap pesanan masih \
             memberi margin {}. Namun margin tergerus {} per pesanan, total {} untuk {} \
             pesanan, dibanding harga normal. Honori semua pesanan, lalu kembalikan harga \
             normal dan pantau pesanan baru.",
            format::rupiah(wrong.price),
            format::rupiah(wrong.total_variable),
            format::rupiah(wrong.margin),
            format::rupiah(impact.lost_margin_per_order),
            format::rupiah(impact.lost_margin_total),
            format::number(impact.orders as f64, 0)
        ));
        return parts.join(" ");
    }

    parts.push(format!(
        "Jika semua pesanan dihonori, kerugian {} ({} per pesanan).",
        format::rupiah(impact.loss),
        format::rupiah(impact.loss_per_order)
    ));
    parts.push(format!(
        "Membatalkan semua pesanan lewat jalur resmi dan memberi kompensasi {} per pesanan \
         memakan biaya {}.",
        format::rupiah(cancel.cost_per_order),
        format::rupiah(cancel.total)
    ));

    if cancel.savings_vs_honor > 0.0 {
        parts.push(format!(
            "Selisih kas jika dibatalkan {}.",
            format::rupiah(cancel.savings_vs_honor)
        ));
        if cancel.partial_cancel_orders > 0 {
            parts.push(format!(
                "Ajukan pembatalan lewat platform, jelaskan salah harga, dan tawarkan \
                 kompensasi; jangan batalkan sepihak. Jika ingin menjaga rating, batasi \
                 honorer ke {} pesanan (kerugian {}, dalam batas {}) dan batalkan {} sisanya, \
                 dengan perkiraan biaya {}.",
                format::number(cancel.partial_honor_orders as f64, 0),
                format::rupiah(cancel.partial_honor_orders as f64 * impact.loss_per_order),
                format::rupiah(config.loss_budget as f64),
                format::number(cancel.partial_cancel_orders as f64, 0),
                format::rupiah(cancel.partial_cost)
            ));
        } else {
            parts.push(format!(
                "Batas kerugian {} cukup untuk menghonori semua pesanan, tetapi pembatalan \
                 resmi tetap lebih murah secara kas. Ajukan pembatalan lewat platform, \
                 jelaskan salah harga, dan tawarkan kompensasi; jangan batalkan sepihak.",
                format::rupiah(config.loss_budget as f64)
            ));
        }
    } else {
        parts.push(
            "Karena biaya batal tidak lebih murah, honori semua pesanan dan pulihkan margin \
             dengan pesanan berikutnya."
                .to_string(),
        );
    }

    match plan.recovery_orders {
        Some(0) => {}
        Some(orders) => parts.push(format!(
            "Butuh {} pesanan pada harga normal (omzet {}) untuk menutup kerugian jika semua \
             dihonori.",
            format::number(orders as f64, 0),
            format::rupiah(plan.recovery_revenue.unwrap_or(0.0))
        )),
        None => parts.push(format!(
            "Margin pada harga normal juga tidak positif ({}), jadi kerugian tidak bisa ditutup \
             dengan menambah pesanan. Perbaiki HPP, ongkir, atau harga normal lebih dulu.",
            format::rupiah(normal.margin)
        )),
    }

    parts.join(" ")
}

/// Build a report from validated inputs.
pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;
    Ok(compute(config))
}

fn compute(config: &Config) -> Report {
    let wrong = unit_economics(config, config.wrong_price as f64);
    let normal = unit_economics(config, config.normal_price as f64);
    let orders = u64::from(config.orders);

    let revenue = wrong.price * orders as f64;
    let total_variable = wrong.total_variable * orders as f64;
    let result = wrong.margin * orders as f64;
    let loss = (-result).max(0.0);
    let loss_per_order = (-wrong.margin).max(0.0);
    let lost_margin_per_order = (normal.margin - wrong.margin).max(0.0);
    let lost_margin_total = lost_margin_per_order * orders as f64;
    let normal_revenue = normal.price * orders as f64;
    let loss_ratio_pct = if normal_revenue > 0.0 {
        loss / normal_revenue * 100.0
    } else {
        0.0
    };

    let impact = OrderImpact {
        orders,
        revenue,
        total_variable,
        result,
        loss,
        loss_per_order,
        lost_margin_per_order,
        lost_margin_total,
        loss_ratio_pct,
    };

    let denominator = 1.0 - config.platform_pct / 100.0;
    let break_even_price = if denominator > 0.0 {
        Some(wrong.fixed_cost / denominator)
    } else {
        None
    };
    let max_discount_pct = break_even_price
        .map(|price| ((normal.price - price) / normal.price * 100.0).clamp(0.0, 100.0));
    let actual_discount_pct = (normal.price - wrong.price) / normal.price * 100.0;
    let recovery = recovery_orders(loss, normal.margin);
    let recovery_revenue = recovery.map(|orders| orders as f64 * normal.price);

    let normal_plan = NormalPlan {
        break_even_price,
        max_discount_pct,
        actual_discount_pct,
        recovery_orders: recovery,
        recovery_revenue,
    };

    let cancel_cost_per_order = (config.cancel_fee + config.compensation) as f64;
    let cancel_total = cancel_cost_per_order * orders as f64;
    let max_honor = max_honor_orders(config, loss_per_order, orders);
    let partial_cancel_orders = orders - max_honor;
    let partial_cost = if loss_per_order <= 0.0 {
        0.0
    } else {
        max_honor as f64 * loss_per_order + partial_cancel_orders as f64 * cancel_cost_per_order
    };
    let cancel = CancelPlan {
        cost_per_order: cancel_cost_per_order,
        total: cancel_total,
        savings_vs_honor: loss - cancel_total,
        max_honor_orders: max_honor,
        partial_honor_orders: max_honor,
        partial_cancel_orders,
        partial_cost,
    };

    let verdict = verdict_for(wrong.margin, loss, config.loss_budget);

    let mut discounts = vec![10.0, 20.0, 30.0, 40.0, 50.0, 60.0, 70.0, 80.0, 90.0];
    if !discounts
        .iter()
        .any(|discount| (discount - actual_discount_pct).abs() < 1e-9)
    {
        discounts.push(actual_discount_pct);
    }
    discounts.sort_by(f64::total_cmp);
    discounts.dedup_by(|left, right| (*left - *right).abs() < 1e-9);

    let ladder = discounts
        .into_iter()
        .map(|discount| {
            let is_active = (discount - actual_discount_pct).abs() < 1e-9;
            let price = if is_active {
                wrong.price
            } else {
                normal.price * (100.0 - discount) / 100.0
            };
            let economics = unit_economics(config, price);
            let total_loss = (-economics.margin * orders as f64).max(0.0);
            LadderRow {
                discount_pct: discount,
                price,
                margin: economics.margin,
                total_loss,
                status: if economics.margin >= 0.0 {
                    LadderStatus::Aman
                } else {
                    LadderStatus::Rugi
                },
                is_active,
            }
        })
        .collect();

    let recommendation = recommendation(
        config,
        &normal,
        &wrong,
        &impact,
        &normal_plan,
        &cancel,
        verdict,
    );

    Report {
        config: config.clone(),
        wrong,
        normal,
        impact,
        normal_plan,
        cancel,
        verdict,
        ladder,
        recommendation,
    }
}

#[cfg(test)]
mod tests {
    use super::{analyze, validate, Config, LadderStatus, Verdict};

    fn close(actual: f64, expected: f64) {
        assert!(
            (actual - expected).abs() < 0.000_001,
            "expected {expected}, got {actual}"
        );
    }

    #[test]
    fn default_config_is_valid() {
        assert!(validate(&Config::new()).is_ok());
    }

    #[test]
    fn default_wrong_price_economics_match_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.wrong.platform_fee, 1_192.0);
        close(report.wrong.fixed_cost, 91_800.0);
        close(report.wrong.total_variable, 92_992.0);
        close(report.wrong.margin, -78_092.0);
        close(report.wrong.margin_pct, -524.107_382_550_335_6);
    }

    #[test]
    fn default_normal_price_economics_match_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.normal.platform_fee, 11_920.0);
        close(report.normal.total_variable, 103_720.0);
        close(report.normal.margin, 45_280.0);
        close(report.normal.margin_pct, 30.389_261_744_966_442);
    }

    #[test]
    fn default_impact_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.impact.revenue, 2_682_000.0);
        close(report.impact.total_variable, 16_738_560.0);
        close(report.impact.result, -14_056_560.0);
        close(report.impact.loss, 14_056_560.0);
        close(report.impact.loss_per_order, 78_092.0);
        close(report.impact.lost_margin_per_order, 123_372.0);
        close(report.impact.lost_margin_total, 22_206_960.0);
        close(report.impact.loss_ratio_pct, 52.410_738_255_033_56);
    }

    #[test]
    fn default_normal_plan_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(
            report
                .normal_plan
                .break_even_price
                .expect("break-even exists"),
            99_782.608_695_652_17,
        );
        close(
            report
                .normal_plan
                .max_discount_pct
                .expect("discount limit exists"),
            33.031_806_244_528_07,
        );
        close(report.normal_plan.actual_discount_pct, 90.0);
        assert_eq!(report.normal_plan.recovery_orders, Some(311));
        close(
            report
                .normal_plan
                .recovery_revenue
                .expect("recovery revenue exists"),
            46_339_000.0,
        );
    }

    #[test]
    fn default_cancel_plan_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.cancel.cost_per_order, 8_500.0);
        close(report.cancel.total, 1_530_000.0);
        close(report.cancel.savings_vs_honor, 12_526_560.0);
        assert_eq!(report.cancel.max_honor_orders, 12);
        assert_eq!(report.cancel.partial_honor_orders, 12);
        assert_eq!(report.cancel.partial_cancel_orders, 168);
        close(report.cancel.partial_cost, 2_365_104.0);
    }

    #[test]
    fn default_verdict_is_a_large_loss() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(report.verdict, Verdict::RugiBesar);
        assert!(report.recommendation.contains("Rp 14.056.560"));
        assert!(report.recommendation.contains("Rp 1.530.000"));
        assert!(report.recommendation.contains("Rp 12.526.560"));
        assert!(report.recommendation.contains("311 pesanan"));
    }

    #[test]
    fn default_ladder_has_nine_rows_and_marks_the_active_discount() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(report.ladder.len(), 9);
        assert_eq!(report.ladder[0].discount_pct, 10.0);
        assert_eq!(report.ladder[8].discount_pct, 90.0);
        assert!(report.ladder[8].is_active);
        assert_eq!(report.ladder[8].status, LadderStatus::Rugi);
        close(report.ladder[8].total_loss, 14_056_560.0);
        assert_eq!(report.ladder[0].status, LadderStatus::Aman);
    }

    #[test]
    fn mild_price_error_only_erodes_margin() {
        let mut config = Config::new();
        config.wrong_price = 135_000;
        let report = analyze(&config).expect("mild error should be valid");
        assert_eq!(report.verdict, Verdict::MarginTergerus);
        close(report.wrong.margin, 32_400.0);
        close(report.impact.loss, 0.0);
        close(report.impact.lost_margin_per_order, 12_880.0);
        assert_eq!(report.normal_plan.recovery_orders, Some(0));
        assert!(report.recommendation.contains("margin tergerus"));
    }

    #[test]
    fn small_loss_stays_inside_the_budget() {
        let mut config = Config::new();
        config.wrong_price = 99_000;
        config.orders = 100;
        let report = analyze(&config).expect("small loss should be valid");
        assert_eq!(report.verdict, Verdict::RugiTerkendali);
        close(report.wrong.margin, -720.0);
        close(report.impact.loss, 72_000.0);
        assert_eq!(report.cancel.max_honor_orders, 100);
        assert_eq!(report.cancel.partial_cancel_orders, 0);
        assert!(report.cancel.savings_vs_honor < 0.0);
        assert!(report.recommendation.contains("tidak lebih murah"));
    }

    #[test]
    fn zero_budget_rejects_every_honored_order() {
        let mut config = Config::new();
        config.loss_budget = 0;
        let report = analyze(&config).expect("zero budget should be valid");
        assert_eq!(report.cancel.max_honor_orders, 0);
        assert_eq!(report.cancel.partial_cancel_orders, 180);
        close(report.cancel.partial_cost, 1_530_000.0);
    }

    #[test]
    fn hundred_percent_platform_fee_has_no_break_even_price() {
        let mut config = Config::new();
        config.platform_pct = 100.0;
        let report = analyze(&config).expect("full platform fee should be valid");
        assert!(report.normal_plan.break_even_price.is_none());
        assert!(report.normal_plan.max_discount_pct.is_none());
        assert!(report.normal_plan.recovery_orders.is_none());
        assert!(report.recommendation.contains("tidak bisa ditutup"));
    }

    #[test]
    fn normal_price_below_variable_cost_blocks_recovery() {
        let mut config = Config::new();
        config.cogs = 200_000;
        let report = analyze(&config).expect("high cost should be valid");
        assert!(report.normal.margin < 0.0);
        assert!(report.normal_plan.recovery_orders.is_none());
        assert!(report.recommendation.contains("tidak bisa ditutup"));
    }

    #[test]
    fn custom_discount_is_added_and_sorted_to_the_ladder() {
        let mut config = Config::new();
        config.normal_price = 100_000;
        config.wrong_price = 77_777;
        let report = analyze(&config).expect("custom discount should be valid");
        let discounts: Vec<f64> = report.ladder.iter().map(|row| row.discount_pct).collect();
        assert_eq!(discounts.len(), 10);
        assert_eq!(discounts[0], 10.0);
        assert_eq!(discounts[1], 20.0);
        assert!((discounts[2] - 22.223).abs() < 0.001);
        assert!(report.ladder[2].is_active);
    }

    #[test]
    fn validation_rejects_zero_and_high_prices() {
        let mut config = Config::new();
        config.normal_price = 0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.wrong_price = 0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.normal_price = 1_000_000_001;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_a_wrong_price_that_is_not_lower() {
        let mut config = Config::new();
        config.wrong_price = config.normal_price;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.wrong_price = config.normal_price + 1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_bad_cost_fields() {
        let mut config = Config::new();
        config.cogs = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.shipping_subsidy = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.packaging = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.processing = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.cancel_fee = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.compensation = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.loss_budget = -1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_bad_platform_fee_and_order_count() {
        let mut config = Config::new();
        config.platform_pct = 101.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.platform_pct = f64::INFINITY;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.platform_pct = f64::NAN;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.orders = 0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn zero_order_processing_and_shipping_are_allowed() {
        let mut config = Config::new();
        config.shipping_subsidy = 0;
        config.packaging = 0;
        config.processing = 0;
        config.cancel_fee = 0;
        config.compensation = 0;
        let report = analyze(&config).expect("zero extras should be valid");
        close(report.cancel.cost_per_order, 0.0);
        close(report.cancel.total, 0.0);
        assert!(report.recommendation.contains("Rp 0"));
    }
}
