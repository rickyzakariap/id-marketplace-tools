//! Pure affiliate commission calculations.
//!
//! The model turns one product price, its cost, platform fees, affiliate
//! commission and return risk into a per-order profit. It then finds the
//! highest commission that still hits the target margin and checks whether a
//! creator sample program pays for itself.

use crate::format;

/// Input values for one affiliate plan.
#[derive(Debug, Clone, PartialEq)]
pub struct Config {
    pub price: i64,
    pub cogs: i64,
    pub platform_pct: f64,
    pub affiliate_pct: f64,
    pub service_pct: f64,
    pub seller_shipping: i64,
    pub packaging: i64,
    pub return_pct: f64,
    pub return_cost: i64,
    pub target_margin_pct: f64,
    pub creators: u32,
    pub sample_cost: i64,
    pub orders_per_creator: u32,
}

impl Config {
    /// Example values used when the CLI runs without flags.
    pub fn new() -> Self {
        Self {
            price: 150_000,
            cogs: 80_000,
            platform_pct: 8.0,
            affiliate_pct: 10.0,
            service_pct: 2.0,
            seller_shipping: 10_000,
            packaging: 2_000,
            return_pct: 5.0,
            return_cost: 15_000,
            target_margin_pct: 15.0,
            creators: 20,
            sample_cost: 100_000,
            orders_per_creator: 15,
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::new()
    }
}

/// Profit verdict for one order or one commission rate.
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

/// Verdict for the creator sample program.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProgramStatus {
    Untung,
    Impas,
    Rugi,
}

impl ProgramStatus {
    pub fn label(self) -> &'static str {
        match self {
            Self::Untung => "Untung",
            Self::Impas => "Impas",
            Self::Rugi => "Rugi",
        }
    }
}

/// Expected money flow for one completed or returned order.
#[derive(Debug, Clone)]
pub struct PerOrder {
    pub net_revenue: f64,
    pub platform_fee: f64,
    pub affiliate_commission: f64,
    pub service_fee: f64,
    pub cogs: f64,
    pub packaging: f64,
    pub shipping: f64,
    pub expected_return_cost: f64,
    pub total_cost: f64,
    pub net_profit: f64,
    pub margin_pct: f64,
    pub status: Status,
}

/// Commission limits and the price or cost needed to hit the target margin.
#[derive(Debug, Clone)]
pub struct Limits {
    pub max_at_target_pct: Option<f64>,
    pub break_even_pct: Option<f64>,
    pub required_price: Option<f64>,
    pub max_cogs: Option<f64>,
}

/// Result of the creator sample program at the current commission.
#[derive(Debug, Clone)]
pub struct Program {
    pub total_orders: u64,
    pub sample_total: f64,
    pub net_per_creator: f64,
    pub profit: f64,
    pub roi_pct: Option<f64>,
    pub cost_per_order: f64,
    pub break_even_orders_per_creator: Option<u64>,
    pub status: ProgramStatus,
}

/// One row in the commission sensitivity table.
#[derive(Debug, Clone)]
pub struct CommissionRow {
    pub rate_pct: f64,
    pub commission: f64,
    pub net_profit: f64,
    pub margin_pct: f64,
    pub status: Status,
    pub break_even_orders_per_creator: Option<u64>,
    pub program_profit: f64,
    pub is_active: bool,
}

/// Complete result of one affiliate plan.
#[derive(Debug, Clone)]
pub struct Report {
    pub config: Config,
    pub per_order: PerOrder,
    pub limits: Limits,
    pub program: Program,
    pub commission_ladder: Vec<CommissionRow>,
    pub recommendation: String,
}

fn status_for(net_profit: f64, margin_pct: f64, target_margin_pct: f64) -> Status {
    if net_profit <= 0.0 {
        Status::Rugi
    } else if margin_pct + 1e-9 >= target_margin_pct {
        Status::Sehat
    } else {
        Status::Tipis
    }
}

fn program_status(profit: f64) -> ProgramStatus {
    if profit > 0.005 {
        ProgramStatus::Untung
    } else if profit < -0.005 {
        ProgramStatus::Rugi
    } else {
        ProgramStatus::Impas
    }
}

fn ceiling_u64(value: f64) -> u64 {
    if !value.is_finite() || value <= 0.0 {
        0
    } else {
        value.ceil() as u64
    }
}

fn break_even_orders(sample_cost: i64, net_profit: f64) -> Option<u64> {
    if sample_cost == 0 {
        Some(0)
    } else if net_profit > 0.0 {
        Some(ceiling_u64(sample_cost as f64 / net_profit))
    } else {
        None
    }
}

/// Validate every input before any calculation runs.
pub fn validate(config: &Config) -> Result<(), String> {
    if !(1..=1_000_000_000).contains(&config.price) {
        return Err("Harga jual harus bilangan bulat 1 sampai 1000000000.".to_string());
    }
    if !(0..=1_000_000_000).contains(&config.cogs) {
        return Err("HPP harus bilangan bulat 0 sampai 1000000000.".to_string());
    }
    if !config.platform_pct.is_finite() || !(0.0..=100.0).contains(&config.platform_pct) {
        return Err("Biaya platform harus angka 0 sampai 100.".to_string());
    }
    if !config.affiliate_pct.is_finite() || !(0.0..=100.0).contains(&config.affiliate_pct) {
        return Err("Komisi afiliasi harus angka 0 sampai 100.".to_string());
    }
    if !config.service_pct.is_finite() || !(0.0..=100.0).contains(&config.service_pct) {
        return Err("Biaya layanan afiliasi harus angka 0 sampai 100.".to_string());
    }
    if !(0..=100_000_000).contains(&config.seller_shipping) {
        return Err("Subsidi ongkir harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !(0..=100_000_000).contains(&config.packaging) {
        return Err("Biaya kemasan harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !config.return_pct.is_finite() || !(0.0..=99.0).contains(&config.return_pct) {
        return Err("Tingkat retur harus angka 0 sampai 99.".to_string());
    }
    if !(0..=100_000_000).contains(&config.return_cost) {
        return Err("Biaya retur harus bilangan bulat 0 sampai 100000000.".to_string());
    }
    if !config.target_margin_pct.is_finite() || !(0.0..=100.0).contains(&config.target_margin_pct) {
        return Err("Target margin harus angka 0 sampai 100.".to_string());
    }
    if !(1..=100_000).contains(&config.creators) {
        return Err("Jumlah kreator harus bilangan bulat 1 sampai 100000.".to_string());
    }
    if !(0..=1_000_000_000).contains(&config.sample_cost) {
        return Err("Biaya sampel harus bilangan bulat 0 sampai 1000000000.".to_string());
    }
    if !(1..=1_000_000).contains(&config.orders_per_creator) {
        return Err("Pesanan per kreator harus bilangan bulat 1 sampai 1000000.".to_string());
    }
    Ok(())
}

fn recommendation(
    config: &Config,
    per_order: &PerOrder,
    limits: &Limits,
    program: &Program,
) -> String {
    let mut parts: Vec<String> = Vec::new();

    match per_order.status {
        Status::Rugi => {
            if let Some(rate) = limits.break_even_pct {
                let mut sentence = format!(
                    "Komisi {} membuat pesanan rugi {}. Turunkan komisi di bawah {}",
                    format::percent(config.affiliate_pct),
                    format::rupiah(per_order.net_profit.abs()),
                    format::percent(rate)
                );
                if let Some(price) = limits.required_price {
                    sentence.push_str(&format!(
                        " atau naikkan harga ke minimal {}.",
                        format::rupiah(price)
                    ));
                } else {
                    sentence.push('.');
                }
                parts.push(sentence);
            } else {
                parts.push(format!(
                    "Pesanan rugi {} meski komisi 0%. Naikkan harga atau turunkan HPP, ongkir, dan kemasan.",
                    format::rupiah(per_order.net_profit.abs())
                ));
            }
        }
        Status::Tipis => {
            if let Some(rate) = limits.max_at_target_pct {
                let gap = (config.affiliate_pct - rate).max(0.0);
                let mut sentence = format!(
                    "Margin {} masih di bawah target {}. Komisi aman maksimum {}, turunkan komisi {} poin",
                    format::percent(per_order.margin_pct),
                    format::percent(config.target_margin_pct),
                    format::percent(rate),
                    format::number(gap, 2)
                );
                if let Some(price) = limits.required_price {
                    sentence.push_str(&format!(
                        " atau naikkan harga ke minimal {}.",
                        format::rupiah(price)
                    ));
                } else {
                    sentence.push('.');
                }
                parts.push(sentence);
            } else {
                let mut sentence = format!(
                    "Margin {} di bawah target {}, dan target belum tercapai meski komisi 0%.",
                    format::percent(per_order.margin_pct),
                    format::percent(config.target_margin_pct)
                );
                let mut options: Vec<String> = Vec::new();
                if let Some(max_cogs) = limits.max_cogs {
                    options.push(format!(
                        "turunkan HPP ke maksimum {}",
                        format::rupiah(max_cogs)
                    ));
                }
                if let Some(price) = limits.required_price {
                    options.push(format!(
                        "naikkan harga ke minimal {}",
                        format::rupiah(price)
                    ));
                }
                if options.is_empty() {
                    sentence.push_str(" Naikkan harga atau turunkan biaya tetap.");
                } else {
                    sentence.push_str(&format!(" Pilih: {}.", options.join(" atau ")));
                }
                parts.push(sentence);
            }
        }
        Status::Sehat => match limits.max_at_target_pct {
            Some(rate) => parts.push(format!(
                "Margin {} sudah di atas target {}. Komisi masih bisa naik sampai {}.",
                format::percent(per_order.margin_pct),
                format::percent(config.target_margin_pct),
                format::percent(rate)
            )),
            None => parts.push(format!(
                "Margin {} sudah di atas target {}.",
                format::percent(per_order.margin_pct),
                format::percent(config.target_margin_pct)
            )),
        },
    }

    if per_order.net_profit > 0.0 {
        let result = if program.profit >= 0.0 {
            format!("laba {}", format::rupiah(program.profit))
        } else {
            format!("rugi {}", format::rupiah(program.profit.abs()))
        };
        let mut sentence = match program.roi_pct {
            Some(roi) => format!(
                "Program {} kreator menghasilkan {} (ROI {}).",
                config.creators,
                result,
                format::percent(roi)
            ),
            None => format!(
                "Program {} kreator menghasilkan {} tanpa biaya sampel.",
                config.creators, result
            ),
        };
        if let Some(orders) = program.break_even_orders_per_creator {
            sentence.push_str(&format!(
                " Setiap kreator perlu {} pesanan untuk menutup biaya sampel.",
                format::number(orders as f64, 0)
            ));
        }
        parts.push(sentence);
    } else {
        parts.push(format!(
            "Program {} kreator belum bisa menutup biaya sampel karena laba per pesanan tidak positif.",
            config.creators
        ));
    }

    parts.join(" ")
}

/// Build a report from validated inputs.
pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;

    let price = config.price as f64;
    let refund_rate = config.return_pct / 100.0;
    let completed_rate = 1.0 - refund_rate;

    let net_revenue = price * completed_rate;
    let platform_fee = net_revenue * config.platform_pct / 100.0;
    let affiliate_commission = net_revenue * config.affiliate_pct / 100.0;
    let service_fee = net_revenue * config.service_pct / 100.0;
    let cogs = config.cogs as f64;
    let packaging = config.packaging as f64;
    let shipping = config.seller_shipping as f64;
    let expected_return_cost = refund_rate * config.return_cost as f64;
    let fixed_cost = cogs + packaging + shipping + expected_return_cost;

    let net_profit = net_revenue - platform_fee - affiliate_commission - service_fee - fixed_cost;
    let margin_pct = net_profit / price * 100.0;
    let total_cost = net_revenue - net_profit;

    let per_order = PerOrder {
        net_revenue,
        platform_fee,
        affiliate_commission,
        service_fee,
        cogs,
        packaging,
        shipping,
        expected_return_cost,
        total_cost,
        net_profit,
        margin_pct,
        status: status_for(net_profit, margin_pct, config.target_margin_pct),
    };

    let percentage_take = (config.platform_pct + config.service_pct) / 100.0;
    let target_profit = price * config.target_margin_pct / 100.0;

    let raw_max = 1.0 - percentage_take - (fixed_cost + target_profit) / net_revenue;
    let max_at_target_pct = if raw_max >= 0.0 {
        Some(raw_max * 100.0)
    } else {
        None
    };

    let raw_break_even = 1.0 - percentage_take - fixed_cost / net_revenue;
    let break_even_pct = if raw_break_even >= 0.0 {
        Some(raw_break_even * 100.0)
    } else {
        None
    };

    let price_denominator = completed_rate
        * (1.0
            - config.platform_pct / 100.0
            - config.service_pct / 100.0
            - config.affiliate_pct / 100.0)
        - config.target_margin_pct / 100.0;
    let required_price = if price_denominator > 0.0 {
        Some((fixed_cost / price_denominator).ceil())
    } else {
        None
    };

    let margin_room = net_revenue
        * (1.0
            - config.platform_pct / 100.0
            - config.service_pct / 100.0
            - config.affiliate_pct / 100.0);
    let other_fixed = packaging + shipping + expected_return_cost;
    let raw_max_cogs = margin_room - target_profit - other_fixed;
    let max_cogs = if raw_max_cogs >= 0.0 {
        Some(raw_max_cogs)
    } else {
        None
    };

    let limits = Limits {
        max_at_target_pct,
        break_even_pct,
        required_price,
        max_cogs,
    };

    let total_orders = u64::from(config.creators) * u64::from(config.orders_per_creator);
    let sample_total = f64::from(config.creators) * config.sample_cost as f64;
    let program_profit = total_orders as f64 * net_profit - sample_total;
    let roi_pct = if sample_total > 0.0 {
        Some(program_profit / sample_total * 100.0)
    } else {
        None
    };
    let cost_per_order = sample_total / total_orders as f64;
    let program = Program {
        total_orders,
        sample_total,
        net_per_creator: f64::from(config.orders_per_creator) * net_profit
            - config.sample_cost as f64,
        profit: program_profit,
        roi_pct,
        cost_per_order,
        break_even_orders_per_creator: break_even_orders(config.sample_cost, net_profit),
        status: program_status(program_profit),
    };

    let base_without_commission = net_revenue - platform_fee - service_fee - fixed_cost;
    let mut rates = vec![0.0, 5.0, 10.0, 15.0, 20.0, 25.0, 30.0];
    if !rates
        .iter()
        .any(|rate| (rate - config.affiliate_pct).abs() < 1e-9)
    {
        rates.push(config.affiliate_pct);
    }
    rates.sort_by(|left, right| left.total_cmp(right));

    let commission_ladder = rates
        .iter()
        .map(|rate| {
            let commission = net_revenue * rate / 100.0;
            let row_profit = base_without_commission - commission;
            let row_margin = row_profit / price * 100.0;
            CommissionRow {
                rate_pct: *rate,
                commission,
                net_profit: row_profit,
                margin_pct: row_margin,
                status: status_for(row_profit, row_margin, config.target_margin_pct),
                break_even_orders_per_creator: break_even_orders(config.sample_cost, row_profit),
                program_profit: total_orders as f64 * row_profit - sample_total,
                is_active: (rate - config.affiliate_pct).abs() < 1e-9,
            }
        })
        .collect();

    let recommendation = recommendation(config, &per_order, &limits, &program);

    Ok(Report {
        config: config.clone(),
        per_order,
        limits,
        program,
        commission_ladder,
        recommendation,
    })
}

#[cfg(test)]
mod tests {
    use super::{analyze, validate, Config, ProgramStatus, Status};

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
        close(report.per_order.net_revenue, 142_500.0);
        close(report.per_order.platform_fee, 11_400.0);
        close(report.per_order.affiliate_commission, 14_250.0);
        close(report.per_order.service_fee, 2_850.0);
        close(report.per_order.expected_return_cost, 750.0);
        close(report.per_order.total_cost, 121_250.0);
        close(report.per_order.net_profit, 21_250.0);
        close(report.per_order.margin_pct, 14.166_666_666_666_668);
        assert_eq!(report.per_order.status, Status::Tipis);
    }

    #[test]
    fn default_limits_match_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(
            report
                .limits
                .max_at_target_pct
                .expect("target should be reachable"),
            9.122_807_017_543_86,
        );
        close(
            report
                .limits
                .break_even_pct
                .expect("break even should exist"),
            24.912_280_701_754_39,
        );
        assert_eq!(report.limits.required_price, Some(152_050.0));
        close(
            report.limits.max_cogs.expect("max cogs should exist"),
            78_750.0,
        );
    }

    #[test]
    fn default_program_matches_hand_calculation() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(report.program.total_orders, 300);
        close(report.program.sample_total, 2_000_000.0);
        close(report.program.net_per_creator, 218_750.0);
        close(report.program.profit, 4_375_000.0);
        close(
            report.program.roi_pct.expect("sample cost is positive"),
            218.75,
        );
        close(report.program.cost_per_order, 6_666.666_666_666_667);
        assert_eq!(report.program.break_even_orders_per_creator, Some(5));
        assert_eq!(report.program.status, ProgramStatus::Untung);
    }

    #[test]
    fn ladder_contains_standard_rates_and_marks_active_row() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        let rates: Vec<f64> = report
            .commission_ladder
            .iter()
            .map(|row| row.rate_pct)
            .collect();
        assert_eq!(rates, vec![0.0, 5.0, 10.0, 15.0, 20.0, 25.0, 30.0]);
        let active: Vec<f64> = report
            .commission_ladder
            .iter()
            .filter(|row| row.is_active)
            .map(|row| row.rate_pct)
            .collect();
        assert_eq!(active, vec![10.0]);
        assert_eq!(report.commission_ladder[2].status, Status::Tipis);
        assert_eq!(report.commission_ladder[6].status, Status::Rugi);
    }

    #[test]
    fn custom_rate_is_added_and_sorted() {
        let mut config = Config::new();
        config.affiliate_pct = 12.5;
        let report = analyze(&config).expect("custom rate should be valid");
        let rates: Vec<f64> = report
            .commission_ladder
            .iter()
            .map(|row| row.rate_pct)
            .collect();
        assert_eq!(rates, vec![0.0, 5.0, 10.0, 12.5, 15.0, 20.0, 25.0, 30.0]);
        assert!(report.commission_ladder[3].is_active);
    }

    #[test]
    fn zero_return_rate_removes_return_cost() {
        let mut config = Config::new();
        config.return_pct = 0.0;
        let report = analyze(&config).expect("zero return should be valid");
        close(report.per_order.expected_return_cost, 0.0);
        close(report.per_order.net_revenue, 150_000.0);
        close(report.per_order.net_profit, 28_000.0);
        assert_eq!(report.per_order.status, Status::Sehat);
    }

    #[test]
    fn zero_commission_has_the_highest_profit() {
        let mut config = Config::new();
        config.affiliate_pct = 0.0;
        let report = analyze(&config).expect("zero commission should be valid");
        close(report.per_order.net_profit, 35_500.0);
        close(report.per_order.margin_pct, 23.666_666_666_666_668);
        assert_eq!(report.per_order.status, Status::Sehat);
    }

    #[test]
    fn target_zero_marks_positive_order_as_sehat() {
        let mut config = Config::new();
        config.target_margin_pct = 0.0;
        let report = analyze(&config).expect("zero target should be valid");
        assert_eq!(report.per_order.status, Status::Sehat);
        close(
            report
                .limits
                .max_at_target_pct
                .expect("target should be reachable"),
            24.912_280_701_754_39,
        );
    }

    #[test]
    fn high_cogs_makes_the_order_lose_money() {
        let mut config = Config::new();
        config.cogs = 200_000;
        let report = analyze(&config).expect("high cogs should be valid");
        assert_eq!(report.per_order.status, Status::Rugi);
        assert!(report.limits.break_even_pct.is_none());
        assert!(report.limits.max_at_target_pct.is_none());
        assert_eq!(report.limits.required_price, Some(348_771.0));
    }

    #[test]
    fn target_can_be_unreachable_while_break_even_is_positive() {
        let mut config = Config::new();
        config.cogs = 94_000;
        let report = analyze(&config).expect("high but positive margin should be valid");
        assert_eq!(report.per_order.status, Status::Tipis);
        assert!(report.limits.max_at_target_pct.is_none());
        close(
            report.limits.break_even_pct.expect("break even exists"),
            15.087_719_298_245_614,
        );
        assert_eq!(report.limits.required_price, Some(175_000.0));
        close(
            report.limits.max_cogs.expect("max cogs should exist"),
            78_750.0,
        );
    }

    #[test]
    fn program_break_even_is_empty_when_order_loses_money() {
        let mut config = Config::new();
        config.cogs = 200_000;
        let report = analyze(&config).expect("high cogs should be valid");
        assert!(report.program.break_even_orders_per_creator.is_none());
        assert_eq!(report.program.status, ProgramStatus::Rugi);
    }

    #[test]
    fn zero_sample_cost_has_no_roi_and_zero_break_even_orders() {
        let mut config = Config::new();
        config.sample_cost = 0;
        let report = analyze(&config).expect("zero sample cost should be valid");
        assert!(report.program.roi_pct.is_none());
        assert_eq!(report.program.break_even_orders_per_creator, Some(0));
        close(report.program.cost_per_order, 0.0);
    }

    #[test]
    fn program_can_lose_money_even_when_each_order_is_profitable() {
        let mut config = Config::new();
        config.sample_cost = 1_000_000;
        let report = analyze(&config).expect("large sample cost should be valid");
        assert!(report.per_order.net_profit > 0.0);
        assert!(report.program.profit < 0.0);
        assert_eq!(report.program.status, ProgramStatus::Rugi);
        assert_eq!(report.program.break_even_orders_per_creator, Some(48));
    }

    #[test]
    fn recommendation_mentions_the_safe_commission_limit() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert!(report.recommendation.contains("9,12%"));
        assert!(report.recommendation.contains("152.050"));
        assert!(report.recommendation.contains("4.375.000"));
    }

    #[test]
    fn recommendation_for_loss_mentions_break_even() {
        let mut config = Config::new();
        config.affiliate_pct = 30.0;
        let report = analyze(&config).expect("loss should be valid");
        assert_eq!(report.per_order.status, Status::Rugi);
        assert!(report.recommendation.contains("24,91%"));
    }

    #[test]
    fn validation_rejects_zero_price() {
        let mut config = Config::new();
        config.price = 0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_negative_cogs() {
        let mut config = Config::new();
        config.cogs = -1;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_return_of_one_hundred_percent() {
        let mut config = Config::new();
        config.return_pct = 100.0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_out_of_range_percentages() {
        let mut config = Config::new();
        config.platform_pct = 101.0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.affiliate_pct = -0.5;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.service_pct = f64::NAN;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.target_margin_pct = 120.0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_zero_creators_and_zero_orders() {
        let mut config = Config::new();
        config.creators = 0;
        assert!(validate(&config).is_err());

        let mut config = Config::new();
        config.orders_per_creator = 0;
        assert!(validate(&config).is_err());
    }

    #[test]
    fn validation_rejects_negative_money_fields() {
        for field in 0..4 {
            let mut config = Config::new();
            match field {
                0 => config.seller_shipping = -1,
                1 => config.packaging = -1,
                2 => config.return_cost = -1,
                _ => config.sample_cost = -1,
            }
            assert!(validate(&config).is_err());
        }
    }
}
