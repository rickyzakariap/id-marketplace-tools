//! Pure packing capacity calculations.
//!
//! The model turns daily order volume, packing time, staff count and working
//! hours into a capacity plan. It answers three questions: can the current
//! team ship the orders, how many extra packers are needed, and how much
//! overtime or backlog remains.

use crate::format;

/// Input values for one capacity plan.
#[derive(Debug, Clone)]
pub struct Config {
    pub daily_orders: u32,
    pub surge_pct: f64,
    pub minutes_per_order: f64,
    pub packers: u32,
    pub work_hours: f64,
    pub shifts: u32,
    pub break_minutes: u32,
    pub target_utilization_pct: f64,
    pub overtime_hours: f64,
    pub hourly_wage: i64,
}

impl Config {
    /// Example values used when the CLI runs without flags.
    pub fn new() -> Self {
        Self {
            daily_orders: 180,
            surge_pct: 250.0,
            minutes_per_order: 6.0,
            packers: 3,
            work_hours: 8.0,
            shifts: 1,
            break_minutes: 45,
            target_utilization_pct: 85.0,
            overtime_hours: 2.0,
            hourly_wage: 25_000,
        }
    }
}

impl Default for Config {
    fn default() -> Self {
        Self::new()
    }
}

/// Capacity verdict for a given order volume.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Status {
    Aman,
    Ketat,
    Kurang,
}

impl Status {
    pub fn label(self) -> &'static str {
        match self {
            Self::Aman => "Aman",
            Self::Ketat => "Ketat",
            Self::Kurang => "Kurang",
        }
    }
}

/// One row in the surge scenario table.
#[derive(Debug, Clone)]
pub struct Scenario {
    pub surge_pct: f64,
    pub demand: u32,
    pub capacity: u32,
    pub utilization_pct: f64,
    pub status: Status,
    pub packers_needed: u32,
    pub shortfall: u32,
    pub overtime_per_packer: f64,
    pub labor_cost: i64,
    pub is_active: bool,
}

/// Complete result of one capacity plan.
#[derive(Debug, Clone)]
pub struct Report {
    pub config: Config,
    pub minutes_per_packer_day: f64,
    pub capacity_per_packer: u32,
    pub base_capacity: u32,
    pub usable_capacity: u32,
    pub peak_demand: u32,
    pub average_utilization_pct: f64,
    pub peak_utilization_pct: f64,
    pub status: Status,
    pub shortfall: u32,
    pub packers_needed: u32,
    pub extra_packers_needed: u32,
    pub overtime_needed_per_packer: f64,
    pub overtime_used_per_packer: f64,
    pub capacity_with_overtime: u32,
    pub packers_needed_with_overtime: u32,
    pub extra_packers_with_overtime: u32,
    pub backlog_after_overtime: u32,
    pub days_to_clear: Option<u32>,
    pub regular_labor_cost: i64,
    pub overtime_cost: i64,
    pub total_labor_cost: i64,
    pub labor_cost_per_order: f64,
    pub recommendation: String,
    pub scenarios: Vec<Scenario>,
}

/// Validate every input and the resulting per-packer capacity.
pub fn validate(config: &Config) -> Result<(), String> {
    if !(1..=1_000_000).contains(&config.daily_orders) {
        return Err("Pesanan harian harus bilangan bulat 1 sampai 1000000.".to_string());
    }
    if !config.surge_pct.is_finite() || !(1.0..=1_000.0).contains(&config.surge_pct) {
        return Err("Lonjakan persen harus angka 1 sampai 1000.".to_string());
    }
    if !config.minutes_per_order.is_finite() || !(0.1..=600.0).contains(&config.minutes_per_order) {
        return Err("Menit per pesanan harus angka 0.1 sampai 600.".to_string());
    }
    if !(1..=1_000).contains(&config.packers) {
        return Err("Jumlah packer harus bilangan bulat 1 sampai 1000.".to_string());
    }
    if !config.work_hours.is_finite() || !(0.5..=24.0).contains(&config.work_hours) {
        return Err("Jam kerja per shift harus angka 0.5 sampai 24.".to_string());
    }
    if !(1..=3).contains(&config.shifts) {
        return Err("Jumlah shift harus bilangan bulat 1 sampai 3.".to_string());
    }
    if config.break_minutes > 600 {
        return Err("Istirahat per shift maksimal 600 menit.".to_string());
    }

    let minutes_per_shift = config.work_hours * 60.0 - f64::from(config.break_minutes);
    if minutes_per_shift <= 0.0 {
        return Err(format!(
            "Istirahat {} menit tidak boleh sama atau lebih besar dari jam kerja {} jam.",
            config.break_minutes,
            format::number(config.work_hours, 1)
        ));
    }

    let capacity_per_packer =
        (minutes_per_shift * f64::from(config.shifts) / config.minutes_per_order).floor();
    if capacity_per_packer < 1.0 {
        return Err(
            "Waktu packing per pesanan terlalu lama untuk jam kerja dan jumlah shift ini."
                .to_string(),
        );
    }

    if !config.target_utilization_pct.is_finite()
        || !(1.0..=100.0).contains(&config.target_utilization_pct)
    {
        return Err("Target utilisasi harus angka 1 sampai 100.".to_string());
    }
    if !config.overtime_hours.is_finite() || !(0.0..=8.0).contains(&config.overtime_hours) {
        return Err("Lembur per packer harus angka 0 sampai 8 jam.".to_string());
    }
    if !(0..=10_000_000).contains(&config.hourly_wage) {
        return Err("Upah per jam harus bilangan bulat 0 sampai 10000000.".to_string());
    }

    Ok(())
}

/// Classify demand against usable and base capacity.
pub fn status_for(demand: u32, usable_capacity: u32, base_capacity: u32) -> Status {
    if demand <= usable_capacity {
        Status::Aman
    } else if demand <= base_capacity {
        Status::Ketat
    } else {
        Status::Kurang
    }
}

fn ratio(value: u32, base: u32) -> f64 {
    if base == 0 {
        0.0
    } else {
        f64::from(value) / f64::from(base) * 100.0
    }
}

fn overtime_cost(hours_per_packer: f64, packers: u32, hourly_wage: i64) -> i64 {
    (hours_per_packer * f64::from(packers) * hourly_wage as f64).round() as i64
}

struct RecommendationInput<'a> {
    status: Status,
    config: &'a Config,
    extra_packers: u32,
    extra_packers_with_overtime: u32,
    overtime_needed_per_packer: f64,
    capacity_with_overtime: u32,
    backlog_after_overtime: u32,
    recommended_capacity: u32,
}

fn recommendation(input: &RecommendationInput<'_>) -> String {
    let config = input.config;
    match input.status {
        Status::Aman => format!(
            "Kapasitas cukup untuk lonjakan {}%. Pertahankan {} packer.",
            format::number(config.surge_pct, 1),
            config.packers
        ),
        Status::Ketat => {
            if input.extra_packers > 0 {
                format!(
                    "Kapasitas cukup tetapi utilisasi di atas target. Siapkan {} packer \
                     tambahan bila lonjakan berlanjut.",
                    input.extra_packers
                )
            } else {
                "Kapasitas cukup tetapi utilisasi di atas target. Siapkan buffer waktu \
                 atau turunkan target utilisasi."
                    .to_string()
            }
        }
        Status::Kurang => {
            if input.backlog_after_overtime == 0 {
                format!(
                    "Pakai {} jam lembur per packer. Kapasitas menjadi {} pesanan.",
                    format::number(input.overtime_needed_per_packer, 1),
                    input.capacity_with_overtime
                )
            } else if config.overtime_hours == 0.0 {
                format!(
                    "Tambah {} packer. Lembur tidak tersedia.",
                    input.extra_packers_with_overtime.max(input.extra_packers)
                )
            } else {
                format!(
                    "Tambah {} packer dan pakai {} jam lembur per packer. Kapasitas menjadi \
                     {} pesanan.",
                    input.extra_packers_with_overtime,
                    format::number(config.overtime_hours, 1),
                    input.recommended_capacity
                )
            }
        }
    }
}

fn build_scenarios(
    config: &Config,
    capacity_per_packer: u32,
    base_capacity: u32,
    usable_capacity: u32,
    regular_labor_cost: i64,
) -> Vec<Scenario> {
    let mut percentages = vec![100.0, 150.0, 200.0, 250.0, 300.0];
    let already_listed = percentages
        .iter()
        .any(|value| (*value - config.surge_pct).abs() < f64::EPSILON);
    if !already_listed {
        percentages.push(config.surge_pct);
    }
    percentages.sort_by(|left, right| left.total_cmp(right));

    percentages
        .into_iter()
        .map(|surge_pct| {
            let demand =
                ((f64::from(config.daily_orders) * surge_pct / 100.0).ceil() as u32).max(1);
            let shortfall = demand.saturating_sub(base_capacity);
            let overtime_per_packer =
                f64::from(shortfall) * config.minutes_per_order / 60.0 / f64::from(config.packers);
            let overtime_used = overtime_per_packer.min(config.overtime_hours);
            let labor_cost = regular_labor_cost
                + overtime_cost(overtime_used, config.packers, config.hourly_wage);

            Scenario {
                surge_pct,
                demand,
                capacity: base_capacity,
                utilization_pct: ratio(demand, base_capacity),
                status: status_for(demand, usable_capacity, base_capacity),
                packers_needed: demand.div_ceil(capacity_per_packer),
                shortfall,
                overtime_per_packer,
                labor_cost,
                is_active: (surge_pct - config.surge_pct).abs() < f64::EPSILON,
            }
        })
        .collect()
}

/// Run one capacity plan. Returns a user-facing error for invalid input.
pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;

    let minutes_per_shift = config.work_hours * 60.0 - f64::from(config.break_minutes);
    let minutes_per_packer_day = minutes_per_shift * f64::from(config.shifts);
    let capacity_per_packer = (minutes_per_packer_day / config.minutes_per_order).floor() as u32;
    let base_capacity = config.packers * capacity_per_packer;
    let usable_capacity =
        (f64::from(base_capacity) * config.target_utilization_pct / 100.0).floor() as u32;

    let peak_demand =
        ((f64::from(config.daily_orders) * config.surge_pct / 100.0).ceil() as u32).max(1);
    let average_utilization_pct = ratio(config.daily_orders, base_capacity);
    let peak_utilization_pct = ratio(peak_demand, base_capacity);
    let status = status_for(peak_demand, usable_capacity, base_capacity);

    let shortfall = peak_demand.saturating_sub(base_capacity);
    let packers_needed = peak_demand.div_ceil(capacity_per_packer);
    let extra_packers_needed = packers_needed.saturating_sub(config.packers);

    let minutes_with_overtime = minutes_per_packer_day + config.overtime_hours * 60.0;
    let capacity_with_overtime_per_packer =
        (minutes_with_overtime / config.minutes_per_order).floor() as u32;
    let capacity_with_overtime = config.packers * capacity_with_overtime_per_packer;

    let overtime_needed_per_packer =
        f64::from(shortfall) * config.minutes_per_order / 60.0 / f64::from(config.packers);
    let overtime_used_per_packer = overtime_needed_per_packer.min(config.overtime_hours);
    let overtime_cost = overtime_cost(overtime_used_per_packer, config.packers, config.hourly_wage);

    let packers_needed_with_overtime = peak_demand.div_ceil(capacity_with_overtime_per_packer);
    let extra_packers_with_overtime = packers_needed_with_overtime.saturating_sub(config.packers);

    let backlog_after_overtime = peak_demand.saturating_sub(capacity_with_overtime);
    let spare_capacity = i64::from(capacity_with_overtime) - i64::from(config.daily_orders);
    let days_to_clear = if backlog_after_overtime == 0 {
        None
    } else if spare_capacity > 0 {
        Some((f64::from(backlog_after_overtime) / spare_capacity as f64).ceil() as u32)
    } else {
        None
    };

    let regular_labor_cost = (f64::from(config.packers)
        * f64::from(config.shifts)
        * config.work_hours
        * config.hourly_wage as f64)
        .round() as i64;
    let total_labor_cost = regular_labor_cost + overtime_cost;
    let labor_cost_per_order = total_labor_cost as f64 / f64::from(peak_demand);

    let recommendation_text = recommendation(&RecommendationInput {
        status,
        config,
        extra_packers: extra_packers_needed,
        extra_packers_with_overtime,
        overtime_needed_per_packer,
        capacity_with_overtime,
        backlog_after_overtime,
        recommended_capacity: packers_needed_with_overtime * capacity_with_overtime_per_packer,
    });

    let scenarios = build_scenarios(
        config,
        capacity_per_packer,
        base_capacity,
        usable_capacity,
        regular_labor_cost,
    );

    Ok(Report {
        config: config.clone(),
        minutes_per_packer_day,
        capacity_per_packer,
        base_capacity,
        usable_capacity,
        peak_demand,
        average_utilization_pct,
        peak_utilization_pct,
        status,
        shortfall,
        packers_needed,
        extra_packers_needed,
        overtime_needed_per_packer,
        overtime_used_per_packer,
        capacity_with_overtime,
        packers_needed_with_overtime,
        extra_packers_with_overtime,
        backlog_after_overtime,
        days_to_clear,
        regular_labor_cost,
        overtime_cost,
        total_labor_cost,
        labor_cost_per_order,
        recommendation: recommendation_text,
        scenarios,
    })
}

#[cfg(test)]
mod tests {
    use super::{analyze, status_for, Config, Status};

    fn example() -> Config {
        Config::new()
    }

    #[test]
    fn default_example_has_expected_capacity() {
        let report = analyze(&example()).expect("default config should be valid");
        assert_eq!(report.minutes_per_packer_day, 435.0);
        assert_eq!(report.capacity_per_packer, 72);
        assert_eq!(report.base_capacity, 216);
        assert_eq!(report.usable_capacity, 183);
        assert_eq!(report.peak_demand, 450);
        assert_eq!(report.status, Status::Kurang);
        assert_eq!(report.shortfall, 234);
        assert_eq!(report.packers_needed, 7);
        assert_eq!(report.extra_packers_needed, 4);
    }

    #[test]
    fn default_example_has_expected_overtime_and_cost() {
        let report = analyze(&example()).expect("default config should be valid");
        assert!((report.overtime_needed_per_packer - 7.8).abs() < 1e-9);
        assert_eq!(report.overtime_used_per_packer, 2.0);
        assert_eq!(report.capacity_with_overtime, 276);
        assert_eq!(report.backlog_after_overtime, 174);
        assert_eq!(report.days_to_clear, Some(2));
        assert_eq!(report.packers_needed_with_overtime, 5);
        assert_eq!(report.extra_packers_with_overtime, 2);
        assert_eq!(report.regular_labor_cost, 600_000);
        assert_eq!(report.overtime_cost, 150_000);
        assert_eq!(report.total_labor_cost, 750_000);
    }

    #[test]
    fn low_volume_is_safe() {
        let mut config = example();
        config.daily_orders = 100;
        config.surge_pct = 100.0;
        config.packers = 2;
        let report = analyze(&config).expect("config should be valid");
        assert_eq!(report.base_capacity, 144);
        assert_eq!(report.usable_capacity, 122);
        assert_eq!(report.peak_demand, 100);
        assert_eq!(report.status, Status::Aman);
        assert_eq!(report.shortfall, 0);
        assert!(report.recommendation.contains("Kapasitas cukup"));
    }

    #[test]
    fn demand_between_target_and_capacity_is_tight() {
        let mut config = example();
        config.daily_orders = 200;
        config.surge_pct = 100.0;
        let report = analyze(&config).expect("config should be valid");
        assert_eq!(report.status, Status::Ketat);
        assert_eq!(report.shortfall, 0);
        assert_eq!(report.extra_packers_needed, 0);
    }

    #[test]
    fn boundaries_follow_less_than_or_equal() {
        assert_eq!(status_for(183, 183, 216), Status::Aman);
        assert_eq!(status_for(184, 183, 216), Status::Ketat);
        assert_eq!(status_for(216, 183, 216), Status::Ketat);
        assert_eq!(status_for(217, 183, 216), Status::Kurang);
    }

    #[test]
    fn two_shifts_double_capacity() {
        let mut config = example();
        config.shifts = 2;
        let report = analyze(&config).expect("config should be valid");
        assert_eq!(report.capacity_per_packer, 145);
        assert_eq!(report.base_capacity, 435);
        assert_eq!(report.peak_demand, 450);
        assert_eq!(report.status, Status::Kurang);
    }

    #[test]
    fn zero_overtime_still_reports_backlog() {
        let mut config = example();
        config.overtime_hours = 0.0;
        let report = analyze(&config).expect("config should be valid");
        assert_eq!(report.capacity_with_overtime, 216);
        assert_eq!(report.backlog_after_overtime, 234);
        assert_eq!(report.days_to_clear, Some(7));
        assert_eq!(report.overtime_cost, 0);
        assert!(report.recommendation.contains("Lembur tidak tersedia"));
    }

    #[test]
    fn overtime_alone_can_clear_small_shortfall() {
        let mut config = example();
        config.daily_orders = 150;
        config.surge_pct = 100.0;
        config.packers = 2;
        config.overtime_hours = 1.0;
        let report = analyze(&config).expect("config should be valid");
        assert_eq!(report.base_capacity, 144);
        assert_eq!(report.peak_demand, 150);
        assert_eq!(report.status, Status::Kurang);
        assert!(report.overtime_needed_per_packer <= 1.0);
        assert_eq!(report.backlog_after_overtime, 0);
        assert!(report.recommendation.contains("lembur"));
    }

    #[test]
    fn custom_surge_is_added_to_scenarios_in_order() {
        let mut config = example();
        config.surge_pct = 180.0;
        let report = analyze(&config).expect("config should be valid");
        assert!(report
            .scenarios
            .iter()
            .any(|scenario| (scenario.surge_pct - 180.0).abs() < 1e-9));
        assert!(report
            .scenarios
            .windows(2)
            .all(|pair| pair[0].surge_pct <= pair[1].surge_pct));
        let active = report
            .scenarios
            .iter()
            .find(|scenario| scenario.is_active)
            .expect("active scenario should exist");
        assert_eq!(active.demand, report.peak_demand);
    }

    #[test]
    fn scenario_cost_uses_capped_overtime() {
        let report = analyze(&example()).expect("default config should be valid");
        let worst = report
            .scenarios
            .iter()
            .find(|scenario| (scenario.surge_pct - 300.0).abs() < 1e-9)
            .expect("300 percent scenario should exist");
        assert_eq!(worst.demand, 540);
        assert_eq!(worst.shortfall, 324);
        assert!(worst.overtime_per_packer > 2.0);
        assert_eq!(worst.labor_cost, 750_000);
    }

    #[test]
    fn rejects_zero_and_oversized_inputs() {
        let mut config = example();
        config.daily_orders = 0;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.packers = 0;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.shifts = 4;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.minutes_per_order = 0.0;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.surge_pct = 0.0;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.target_utilization_pct = 0.0;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.overtime_hours = 9.0;
        assert!(analyze(&config).is_err());

        let mut config = example();
        config.hourly_wage = -1;
        assert!(analyze(&config).is_err());
    }

    #[test]
    fn rejects_break_longer_than_shift() {
        let mut config = example();
        config.work_hours = 1.0;
        config.break_minutes = 60;
        let error = analyze(&config).expect_err("break equal to shift must fail");
        assert!(error.contains("Istirahat"));
    }

    #[test]
    fn rejects_packing_time_that_fits_no_order() {
        let mut config = example();
        config.work_hours = 0.5;
        config.break_minutes = 0;
        config.minutes_per_order = 600.0;
        let error = analyze(&config).expect_err("zero capacity must fail");
        assert!(error.contains("terlalu lama"));
    }

    #[test]
    fn default_recommendation_adds_packers_and_overtime() {
        let report = analyze(&example()).expect("default config should be valid");
        assert!(report.recommendation.contains("Tambah 2 packer"));
        assert!(report.recommendation.contains("460 pesanan"));
    }
}
