//! Pure repeat customer value calculations for one marketplace store.
//!
//! The model turns the margin of one order and the expected number of orders
//! per new customer into a customer lifetime value (CLV). It compares that
//! value with the acquisition cost (CAC) paid through ads, finds the maximum
//! affordable CAC at a target ratio, and builds a repeat rate sensitivity
//! ladder.

use crate::format;

/// Input values for one customer value plan.
#[derive(Debug, Clone, PartialEq)]
pub struct Config {
    pub new_customers: u32,
    pub repeat_rate_pct: f64,
    pub repeat_orders: f64,
    pub price: i64,
    pub cogs: i64,
    pub platform_pct: f64,
    pub shipping_subsidy: i64,
    pub packaging: i64,
    pub ads_spend: i64,
    pub target_ratio: f64,
}

impl Config {
    /// Example values used when the CLI runs without flags.
    pub fn new() -> Self {
        Self {
            new_customers: 200,
            repeat_rate_pct: 30.0,
            repeat_orders: 2.0,
            price: 120_000,
            cogs: 70_000,
            platform_pct: 8.0,
            shipping_subsidy: 5_000,
            packaging: 1_500,
            ads_spend: 4_500_000,
            target_ratio: 3.0,
        }
    }

    /// Acquisition cost per new customer, or None when ads are not recorded.
    pub fn cac(&self) -> Option<f64> {
        if self.ads_spend == 0 {
            None
        } else {
            Some(self.ads_spend as f64 / f64::from(self.new_customers))
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::new()
    }
}

/// Profit verdict for one customer value plan.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Status {
    Sehat,
    Tipis,
    Rugi,
}

impl Status {
    pub fn label(self) -> &'static str {
        match self {
            Self::Sehat => "Sehat",
            Self::Tipis => "Tipis",
            Self::Rugi => "Rugi",
        }
    }
}

/// Variable cost and margin of one order.
#[derive(Debug, Clone)]
pub struct PerOrder {
    pub price: f64,
    pub cogs: f64,
    pub platform_fee: f64,
    pub shipping: f64,
    pub packaging: f64,
    pub total_variable: f64,
    pub margin: f64,
    pub margin_pct: f64,
}

/// Value of one new customer over the expected buying life.
#[derive(Debug, Clone)]
pub struct PerCustomer {
    pub expected_orders: f64,
    pub revenue: f64,
    pub clv: f64,
    pub cac: Option<f64>,
    pub first_order_profit: Option<f64>,
    pub net_value: Option<f64>,
    pub ratio: Option<f64>,
    pub payback_orders: Option<u64>,
    pub max_cac: f64,
    pub min_repeat_rate_pct: Option<f64>,
}

/// Economics of one monthly cohort of new customers.
#[derive(Debug, Clone)]
pub struct Cohort {
    pub new_customers: u64,
    pub expected_orders: f64,
    pub revenue: f64,
    pub margin: f64,
    pub ads_spend: f64,
    pub net_value: f64,
    pub affordable_ads: f64,
    pub ads_over_budget: f64,
}

/// One row in the repeat rate sensitivity table.
#[derive(Debug, Clone)]
pub struct LadderRow {
    pub repeat_rate_pct: f64,
    pub expected_orders: f64,
    pub revenue: f64,
    pub clv: f64,
    pub ratio: Option<f64>,
    pub status: Status,
    pub is_active: bool,
}

/// Complete result of one customer value plan.
#[derive(Debug, Clone)]
pub struct Report {
    pub config: Config,
    pub per_order: PerOrder,
    pub per_customer: PerCustomer,
    pub cohort: Cohort,
    pub status: Status,
    pub ladder: Vec<LadderRow>,
    pub recommendation: String,
}

fn round_money(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}

fn status_for(clv: f64, cac: f64, target_ratio: f64) -> Status {
    if clv <= 0.0 || clv + 1e-9 < cac {
        Status::Rugi
    } else if cac <= 0.0 || clv / cac + 1e-9 >= target_ratio {
        Status::Sehat
    } else {
        Status::Tipis
    }
}

fn expected_orders(repeat_rate_pct: f64, repeat_orders: f64) -> f64 {
    1.0 + repeat_rate_pct / 100.0 * repeat_orders
}

fn payback_orders(cac: Option<f64>, margin: f64) -> Option<u64> {
    match cac {
        None => Some(0),
        Some(cac) if cac <= 0.0 => Some(0),
        Some(cac) if margin > 0.0 => {
            let orders = (cac / margin).ceil();
            if orders <= u64::MAX as f64 {
                Some(orders as u64)
            } else {
                None
            }
        }
        Some(_) => None,
    }
}

fn max_cac(clv: f64, target_ratio: f64) -> f64 {
    if clv > 0.0 {
        clv / target_ratio
    } else {
        0.0
    }
}

fn min_repeat_rate(
    margin: f64,
    cac: Option<f64>,
    repeat_orders: f64,
    target_ratio: f64,
) -> Option<f64> {
    let cac = cac?;
    if margin <= 0.0 {
        return None;
    }
    let needed_orders = target_ratio * cac / margin;
    let extra_orders = needed_orders - 1.0;
    if extra_orders <= 0.0 {
        return Some(0.0);
    }
    if repeat_orders <= 0.0 {
        return None;
    }
    let rate = extra_orders / repeat_orders * 100.0;
    if rate <= 100.0 {
        Some(rate)
    } else {
        None
    }
}

/// Validate every input before any calculation runs.
pub fn validate(config: &Config) -> Result<(), String> {
    if !(1..=10_000_000).contains(&config.new_customers) {
        return Err("Pembeli baru harus bilangan bulat 1 sampai 10000000.".to_string());
    }
    if !config.repeat_rate_pct.is_finite() || !(0.0..=100.0).contains(&config.repeat_rate_pct) {
        return Err("Tingkat pembelian ulang harus angka 0 sampai 100.".to_string());
    }
    if !config.repeat_orders.is_finite() || !(0.0..=100.0).contains(&config.repeat_orders) {
        return Err("Pesanan ulang per pembeli ulang harus angka 0 sampai 100.".to_string());
    }
    if !(1..=1_000_000_000).contains(&config.price) {
        return Err("Harga jual harus bilangan bulat 1 sampai 1000000000.".to_string());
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
    if !(0..=1_000_000_000_000).contains(&config.ads_spend) {
        return Err("Belanja iklan harus bilangan bulat 0 sampai 1000000000000.".to_string());
    }
    if !config.target_ratio.is_finite() || !(0.1..=20.0).contains(&config.target_ratio) {
        return Err("Target rasio CLV/CAC harus angka 0,1 sampai 20.".to_string());
    }
    Ok(())
}

fn recommendation(
    config: &Config,
    per_order: &PerOrder,
    per_customer: &PerCustomer,
    cohort: &Cohort,
    status: Status,
) -> String {
    let mut parts: Vec<String> = Vec::new();

    if per_order.margin <= 0.0 {
        parts.push(format!(
            "Margin per pesanan {} sehingga pesanan ulang hanya memperbesar kerugian. \
             Naikkan harga jual atau turunkan HPP, biaya platform, ongkir, dan kemasan \
             sebelum mengejar pembeli baru.",
            format::rupiah(per_order.margin)
        ));
        return parts.join(" ");
    }

    match (status, per_customer.cac) {
        (Status::Rugi, Some(cac)) => {
            parts.push(format!(
                "Setiap pembeli baru memberi margin {} sepanjang umur pelanggan, tetapi \
                 biaya akuisisi {}. Program ini rugi {} per pembeli baru.",
                format::rupiah(per_customer.clv),
                format::rupiah(cac),
                format::rupiah(cac - per_customer.clv)
            ));
            if let Some(rate) = per_customer.min_repeat_rate_pct {
                parts.push(format!(
                    "Naikkan tingkat pembelian ulang dari {} menjadi minimal {}, atau tekan \
                     CAC menjadi {} atau kurang.",
                    format::percent(config.repeat_rate_pct),
                    format::percent(rate),
                    format::rupiah(per_customer.max_cac)
                ));
            } else {
                parts.push(format!(
                    "Batas CAC pada target {} adalah {}, tetapi dengan {} pesanan ulang per \
                     pembeli ulang target itu tidak tercapai meski semua pembeli kembali.",
                    format::percent(config.target_ratio),
                    format::rupiah(per_customer.max_cac),
                    format::number(config.repeat_orders, 2)
                ));
            }
        }
        (Status::Tipis, Some(cac)) => {
            let ratio = per_customer.ratio.unwrap_or(0.0);
            parts.push(format!(
                "Margin seumur pelanggan {} memberi rasio {} kali CAC {}, masih di bawah \
                 target {} kali. Batas CAC {} per pembeli baru.",
                format::rupiah(per_customer.clv),
                format::number(ratio, 2),
                format::rupiah(cac),
                format::number(config.target_ratio, 2),
                format::rupiah(per_customer.max_cac)
            ));
            if let Some(rate) = per_customer.min_repeat_rate_pct {
                parts.push(format!(
                    "Dengan {} pembeli baru, anggaran iklan maksimum {}, sedangkan anggaran \
                     saat ini {}, kelebihan {}. Alternatif lain, naikkan tingkat pembelian \
                     ulang dari {} menjadi minimal {}.",
                    format::number(f64::from(config.new_customers), 0),
                    format::rupiah(cohort.affordable_ads),
                    format::rupiah(cohort.ads_spend),
                    format::rupiah(cohort.ads_over_budget),
                    format::percent(config.repeat_rate_pct),
                    format::percent(rate)
                ));
            } else {
                parts.push(format!(
                    "Dengan {} pembeli baru, anggaran iklan maksimum {}, sedangkan anggaran \
                     saat ini {}, kelebihan {}. Turunkan CAC atau perbaiki pesanan ulang \
                     agar target tercapai.",
                    format::number(f64::from(config.new_customers), 0),
                    format::rupiah(cohort.affordable_ads),
                    format::rupiah(cohort.ads_spend),
                    format::rupiah(cohort.ads_over_budget)
                ));
            }
        }
        (Status::Sehat, Some(cac)) => {
            let ratio = per_customer.ratio.unwrap_or(0.0);
            parts.push(format!(
                "Margin seumur pelanggan {} memberi rasio {} kali CAC {}, memenuhi target \
                 {} kali. Masih ada ruang CAC sampai {} per pembeli baru.",
                format::rupiah(per_customer.clv),
                format::number(ratio, 2),
                format::rupiah(cac),
                format::number(config.target_ratio, 2),
                format::rupiah(per_customer.max_cac)
            ));
            parts.push(format!(
                "Pada {} pembeli baru, anggaran iklan masih aman sampai {} dari {} saat ini.",
                format::number(f64::from(config.new_customers), 0),
                format::rupiah(cohort.affordable_ads),
                format::rupiah(cohort.ads_spend)
            ));
        }
        (_, None) => {
            parts.push(format!(
                "Tanpa belanja iklan, biaya akuisisi nol dan setiap pembeli baru langsung \
                 memberi margin {} sepanjang umur pelanggan. Nilai ini tetap bergantung \
                 pada tingkat pembelian ulang dan pesanan ulang per pembeli.",
                format::rupiah(per_customer.clv)
            ));
        }
    }

    if per_customer.clv > 0.0 && per_customer.cac.is_some() {
        parts.push(format!(
            "Pembeli pertama memberi laba {} setelah CAC, jadi modal iklan kembali pada \
             pesanan ke-{}.",
            format::rupiah(per_customer.first_order_profit.unwrap_or(0.0)),
            per_customer.payback_orders.unwrap_or(0)
        ));
    }

    parts.join(" ")
}

/// Build a report from validated inputs.
pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;
    compute(config)
}

fn compute(config: &Config) -> Result<Report, String> {
    let price = config.price as f64;
    let platform_fee = price * config.platform_pct / 100.0;
    let cogs = config.cogs as f64;
    let shipping = config.shipping_subsidy as f64;
    let packaging = config.packaging as f64;
    let total_variable = cogs + platform_fee + shipping + packaging;
    let margin = price - total_variable;
    let margin_pct = margin / price * 100.0;

    let per_order = PerOrder {
        price,
        cogs,
        platform_fee,
        shipping,
        packaging,
        total_variable,
        margin,
        margin_pct,
    };

    let cac = config.cac();
    let orders = expected_orders(config.repeat_rate_pct, config.repeat_orders);
    let revenue = orders * price;
    let clv = orders * margin;
    let first_order_profit = cac.map(|cac| margin - cac);
    let net_value = cac.map(|cac| clv - cac);
    let ratio = cac.filter(|cac| *cac > 0.0).map(|cac| clv / cac);
    let payback = payback_orders(cac, margin);
    let max_cac = max_cac(clv, config.target_ratio);
    let min_rate = min_repeat_rate(margin, cac, config.repeat_orders, config.target_ratio);

    let per_customer = PerCustomer {
        expected_orders: orders,
        revenue,
        clv,
        cac,
        first_order_profit,
        net_value,
        ratio,
        payback_orders: payback,
        max_cac,
        min_repeat_rate_pct: min_rate,
    };

    let new_customers = f64::from(config.new_customers);
    let cohort_margin = new_customers * clv;
    let cohort_ads = config.ads_spend as f64;
    let affordable_ads = max_cac * new_customers;
    let cohort = Cohort {
        new_customers: u64::from(config.new_customers),
        expected_orders: new_customers * orders,
        revenue: new_customers * revenue,
        margin: cohort_margin,
        ads_spend: cohort_ads,
        net_value: cohort_margin - cohort_ads,
        affordable_ads,
        ads_over_budget: (cohort_ads - affordable_ads).max(0.0),
    };

    let status = match cac {
        Some(cac) => status_for(clv, cac, config.target_ratio),
        None => {
            if clv > 0.0 {
                Status::Sehat
            } else {
                Status::Rugi
            }
        }
    };

    let mut rates = vec![10.0, 20.0, 30.0, 40.0, 50.0, 60.0];
    if !rates
        .iter()
        .any(|rate| (rate - config.repeat_rate_pct).abs() < 1e-9)
    {
        rates.push(config.repeat_rate_pct);
    }
    rates.sort_by(f64::total_cmp);
    rates.dedup_by(|left, right| (*left - *right).abs() < 1e-9);

    let ladder = rates
        .into_iter()
        .map(|rate| {
            let row_orders = expected_orders(rate, config.repeat_orders);
            let row_revenue = row_orders * price;
            let row_clv = row_orders * margin;
            let row_ratio = cac.filter(|cac| *cac > 0.0).map(|cac| row_clv / cac);
            let row_status = match cac {
                Some(cac) => status_for(row_clv, cac, config.target_ratio),
                None => {
                    if row_clv > 0.0 {
                        Status::Sehat
                    } else {
                        Status::Rugi
                    }
                }
            };
            LadderRow {
                repeat_rate_pct: rate,
                expected_orders: row_orders,
                revenue: row_revenue,
                clv: row_clv,
                ratio: row_ratio,
                status: row_status,
                is_active: (rate - config.repeat_rate_pct).abs() < 1e-9,
            }
        })
        .collect();

    let recommendation = recommendation(config, &per_order, &per_customer, &cohort, status);

    Ok(Report {
        config: config.clone(),
        per_order,
        per_customer: PerCustomer {
            expected_orders: round_money(per_customer.expected_orders),
            revenue: round_money(per_customer.revenue),
            clv: round_money(per_customer.clv),
            cac: per_customer.cac.map(round_money),
            first_order_profit: per_customer.first_order_profit.map(round_money),
            net_value: per_customer.net_value.map(round_money),
            ratio: per_customer.ratio,
            payback_orders: per_customer.payback_orders,
            max_cac: round_money(per_customer.max_cac),
            min_repeat_rate_pct: per_customer.min_repeat_rate_pct,
        },
        cohort,
        status,
        ladder,
        recommendation,
    })
}

#[cfg(test)]
mod tests {
    use super::{analyze, validate, Config, Status};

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
    fn default_per_order_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.per_order.platform_fee, 9_600.0);
        close(report.per_order.total_variable, 86_100.0);
        close(report.per_order.margin, 33_900.0);
        close(report.per_order.margin_pct, 28.25);
    }

    #[test]
    fn default_expected_orders_and_clv_match_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.per_customer.expected_orders, 1.6);
        close(report.per_customer.revenue, 192_000.0);
        close(report.per_customer.clv, 54_240.0);
    }

    #[test]
    fn default_acquisition_cost_and_payback_match_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(
            report.per_customer.cac.expect("ads spend is recorded"),
            22_500.0,
        );
        close(
            report
                .per_customer
                .first_order_profit
                .expect("ads spend is recorded"),
            11_400.0,
        );
        close(
            report
                .per_customer
                .net_value
                .expect("ads spend is recorded"),
            31_740.0,
        );
        assert_eq!(report.per_customer.payback_orders, Some(1));
        close(
            report
                .per_customer
                .ratio
                .expect("acquisition cost is positive"),
            2.410_666_666_666_666_6,
        );
    }

    #[test]
    fn default_max_cac_and_minimum_repeat_rate_match_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.per_customer.max_cac, 18_080.0);
        close(
            report
                .per_customer
                .min_repeat_rate_pct
                .expect("target is reachable"),
            49.557_522_123_893_805,
        );
    }

    #[test]
    fn default_status_is_tipis_below_target_ratio() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(report.status, Status::Tipis);
        assert!(report.recommendation.contains("masih di bawah"));
        assert!(report.recommendation.contains("Rp 3.616.000"));
        assert!(report.recommendation.contains("49,56%"));
    }

    #[test]
    fn default_cohort_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.cohort.expected_orders, 320.0);
        close(report.cohort.revenue, 38_400_000.0);
        close(report.cohort.margin, 10_848_000.0);
        close(report.cohort.net_value, 6_348_000.0);
        close(report.cohort.affordable_ads, 3_616_000.0);
        close(report.cohort.ads_over_budget, 884_000.0);
    }

    #[test]
    fn higher_repeat_rate_reaches_healthy_status() {
        let mut config = Config::new();
        config.repeat_rate_pct = 50.0;
        let report = analyze(&config).expect("50 percent repeat should be valid");
        assert_eq!(report.status, Status::Sehat);
        close(report.per_customer.expected_orders, 2.0);
        close(report.per_customer.clv, 67_800.0);
        assert!(report.recommendation.contains("memenuhi target"));
    }

    #[test]
    fn high_ads_spend_makes_the_cohort_lose_money() {
        let mut config = Config::new();
        config.ads_spend = 15_000_000;
        let report = analyze(&config).expect("high ads spend should be valid");
        assert_eq!(report.status, Status::Rugi);
        close(
            report.per_customer.cac.expect("ads spend is recorded"),
            75_000.0,
        );
        assert!(report.cohort.net_value < 0.0);
        assert!(report.recommendation.contains("rugi Rp 20.760"));
    }

    #[test]
    fn no_ads_means_no_cac_and_a_healthy_cohort() {
        let mut config = Config::new();
        config.ads_spend = 0;
        let report = analyze(&config).expect("zero ads should be valid");
        assert!(report.per_customer.cac.is_none());
        assert!(report.per_customer.ratio.is_none());
        assert!(report.per_customer.first_order_profit.is_none());
        assert!(report.per_customer.net_value.is_none());
        assert_eq!(report.per_customer.payback_orders, Some(0));
        assert_eq!(report.status, Status::Sehat);
        assert!(report.recommendation.contains("Tanpa belanja iklan"));
    }

    #[test]
    fn zero_repeat_rate_still_counts_the_first_order() {
        let mut config = Config::new();
        config.repeat_rate_pct = 0.0;
        let report = analyze(&config).expect("zero repeat rate should be valid");
        close(report.per_customer.expected_orders, 1.0);
        close(report.per_customer.clv, 33_900.0);
        assert_eq!(report.status, Status::Tipis);
        close(
            report
                .per_customer
                .min_repeat_rate_pct
                .expect("target is reachable"),
            49.557_522_123_893_805,
        );
    }

    #[test]
    fn zero_repeat_orders_makes_the_target_unreachable() {
        let mut config = Config::new();
        config.repeat_orders = 0.0;
        let report = analyze(&config).expect("zero repeat orders should be valid");
        close(report.per_customer.expected_orders, 1.0);
        assert!(report.per_customer.min_repeat_rate_pct.is_none());
        assert_eq!(report.status, Status::Tipis);
        assert!(report.recommendation.contains("perbaiki pesanan ulang"));
    }

    #[test]
    fn negative_margin_blocks_every_value_target() {
        let mut config = Config::new();
        config.cogs = 150_000;
        let report = analyze(&config).expect("high cogs should be valid");
        assert!(report.per_order.margin < 0.0);
        assert_eq!(report.status, Status::Rugi);
        close(report.per_customer.max_cac, 0.0);
        assert_eq!(report.per_customer.payback_orders, None);
        assert!(report.recommendation.contains("memperbesar kerugian"));
    }

    #[test]
    fn custom_repeat_rate_is_added_and_sorted_to_the_ladder() {
        let mut config = Config::new();
        config.repeat_rate_pct = 35.0;
        let report = analyze(&config).expect("custom repeat rate should be valid");
        let rates: Vec<f64> = report
            .ladder
            .iter()
            .map(|row| row.repeat_rate_pct)
            .collect();
        assert_eq!(rates, vec![10.0, 20.0, 30.0, 35.0, 40.0, 50.0, 60.0]);
        assert!(report.ladder[3].is_active);
    }

    #[test]
    fn ladder_marks_the_default_rate_and_both_statuses() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        let active: Vec<f64> = report
            .ladder
            .iter()
            .filter(|row| row.is_active)
            .map(|row| row.repeat_rate_pct)
            .collect();
        assert_eq!(active, vec![30.0]);
        assert_eq!(report.ladder[0].status, Status::Tipis);
        assert_eq!(report.ladder[5].status, Status::Sehat);
        close(report.ladder[0].clv, 40_680.0);
        close(report.ladder[5].clv, 74_580.0);
    }

    #[test]
    fn validation_rejects_zero_customers_and_bad_rates() {
        let mut config = Config::new();
        config.new_customers = 0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.repeat_rate_pct = 101.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.repeat_orders = -1.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.repeat_rate_pct = f64::NAN;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_bad_money_fields() {
        let mut config = Config::new();
        config.price = 0;
        assert!(validate(&config).is_err());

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
        config.ads_spend = -1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_bad_platform_and_target_ratio() {
        let mut config = Config::new();
        config.platform_pct = 101.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.platform_pct = f64::INFINITY;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.target_ratio = 0.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.target_ratio = 21.0;
        assert!(validate(&config).is_err());
    }
}
