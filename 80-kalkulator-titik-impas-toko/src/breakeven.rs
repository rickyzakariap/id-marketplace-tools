//! Pure break-even calculations for one marketplace store.
//!
//! The model turns monthly fixed costs and the contribution of one order into
//! the number of orders needed to break even and to reach a monthly profit
//! target. It also checks the current volume against those numbers and builds
//! a volume sensitivity ladder.

use crate::format;

/// Input values for one store plan.
#[derive(Debug, Clone, PartialEq)]
pub struct Config {
    pub rent: i64,
    pub team: i64,
    pub utilities: i64,
    pub tools: i64,
    pub other_fixed: i64,
    pub price: i64,
    pub cogs: i64,
    pub platform_pct: f64,
    pub ads_pct: f64,
    pub seller_shipping: i64,
    pub packaging: i64,
    pub target_profit: i64,
    pub operating_days: u32,
    pub monthly_orders: u32,
}

impl Config {
    /// Example values used when the CLI runs without flags.
    pub fn new() -> Self {
        Self {
            rent: 1_500_000,
            team: 3_000_000,
            utilities: 500_000,
            tools: 300_000,
            other_fixed: 200_000,
            price: 120_000,
            cogs: 65_000,
            platform_pct: 8.0,
            ads_pct: 5.0,
            seller_shipping: 8_000,
            packaging: 1_500,
            target_profit: 10_000_000,
            operating_days: 26,
            monthly_orders: 150,
        }
    }

    /// Total fixed cost for one month.
    pub fn fixed_cost(&self) -> f64 {
        (self.rent + self.team + self.utilities + self.tools + self.other_fixed) as f64
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::new()
    }
}

/// One line in the monthly fixed cost breakdown.
#[derive(Debug, Clone)]
pub struct FixedItem {
    pub label: &'static str,
    pub amount: f64,
}

impl Config {
    /// Fixed cost lines in display order.
    pub fn fixed_items(&self) -> Vec<FixedItem> {
        vec![
            FixedItem {
                label: "Sewa tempat",
                amount: self.rent as f64,
            },
            FixedItem {
                label: "Gaji tim",
                amount: self.team as f64,
            },
            FixedItem {
                label: "Internet, listrik, dan air",
                amount: self.utilities as f64,
            },
            FixedItem {
                label: "Langganan tools",
                amount: self.tools as f64,
            },
            FixedItem {
                label: "Biaya tetap lain",
                amount: self.other_fixed as f64,
            },
        ]
    }
}

/// Profit verdict for one monthly volume.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Status {
    Tercapai,
    Tipis,
    Rugi,
}

impl Status {
    pub fn label(self) -> &'static str {
        match self {
            Self::Tercapai => "Tercapai",
            Self::Tipis => "Tipis",
            Self::Rugi => "Rugi",
        }
    }
}

/// Variable cost and contribution of one order.
#[derive(Debug, Clone)]
pub struct PerOrder {
    pub price: f64,
    pub cogs: f64,
    pub platform_fee: f64,
    pub ads_cost: f64,
    pub shipping: f64,
    pub packaging: f64,
    pub total_variable: f64,
    pub contribution: f64,
    pub contribution_margin_pct: f64,
}

/// Order and revenue targets for break-even and for the profit target.
#[derive(Debug, Clone)]
pub struct Breakeven {
    pub fixed_cost: f64,
    pub break_even_orders: Option<u64>,
    pub break_even_revenue: Option<f64>,
    pub break_even_per_day: Option<u64>,
    pub target_orders: Option<u64>,
    pub target_revenue: Option<f64>,
    pub target_per_day: Option<u64>,
}

/// Position of the store at its current monthly volume.
#[derive(Debug, Clone)]
pub struct Current {
    pub monthly_orders: u64,
    pub revenue: f64,
    pub contribution_total: f64,
    pub fixed_cost: f64,
    pub profit: f64,
    pub coverage_pct: Option<f64>,
    pub status: Status,
    pub orders_to_break_even: Option<u64>,
    pub orders_to_target: Option<u64>,
    pub required_price: Option<f64>,
    pub max_fixed_for_target: Option<f64>,
    pub max_fixed_for_break_even: Option<f64>,
}

/// One row in the monthly volume sensitivity table.
#[derive(Debug, Clone)]
pub struct VolumeRow {
    pub orders: u64,
    pub per_day: u64,
    pub revenue: f64,
    pub contribution: f64,
    pub profit: f64,
    pub status: Status,
    pub is_active: bool,
}

/// Complete result of one store plan.
#[derive(Debug, Clone)]
pub struct Report {
    pub config: Config,
    pub fixed_items: Vec<FixedItem>,
    pub per_order: PerOrder,
    pub breakeven: Breakeven,
    pub current: Current,
    pub volume_ladder: Vec<VolumeRow>,
    pub recommendation: String,
}

fn status_for(profit: f64, target_profit: f64) -> Status {
    if profit + 1e-9 < 0.0 {
        Status::Rugi
    } else if profit + 1e-9 >= target_profit {
        Status::Tercapai
    } else {
        Status::Tipis
    }
}

/// Round a positive order count up, because half an order cannot be sold.
fn ceil_orders(value: f64) -> Option<u64> {
    if !value.is_finite() || value < 0.0 {
        None
    } else {
        Some(value.ceil() as u64)
    }
}

fn orders_for(amount: f64, contribution: f64) -> Option<u64> {
    if amount <= 0.0 {
        Some(0)
    } else if contribution > 0.0 {
        ceil_orders(amount / contribution)
    } else {
        None
    }
}

fn per_day(orders: u64, operating_days: u32) -> u64 {
    let days = u64::from(operating_days);
    orders.div_ceil(days)
}

fn gap_to(current: u64, target: Option<u64>) -> Option<u64> {
    target.map(|target| target.saturating_sub(current))
}

/// Validate every input before any calculation runs.
pub fn validate(config: &Config) -> Result<(), String> {
    let fixed_fields = [
        ("Sewa tempat", config.rent),
        ("Gaji tim", config.team),
        ("Internet, listrik, dan air", config.utilities),
        ("Langganan tools", config.tools),
        ("Biaya tetap lain", config.other_fixed),
    ];
    for (label, value) in fixed_fields {
        if !(0..=1_000_000_000).contains(&value) {
            return Err(format!("{label} harus bilangan bulat 0 sampai 1000000000."));
        }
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
    if !config.ads_pct.is_finite() || !(0.0..=100.0).contains(&config.ads_pct) {
        return Err("Biaya iklan harus angka 0 sampai 100.".to_string());
    }
    if !(0..=100_000_000).contains(&config.seller_shipping) {
        return Err(
            "Ongkir yang ditanggung seller harus bilangan bulat 0 sampai 100000000.".to_string(),
        );
    }
    if !(0..=100_000_000).contains(&config.packaging) {
        return Err("Biaya kemasan harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(0..=1_000_000_000_000).contains(&config.target_profit) {
        return Err("Target laba harus bilangan bulat 0 sampai 1000000000000.".to_string());
    }
    if !(1..=31).contains(&config.operating_days) {
        return Err("Hari operasional harus bilangan bulat 1 sampai 31.".to_string());
    }
    if !(1..=10_000_000).contains(&config.monthly_orders) {
        return Err("Pesanan per bulan harus bilangan bulat 1 sampai 10000000.".to_string());
    }
    Ok(())
}

fn largest_fixed_item(items: &[FixedItem]) -> Option<&FixedItem> {
    items
        .iter()
        .filter(|item| item.amount > 0.0)
        .max_by(|left, right| left.amount.total_cmp(&right.amount))
}

fn recommendation(
    config: &Config,
    report_per_order: &PerOrder,
    breakeven: &Breakeven,
    current: &Current,
) -> String {
    let fixed = config.fixed_cost();
    let mut parts: Vec<String> = Vec::new();

    if report_per_order.contribution <= 0.0 {
        parts.push(format!(
            "Kontribusi per pesanan {} sehingga setiap pesanan baru menambah kerugian. \
             Naikkan harga rata-rata, turunkan HPP, atau tekan biaya variabel \
             sebelum mengejar volume.",
            format::rupiah(report_per_order.contribution)
        ));
    } else {
        match current.status {
            Status::Rugi => {
                let mut sentence = format!(
                    "Dengan {} pesanan per bulan, toko rugi {}.",
                    format::number(current.monthly_orders as f64, 0),
                    format::rupiah(current.profit.abs())
                );
                if let Some(gap) = current.orders_to_break_even {
                    if gap > 0 {
                        sentence.push_str(&format!(
                            " Butuh {} pesanan tambahan, sekitar {} per hari operasional, \
                             untuk impas.",
                            format::number(gap as f64, 0),
                            format::number(per_day(gap, config.operating_days) as f64, 0)
                        ));
                    }
                }
                parts.push(sentence);

                if let (Some(target_orders), Some(target_per_day)) =
                    (breakeven.target_orders, breakeven.target_per_day)
                {
                    parts.push(format!(
                        "Target laba {} baru tercapai pada {} pesanan per bulan atau \
                         sekitar {} per hari.",
                        format::rupiah(config.target_profit as f64),
                        format::number(target_orders as f64, 0),
                        format::number(target_per_day as f64, 0)
                    ));
                }

                if let Some(price) = current.required_price {
                    parts.push(format!(
                        "Alternatif tanpa menambah volume: harga rata-rata minimal {}.",
                        format::rupiah(price)
                    ));
                }

                if let Some(max_fixed) = current.max_fixed_for_break_even {
                    if max_fixed < fixed {
                        parts.push(format!(
                            "Atau tekan biaya tetap dari {} menjadi {} atau kurang agar \
                             impas pada volume ini.",
                            format::rupiah(fixed),
                            format::rupiah(max_fixed)
                        ));
                    }
                }
            }
            Status::Tipis => {
                let mut sentence = format!(
                    "Dengan {} pesanan per bulan, toko untung {} tetapi masih di bawah target {}.",
                    format::number(current.monthly_orders as f64, 0),
                    format::rupiah(current.profit),
                    format::rupiah(config.target_profit as f64)
                );
                if let Some(gap) = current.orders_to_target {
                    if gap > 0 {
                        sentence.push_str(&format!(
                            " Butuh {} pesanan tambahan, sekitar {} per hari operasional, \
                             untuk mencapai target.",
                            format::number(gap as f64, 0),
                            format::number(per_day(gap, config.operating_days) as f64, 0)
                        ));
                    }
                }
                parts.push(sentence);
            }
            Status::Tercapai => {
                let mut sentence = format!(
                    "Dengan {} pesanan per bulan, laba {} sudah melewati target {}.",
                    format::number(current.monthly_orders as f64, 0),
                    format::rupiah(current.profit),
                    format::rupiah(config.target_profit as f64)
                );
                if let Some(max_fixed) = current.max_fixed_for_target {
                    if max_fixed > fixed {
                        sentence.push_str(&format!(
                            " Biaya tetap masih bisa naik {} lagi, dari {} menjadi {}, \
                             sebelum target terlewat.",
                            format::rupiah(max_fixed - fixed),
                            format::rupiah(fixed),
                            format::rupiah(max_fixed)
                        ));
                    }
                }
                parts.push(sentence);
            }
        }
    }

    if let Some(item) = largest_fixed_item(&config.fixed_items()) {
        if fixed > 0.0 {
            parts.push(format!(
                "Komponen biaya tetap terbesar adalah {} {} ({}% dari total).",
                item.label,
                format::rupiah(item.amount),
                format::number(item.amount / fixed * 100.0, 2)
            ));
        }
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
    let ads_cost = price * config.ads_pct / 100.0;
    let cogs = config.cogs as f64;
    let shipping = config.seller_shipping as f64;
    let packaging = config.packaging as f64;
    let total_variable = cogs + platform_fee + ads_cost + shipping + packaging;
    let contribution = price - total_variable;
    let contribution_margin_pct = contribution / price * 100.0;

    let per_order = PerOrder {
        price,
        cogs,
        platform_fee,
        ads_cost,
        shipping,
        packaging,
        total_variable,
        contribution,
        contribution_margin_pct,
    };

    let fixed = config.fixed_cost();
    let target_profit = config.target_profit as f64;
    let break_even_orders = orders_for(fixed, contribution);
    let target_orders = orders_for(fixed + target_profit, contribution);

    let breakeven = Breakeven {
        fixed_cost: fixed,
        break_even_orders,
        break_even_revenue: break_even_orders.map(|orders| orders as f64 * price),
        break_even_per_day: break_even_orders.map(|orders| per_day(orders, config.operating_days)),
        target_orders,
        target_revenue: target_orders.map(|orders| orders as f64 * price),
        target_per_day: target_orders.map(|orders| per_day(orders, config.operating_days)),
    };

    let monthly_orders = u64::from(config.monthly_orders);
    let revenue = monthly_orders as f64 * price;
    let contribution_total = monthly_orders as f64 * contribution;
    let profit = contribution_total - fixed;
    let status = status_for(profit, target_profit);
    let coverage_pct = if fixed > 0.0 {
        Some(contribution_total / fixed * 100.0)
    } else {
        None
    };

    let required_price = {
        let denominator = 1.0 - (config.platform_pct + config.ads_pct) / 100.0;
        let needed_contribution = (fixed + target_profit) / monthly_orders as f64;
        let raw = (needed_contribution + cogs + shipping + packaging) / denominator;
        if denominator > 0.0 && raw.is_finite() && raw > 0.0 {
            Some(raw.ceil())
        } else {
            None
        }
    };

    let max_fixed_for_target = if contribution_total - target_profit >= 0.0 {
        Some(contribution_total - target_profit)
    } else {
        None
    };
    let max_fixed_for_break_even = if contribution_total >= 0.0 {
        Some(contribution_total)
    } else {
        None
    };

    let current = Current {
        monthly_orders,
        revenue,
        contribution_total,
        fixed_cost: fixed,
        profit,
        coverage_pct,
        status,
        orders_to_break_even: gap_to(monthly_orders, break_even_orders),
        orders_to_target: gap_to(monthly_orders, target_orders),
        required_price,
        max_fixed_for_target,
        max_fixed_for_break_even,
    };

    let mut volumes = vec![50_u64, 100, 150, 200, 250, 300];
    if !volumes.contains(&monthly_orders) {
        volumes.push(monthly_orders);
    }
    volumes.sort_unstable();
    volumes.dedup();

    let volume_ladder = volumes
        .into_iter()
        .map(|orders| {
            let row_contribution = orders as f64 * contribution;
            let row_profit = row_contribution - fixed;
            VolumeRow {
                orders,
                per_day: per_day(orders, config.operating_days),
                revenue: orders as f64 * price,
                contribution: row_contribution,
                profit: row_profit,
                status: status_for(row_profit, target_profit),
                is_active: orders == monthly_orders,
            }
        })
        .collect();

    let fixed_items = config.fixed_items();
    let recommendation = recommendation(config, &per_order, &breakeven, &current);

    Ok(Report {
        config: config.clone(),
        fixed_items,
        per_order,
        breakeven,
        current,
        volume_ladder,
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
        close(report.per_order.ads_cost, 6_000.0);
        close(report.per_order.total_variable, 90_100.0);
        close(report.per_order.contribution, 29_900.0);
        close(
            report.per_order.contribution_margin_pct,
            24.916_666_666_666_668,
        );
    }

    #[test]
    fn default_breakeven_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.breakeven.fixed_cost, 5_500_000.0);
        assert_eq!(report.breakeven.break_even_orders, Some(184));
        close(
            report
                .breakeven
                .break_even_revenue
                .expect("break even is reachable"),
            22_080_000.0,
        );
        assert_eq!(report.breakeven.break_even_per_day, Some(8));
    }

    #[test]
    fn default_target_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(report.breakeven.target_orders, Some(519));
        close(
            report
                .breakeven
                .target_revenue
                .expect("target is reachable"),
            62_280_000.0,
        );
        assert_eq!(report.breakeven.target_per_day, Some(20));
    }

    #[test]
    fn default_current_position_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.current.revenue, 18_000_000.0);
        close(report.current.contribution_total, 4_485_000.0);
        close(report.current.profit, -1_015_000.0);
        close(
            report.current.coverage_pct.expect("fixed cost is positive"),
            81.545_454_545_454_54,
        );
        assert_eq!(report.current.status, Status::Rugi);
        assert_eq!(report.current.orders_to_break_even, Some(34));
        assert_eq!(report.current.orders_to_target, Some(369));
        assert_eq!(report.current.required_price, Some(204_407.0));
        assert!(report.current.max_fixed_for_target.is_none());
        close(
            report
                .current
                .max_fixed_for_break_even
                .expect("contribution is positive"),
            4_485_000.0,
        );
    }

    #[test]
    fn recommendation_mentions_the_default_gap_and_largest_cost() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert!(report.recommendation.contains("rugi Rp 1.015.000"));
        assert!(report.recommendation.contains("34 pesanan tambahan"));
        assert!(report.recommendation.contains("519 pesanan"));
        assert!(report.recommendation.contains("Rp 204.407"));
        assert!(report.recommendation.contains("Gaji tim"));
    }

    #[test]
    fn ladder_contains_standard_volumes_and_marks_current_volume() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        let volumes: Vec<u64> = report.volume_ladder.iter().map(|row| row.orders).collect();
        assert_eq!(volumes, vec![50, 100, 150, 200, 250, 300]);
        let active: Vec<u64> = report
            .volume_ladder
            .iter()
            .filter(|row| row.is_active)
            .map(|row| row.orders)
            .collect();
        assert_eq!(active, vec![150]);
        assert_eq!(report.volume_ladder[0].status, Status::Rugi);
        assert_eq!(report.volume_ladder[3].status, Status::Tipis);
    }

    #[test]
    fn custom_volume_is_added_and_sorted() {
        let mut config = Config::new();
        config.monthly_orders = 175;
        let report = analyze(&config).expect("custom volume should be valid");
        let volumes: Vec<u64> = report.volume_ladder.iter().map(|row| row.orders).collect();
        assert_eq!(volumes, vec![50, 100, 150, 175, 200, 250, 300]);
        assert!(report.volume_ladder[3].is_active);
    }

    #[test]
    fn zero_fixed_cost_makes_break_even_zero() {
        let mut config = Config::new();
        config.rent = 0;
        config.team = 0;
        config.utilities = 0;
        config.tools = 0;
        config.other_fixed = 0;
        config.target_profit = 0;
        let report = analyze(&config).expect("zero fixed cost should be valid");
        assert_eq!(report.breakeven.break_even_orders, Some(0));
        assert_eq!(report.breakeven.break_even_per_day, Some(0));
        assert_eq!(report.breakeven.target_orders, Some(0));
        assert!(report.current.coverage_pct.is_none());
        close(report.current.profit, 4_485_000.0);
        assert_eq!(report.current.status, Status::Tercapai);
    }

    #[test]
    fn contribution_zero_makes_targets_unreachable() {
        let mut config = Config::new();
        config.price = 74_500;
        config.cogs = 65_000;
        config.platform_pct = 0.0;
        config.ads_pct = 0.0;
        config.seller_shipping = 8_000;
        config.packaging = 1_500;
        let report = analyze(&config).expect("zero contribution should be valid");
        close(report.per_order.contribution, 0.0);
        assert!(report.breakeven.break_even_orders.is_none());
        assert!(report.breakeven.target_orders.is_none());
        assert!(report.current.orders_to_break_even.is_none());
        assert_eq!(report.current.required_price, Some(177_834.0));
        close(
            report
                .current
                .max_fixed_for_break_even
                .expect("zero contribution is not negative"),
            0.0,
        );
        assert!(report
            .recommendation
            .contains("setiap pesanan baru menambah kerugian"));
    }

    #[test]
    fn negative_contribution_blocks_every_target() {
        let mut config = Config::new();
        config.cogs = 200_000;
        let report = analyze(&config).expect("high cogs should be valid");
        assert!(report.per_order.contribution < 0.0);
        assert!(report.breakeven.break_even_orders.is_none());
        assert!(report.breakeven.target_orders.is_none());
        assert!(report.current.max_fixed_for_break_even.is_none());
        assert_eq!(report.current.status, Status::Rugi);
    }

    #[test]
    fn tipis_status_when_profit_is_positive_but_below_target() {
        let mut config = Config::new();
        config.monthly_orders = 200;
        let report = analyze(&config).expect("200 orders should be valid");
        close(report.current.profit, 480_000.0);
        assert_eq!(report.current.status, Status::Tipis);
        assert_eq!(report.current.orders_to_break_even, Some(0));
        assert_eq!(report.current.orders_to_target, Some(319));
        assert!(report.recommendation.contains("masih di bawah target"));
    }

    #[test]
    fn tercapai_status_when_profit_passes_the_target() {
        let mut config = Config::new();
        config.monthly_orders = 600;
        let report = analyze(&config).expect("600 orders should be valid");
        close(report.current.profit, 12_440_000.0);
        assert_eq!(report.current.status, Status::Tercapai);
        assert_eq!(report.current.orders_to_target, Some(0));
        close(
            report
                .current
                .max_fixed_for_target
                .expect("target is beaten"),
            7_940_000.0,
        );
        assert!(report.recommendation.contains("sudah melewati target"));
    }

    #[test]
    fn target_zero_reports_break_even_as_the_target() {
        let mut config = Config::new();
        config.target_profit = 0;
        let report = analyze(&config).expect("zero target should be valid");
        assert_eq!(
            report.breakeven.target_orders,
            report.breakeven.break_even_orders
        );
        assert_eq!(report.current.status, Status::Rugi);
        close(
            report
                .current
                .max_fixed_for_target
                .expect("target zero is always reachable"),
            4_485_000.0,
        );
    }

    #[test]
    fn required_price_solves_the_target_at_current_volume() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        let price = report
            .current
            .required_price
            .expect("denominator is positive");
        let contribution = price * (1.0 - 0.13) - 65_000.0 - 8_000.0 - 1_500.0;
        assert!(contribution * 150.0 >= 5_500_000.0 + 10_000_000.0);
    }

    #[test]
    fn required_price_is_unreachable_when_percentages_use_all_revenue() {
        let mut config = Config::new();
        config.platform_pct = 60.0;
        config.ads_pct = 40.0;
        let report = analyze(&config).expect("100 percent fees should be valid");
        assert!(report.current.required_price.is_none());
    }

    #[test]
    fn operating_days_change_only_the_daily_target() {
        let mut config = Config::new();
        config.operating_days = 20;
        let report = analyze(&config).expect("20 days should be valid");
        assert_eq!(report.breakeven.break_even_orders, Some(184));
        assert_eq!(report.breakeven.break_even_per_day, Some(10));
        assert_eq!(report.breakeven.target_per_day, Some(26));
    }

    #[test]
    fn validation_rejects_zero_price() {
        let mut config = Config::new();
        config.price = 0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_negative_money_fields() {
        for field in 0..7 {
            let mut config = Config::new();
            match field {
                0 => config.rent = -1,
                1 => config.team = -1,
                2 => config.utilities = -1,
                3 => config.tools = -1,
                4 => config.cogs = -1,
                5 => config.seller_shipping = -1,
                _ => config.packaging = -1,
            }
            assert!(
                validate(&config).is_err(),
                "field {field} should be rejected"
            );
        }
    }

    #[test]
    fn validation_rejects_negative_target_and_other_fixed() {
        let mut config = Config::new();
        config.target_profit = -1;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.other_fixed = -1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_out_of_range_percentages() {
        let mut config = Config::new();
        config.platform_pct = 101.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.ads_pct = -0.5;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.ads_pct = f64::NAN;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_bad_days_and_volume() {
        let mut config = Config::new();
        config.operating_days = 0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.operating_days = 32;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.monthly_orders = 0;
        assert!(validate(&config).is_err());
    }
}
