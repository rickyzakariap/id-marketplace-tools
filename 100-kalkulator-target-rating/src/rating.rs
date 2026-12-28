//! Pure rating-target math: reviews needed to reach a displayed rating,
//! follow-up program cost and time, one-star buffer and scenarios.
//! No I/O happens here.

use crate::format;

const EPSILON: f64 = 1e-9;
const MAX_REVIEWS: u64 = 1_000_000_000;
const MAX_CONTACTS: u64 = 1_000_000_000_000;
const RATING_LADDER: [f64; 3] = [5.0, 4.9, 4.8];

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Config {
    pub current_rating: f64,
    pub review_count: u64,
    pub target_rating: f64,
    pub new_review_rating: f64,
    pub orders_per_month: u64,
    pub response_rate_pct: f64,
    pub cost_per_contact: i64,
}

impl Config {
    pub fn new() -> Self {
        Self {
            current_rating: 4.6,
            review_count: 120,
            target_rating: 4.8,
            new_review_rating: 5.0,
            orders_per_month: 200,
            response_rate_pct: 10.0,
            cost_per_contact: 1_500,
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
    SudahTercapai,
    TidakMungkin,
    Cepat,
    Wajar,
    Lama,
    SangatLama,
}

impl Verdict {
    pub fn label(self) -> &'static str {
        match self {
            Self::SudahTercapai => "Sudah tercapai",
            Self::TidakMungkin => "Tidak mungkin",
            Self::Cepat => "Cepat",
            Self::Wajar => "Wajar",
            Self::Lama => "Lama",
            Self::SangatLama => "Sangat lama",
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct Plan {
    pub required_reviews: Option<u64>,
    pub total_reviews_after: Option<u64>,
    pub contacts: Option<u64>,
    pub months: Option<f64>,
    pub total_cost: Option<f64>,
    pub status: Verdict,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Buffer {
    pub tolerated_one_star: Option<u64>,
    pub recovery_five_star: Option<u64>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Scenario {
    pub new_review_rating: f64,
    pub required_reviews: Option<u64>,
    pub contacts: Option<u64>,
    pub months: Option<f64>,
    pub total_cost: Option<f64>,
    pub is_actual: bool,
    pub status: Verdict,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Report {
    pub config: Config,
    pub rating_sum: f64,
    pub display_threshold: f64,
    pub gap_to_target: f64,
    pub gap_to_display: f64,
    pub display_plan: Plan,
    pub exact_plan: Plan,
    pub buffer: Buffer,
    pub cost_per_review: f64,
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
    check_f64("Rating sekarang", config.current_rating, 0.0, 5.0)?;
    if config.review_count > 1_000_000_000 {
        return Err("Jumlah ulasan harus antara 0 dan 1.000.000.000.".to_string());
    }
    if config.review_count == 0 && config.current_rating != 0.0 {
        return Err("Rating sekarang harus 0 jika jumlah ulasan 0.".to_string());
    }
    if config.review_count > 0 && config.current_rating < 1.0 {
        return Err("Rating sekarang harus antara 1,00 dan 5,00 jika ada ulasan.".to_string());
    }
    check_f64("Target rating", config.target_rating, 1.0, 5.0)?;
    check_f64("Rata-rata ulasan baru", config.new_review_rating, 1.0, 5.0)?;
    if config.orders_per_month < 1 || config.orders_per_month > 10_000_000 {
        return Err("Pesanan per bulan harus antara 1 dan 10.000.000.".to_string());
    }
    check_f64(
        "Tingkat respons persen",
        config.response_rate_pct,
        0.1,
        100.0,
    )?;
    check_i64(
        "Biaya per kontak",
        config.cost_per_contact,
        0,
        1_000_000_000,
    )?;
    Ok(())
}

/// Minimum actual average that displays as `target` when rounded to 2 decimals.
pub fn display_threshold(target: f64) -> f64 {
    (target - 0.005).max(0.0)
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

fn floor_bounded(value: f64, max: u64) -> Option<u64> {
    if !value.is_finite() {
        return None;
    }
    if value < 0.0 {
        return Some(0);
    }
    let rounded = (value + EPSILON).floor();
    if !rounded.is_finite() || rounded > max as f64 {
        return None;
    }
    Some(rounded as u64)
}

fn current_average(config: &Config) -> Option<f64> {
    if config.review_count == 0 {
        None
    } else {
        Some(config.current_rating)
    }
}

fn already_at(config: &Config, threshold: f64) -> bool {
    match current_average(config) {
        Some(average) => average + EPSILON >= threshold,
        None => false,
    }
}

fn required_reviews_for(config: &Config, threshold: f64, new_rating: f64) -> Option<u64> {
    if threshold <= 0.0 || already_at(config, threshold) {
        return Some(0);
    }
    if new_rating <= threshold + EPSILON {
        return None;
    }
    let count = config.review_count as f64;
    let rating_sum = config.current_rating * count;
    let numerator = threshold * count - rating_sum;
    if numerator <= 0.0 {
        return Some(1);
    }
    let raw = numerator / (new_rating - threshold);
    let count_needed = ceil_bounded(raw, MAX_REVIEWS)?;
    Some(count_needed.max(1))
}

fn verdict_for_months(months: f64) -> Verdict {
    if months <= 2.0 + EPSILON {
        Verdict::Cepat
    } else if months <= 6.0 + EPSILON {
        Verdict::Wajar
    } else if months <= 12.0 + EPSILON {
        Verdict::Lama
    } else {
        Verdict::SangatLama
    }
}

fn impossible_plan() -> Plan {
    Plan {
        required_reviews: None,
        total_reviews_after: None,
        contacts: None,
        months: None,
        total_cost: None,
        status: Verdict::TidakMungkin,
    }
}

fn build_plan(config: &Config, threshold: f64, new_rating: f64) -> Plan {
    if already_at(config, threshold) {
        return Plan {
            required_reviews: Some(0),
            total_reviews_after: Some(config.review_count),
            contacts: Some(0),
            months: Some(0.0),
            total_cost: Some(0.0),
            status: Verdict::SudahTercapai,
        };
    }

    let required = match required_reviews_for(config, threshold, new_rating) {
        Some(value) => value,
        None => return impossible_plan(),
    };
    let contacts_raw = required as f64 * 100.0 / config.response_rate_pct;
    let contacts = match ceil_bounded(contacts_raw, MAX_CONTACTS) {
        Some(value) => value,
        None => return impossible_plan(),
    };
    let months = contacts as f64 / config.orders_per_month as f64;
    let total_cost = contacts as f64 * config.cost_per_contact as f64;

    Plan {
        required_reviews: Some(required),
        total_reviews_after: Some(config.review_count + required),
        contacts: Some(contacts),
        months: Some(months),
        total_cost: Some(total_cost),
        status: verdict_for_months(months),
    }
}

fn build_buffer(config: &Config, threshold: f64, plan: &Plan) -> Buffer {
    let required = match plan.required_reviews {
        Some(value) => value,
        None => {
            return Buffer {
                tolerated_one_star: None,
                recovery_five_star: None,
            }
        }
    };
    let reviews_after = config.review_count + required;
    if reviews_after == 0 {
        return Buffer {
            tolerated_one_star: None,
            recovery_five_star: None,
        };
    }
    let sum_after = config.current_rating * config.review_count as f64
        + required as f64 * config.new_review_rating;
    let average_after = sum_after / reviews_after as f64;

    let tolerated_one_star = if threshold <= 1.0 + EPSILON {
        None
    } else if average_after + EPSILON < threshold {
        Some(0)
    } else {
        let raw = (sum_after - threshold * reviews_after as f64) / (threshold - 1.0);
        floor_bounded(raw, MAX_REVIEWS)
    };

    let recovery_five_star = {
        let reviews_with_one = reviews_after + 1;
        let sum_with_one = sum_after + 1.0;
        if sum_with_one / reviews_with_one as f64 + EPSILON >= threshold {
            Some(0)
        } else if 5.0 - threshold <= EPSILON {
            None
        } else {
            let raw = (threshold * reviews_with_one as f64 - sum_with_one) / (5.0 - threshold);
            ceil_bounded(raw, MAX_REVIEWS)
        }
    };

    Buffer {
        tolerated_one_star,
        recovery_five_star,
    }
}

fn collect_ratings(actual: f64) -> Vec<f64> {
    let mut ratings = Vec::with_capacity(RATING_LADDER.len() + 1);
    for rating in RATING_LADDER {
        ratings.push(rating);
    }
    if !ratings.iter().any(|rating| (rating - actual).abs() < 1e-9) {
        ratings.push(actual);
    }
    ratings.sort_by(|left, right| right.partial_cmp(left).unwrap_or(std::cmp::Ordering::Equal));
    ratings.dedup_by(|left, right| (*left - *right).abs() < 1e-9);
    ratings
}

fn build_scenarios(config: &Config, threshold: f64) -> Vec<Scenario> {
    collect_ratings(config.new_review_rating)
        .into_iter()
        .map(|rating| {
            let mut trial = *config;
            trial.new_review_rating = rating;
            let plan = build_plan(&trial, threshold, rating);
            Scenario {
                new_review_rating: rating,
                required_reviews: plan.required_reviews,
                contacts: plan.contacts,
                months: plan.months,
                total_cost: plan.total_cost,
                is_actual: (rating - config.new_review_rating).abs() < 1e-9,
                status: plan.status,
            }
        })
        .collect()
}

fn option_u64(value: Option<u64>) -> String {
    match value {
        Some(number_value) => format::number(number_value as f64, 0),
        None => "tidak mungkin".to_string(),
    }
}

fn option_months(value: Option<f64>) -> String {
    match value {
        Some(number_value) => format!("{} bulan", format::number(number_value, 1)),
        None => "tidak tersedia".to_string(),
    }
}

fn option_cost(value: Option<f64>) -> String {
    match value {
        Some(number_value) => format::rupiah(number_value),
        None => "tidak tersedia".to_string(),
    }
}

fn build_recommendation(report: &Report) -> String {
    let config = &report.config;
    let display = &report.display_plan;

    if display.status == Verdict::SudahTercapai {
        let tolerated = option_u64(report.buffer.tolerated_one_star);
        return format!(
            "Rating sekarang {} sudah menampilkan target {}. Tidak perlu menambah ulasan. \
             {} ulasan bintang 1 berturut-turut masih ditoleransi sebelum rating tampil turun \
             di bawah target.",
            format::number(config.current_rating, 2),
            format::number(config.target_rating, 2),
            tolerated
        );
    }

    if display.status == Verdict::TidakMungkin {
        return format!(
            "Target tampil {} tidak mungkin dicapai dengan rata-rata ulasan baru {} bintang. \
             Naikkan rata-rata ulasan baru di atas ambang tampil {}, atau turunkan target.",
            format::number(config.target_rating, 2),
            format::number(config.new_review_rating, 2),
            format::number(report.display_threshold, 3)
        );
    }

    let required = option_u64(display.required_reviews);
    let contacts = option_u64(display.contacts);
    let months = option_months(display.months);
    let cost = option_cost(display.total_cost);
    let exact_part = match report.exact_plan.required_reviews {
        Some(value) => format!(
            "Rata-rata tepat {} butuh {} ulasan ({} pembeli, {}).",
            format::number(config.target_rating, 2),
            format::number(value as f64, 0),
            option_u64(report.exact_plan.contacts),
            option_months(report.exact_plan.months)
        ),
        None => format!(
            "Rata-rata tepat {} tidak mungkin dengan rata-rata ulasan baru ini.",
            format::number(config.target_rating, 2)
        ),
    };
    let buffer_part = match (
        report.buffer.tolerated_one_star,
        report.buffer.recovery_five_star,
    ) {
        (Some(0), Some(recovery)) => format!(
            "Bantalan masih nol: 1 ulasan bintang 1 langsung menurunkan rating di bawah target \
             dan butuh {} ulasan bintang 5 untuk pulih.",
            format::number(recovery as f64, 0)
        ),
        (Some(tolerated), Some(recovery)) => format!(
            "Setelah target tampil tercapai, {} ulasan bintang 1 masih ditoleransi dan 1 ulasan \
             bintang 1 butuh {} ulasan bintang 5 untuk pulih.",
            format::number(tolerated as f64, 0),
            format::number(recovery as f64, 0)
        ),
        _ => "Bantalan bintang 1 belum bisa dihitung untuk target ini.".to_string(),
    };

    format!(
        "Rating tampil {} tercapai setelah {} ulasan baru rata-rata {} bintang. Dengan tingkat \
         respons {}, hubungi {} pembeli selama {} dengan biaya {}. {} {}",
        format::number(config.target_rating, 2),
        required,
        format::number(config.new_review_rating, 2),
        format::percent(config.response_rate_pct),
        contacts,
        months,
        cost,
        exact_part,
        buffer_part
    )
}

pub fn analyze(config: &Config) -> Result<Report, String> {
    validate(config)?;

    let rating_sum = config.current_rating * config.review_count as f64;
    let display_threshold = display_threshold(config.target_rating);
    let display_plan = build_plan(config, display_threshold, config.new_review_rating);
    let exact_plan = build_plan(config, config.target_rating, config.new_review_rating);
    let buffer = build_buffer(config, display_threshold, &display_plan);
    let scenarios = build_scenarios(config, display_threshold);
    let cost_per_review = config.cost_per_contact as f64 / (config.response_rate_pct / 100.0);

    let mut report = Report {
        config: *config,
        rating_sum,
        display_threshold,
        gap_to_target: config.target_rating - config.current_rating,
        gap_to_display: display_threshold - config.current_rating,
        display_plan: display_plan.clone(),
        exact_plan,
        buffer,
        cost_per_review,
        verdict: display_plan.status,
        scenarios,
        recommendation: String::new(),
    };
    report.recommendation = build_recommendation(&report);
    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::{analyze, display_threshold, validate, Buffer, Config, Plan, Scenario, Verdict};

    fn close(actual: f64, expected: f64) {
        assert!(
            (actual - expected).abs() < 1e-6,
            "expected {expected}, got {actual}"
        );
    }

    #[test]
    fn default_config_produces_expected_plan() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        close(report.rating_sum, 552.0);
        close(report.display_threshold, 4.795);
        close(report.gap_to_target, 0.2);
        close(report.gap_to_display, 0.195);
        assert_eq!(
            report.display_plan,
            Plan {
                required_reviews: Some(115),
                total_reviews_after: Some(235),
                contacts: Some(1_150),
                months: Some(5.75),
                total_cost: Some(1_725_000.0),
                status: Verdict::Wajar,
            }
        );
        assert_eq!(report.display_plan.status, Verdict::Wajar);
        assert_eq!(report.verdict, Verdict::Wajar);
        close(report.cost_per_review, 15_000.0);
    }

    #[test]
    fn exact_target_plan_differs_from_displayed_target() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(
            report.exact_plan,
            Plan {
                required_reviews: Some(120),
                total_reviews_after: Some(240),
                contacts: Some(1_200),
                months: Some(6.0),
                total_cost: Some(1_800_000.0),
                status: Verdict::Wajar,
            }
        );
    }

    #[test]
    fn buffer_uses_display_state_after_planned_reviews() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert_eq!(
            report.buffer,
            Buffer {
                tolerated_one_star: Some(0),
                recovery_five_star: Some(18),
            }
        );
    }

    #[test]
    fn scenarios_are_sorted_and_mark_actual() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        let ratings: Vec<f64> = report
            .scenarios
            .iter()
            .map(|row| row.new_review_rating)
            .collect();
        assert_eq!(ratings, vec![5.0, 4.9, 4.8]);
        assert_eq!(
            report.scenarios[0],
            Scenario {
                new_review_rating: 5.0,
                required_reviews: Some(115),
                contacts: Some(1_150),
                months: Some(5.75),
                total_cost: Some(1_725_000.0),
                is_actual: true,
                status: Verdict::Wajar,
            }
        );
        assert_eq!(report.scenarios[1].required_reviews, Some(223));
        assert_eq!(report.scenarios[1].contacts, Some(2_230));
        close(report.scenarios[1].months.unwrap_or(0.0), 11.15);
        assert_eq!(report.scenarios[1].status, Verdict::Lama);
        assert_eq!(report.scenarios[2].required_reviews, Some(4_680));
        assert_eq!(report.scenarios[2].contacts, Some(46_800));
        close(report.scenarios[2].months.unwrap_or(0.0), 234.0);
        assert_eq!(report.scenarios[2].status, Verdict::SangatLama);
    }

    #[test]
    fn custom_new_rating_is_added_to_scenario_ladder() {
        let mut config = Config::new();
        config.new_review_rating = 4.95;
        let report = analyze(&config).expect("custom rating should be valid");
        let ratings: Vec<f64> = report
            .scenarios
            .iter()
            .map(|row| row.new_review_rating)
            .collect();
        assert_eq!(ratings, vec![5.0, 4.95, 4.9, 4.8]);
        assert!(report.scenarios[1].is_actual);
        assert!(!report.scenarios[0].is_actual);
    }

    #[test]
    fn already_achieved_target_needs_zero_reviews() {
        let mut config = Config::new();
        config.current_rating = 4.9;
        config.review_count = 100;
        config.target_rating = 4.8;
        let report = analyze(&config).expect("already achieved target is valid");
        assert_eq!(report.display_plan.required_reviews, Some(0));
        assert_eq!(report.display_plan.contacts, Some(0));
        assert_eq!(report.display_plan.months, Some(0.0));
        assert_eq!(report.display_plan.total_cost, Some(0.0));
        assert_eq!(report.verdict, Verdict::SudahTercapai);
        assert_eq!(report.buffer.tolerated_one_star, Some(2));
        assert_eq!(report.buffer.recovery_five_star, Some(0));
        assert!(report
            .recommendation
            .contains("sudah menampilkan target 4,80"));
    }

    #[test]
    fn zero_reviews_requires_one_review_and_is_fast() {
        let mut config = Config::new();
        config.current_rating = 0.0;
        config.review_count = 0;
        config.target_rating = 4.8;
        let report = analyze(&config).expect("new store is valid");
        assert_eq!(report.display_plan.required_reviews, Some(1));
        assert_eq!(report.exact_plan.required_reviews, Some(1));
        assert_eq!(report.display_plan.contacts, Some(10));
        close(report.display_plan.months.unwrap_or(0.0), 0.05);
        assert_eq!(report.verdict, Verdict::Cepat);
        assert_eq!(report.buffer.tolerated_one_star, Some(0));
        assert_eq!(report.buffer.recovery_five_star, Some(18));
    }

    #[test]
    fn target_five_is_possible_displayed_but_not_exact() {
        let mut config = Config::new();
        config.target_rating = 5.0;
        let report = analyze(&config).expect("target five is valid");
        assert_eq!(report.display_plan.required_reviews, Some(9_480));
        assert_eq!(report.exact_plan.required_reviews, None);
        assert_eq!(report.exact_plan.status, Verdict::TidakMungkin);
        assert_eq!(report.verdict, Verdict::SangatLama);
    }

    #[test]
    fn new_review_average_equal_to_target_only_reaches_displayed_target() {
        let mut config = Config::new();
        config.new_review_rating = 4.8;
        let report = analyze(&config).expect("equal average is valid");
        assert_eq!(report.display_plan.required_reviews, Some(4_680));
        assert_eq!(report.exact_plan.required_reviews, None);
    }

    #[test]
    fn new_review_average_below_threshold_is_impossible() {
        let mut config = Config::new();
        config.new_review_rating = 4.5;
        let report = analyze(&config).expect("low new average is valid");
        assert_eq!(report.display_plan.required_reviews, None);
        assert_eq!(report.display_plan.status, Verdict::TidakMungkin);
        assert_eq!(report.exact_plan.required_reviews, None);
        assert_eq!(report.buffer.tolerated_one_star, None);
        assert_eq!(report.buffer.recovery_five_star, None);
        assert!(report.recommendation.contains("tidak mungkin"));
        let actual = report
            .scenarios
            .iter()
            .find(|row| row.is_actual)
            .expect("actual scenario should exist");
        assert_eq!(actual.new_review_rating, 4.5);
        assert_eq!(actual.required_reviews, None);
        assert_eq!(actual.status, Verdict::TidakMungkin);
    }

    #[test]
    fn zero_cost_and_high_response_rate_change_time_and_cost() {
        let mut config = Config::new();
        config.response_rate_pct = 50.0;
        config.cost_per_contact = 0;
        let report = analyze(&config).expect("custom response and cost are valid");
        assert_eq!(report.display_plan.contacts, Some(230));
        close(report.display_plan.months.unwrap_or(0.0), 1.15);
        assert_eq!(report.display_plan.total_cost, Some(0.0));
        assert_eq!(report.cost_per_review, 0.0);
        assert_eq!(report.verdict, Verdict::Cepat);
    }

    #[test]
    fn response_rate_boundary_and_rounding() {
        let mut config = Config::new();
        config.response_rate_pct = 0.1;
        let report = analyze(&config).expect("minimum response rate is valid");
        assert_eq!(report.display_plan.contacts, Some(115_000));
        close(report.display_plan.months.unwrap_or(0.0), 575.0);
        assert_eq!(report.verdict, Verdict::SangatLama);
        close(report.cost_per_review, 1_500_000.0);
    }

    #[test]
    fn validation_rejects_out_of_range_and_invalid_combinations() {
        let mut cases: Vec<(&str, Config)> = Vec::new();

        let mut config = Config::new();
        config.current_rating = 5.5;
        cases.push(("rating above five", config));

        let mut config = Config::new();
        config.current_rating = -0.1;
        cases.push(("negative rating", config));

        let mut config = Config::new();
        config.current_rating = 4.5;
        config.review_count = 0;
        cases.push(("rating with zero reviews", config));

        let mut config = Config::new();
        config.current_rating = 0.0;
        config.review_count = 10;
        cases.push(("zero rating with reviews", config));

        let mut config = Config::new();
        config.review_count = 1_000_000_001;
        cases.push(("too many reviews", config));

        let mut config = Config::new();
        config.target_rating = 0.9;
        cases.push(("target below one", config));

        let mut config = Config::new();
        config.target_rating = 5.1;
        cases.push(("target above five", config));

        let mut config = Config::new();
        config.new_review_rating = 0.5;
        cases.push(("new rating below one", config));

        let mut config = Config::new();
        config.new_review_rating = 5.5;
        cases.push(("new rating above five", config));

        let mut config = Config::new();
        config.new_review_rating = f64::NAN;
        cases.push(("new rating NaN", config));

        let mut config = Config::new();
        config.orders_per_month = 0;
        cases.push(("zero orders", config));

        let mut config = Config::new();
        config.orders_per_month = 10_000_001;
        cases.push(("too many orders", config));

        let mut config = Config::new();
        config.response_rate_pct = 0.0;
        cases.push(("zero response rate", config));

        let mut config = Config::new();
        config.response_rate_pct = 100.1;
        cases.push(("response rate above hundred", config));

        let mut config = Config::new();
        config.response_rate_pct = f64::INFINITY;
        cases.push(("response rate infinity", config));

        let mut config = Config::new();
        config.cost_per_contact = -1;
        cases.push(("negative cost", config));

        let mut config = Config::new();
        config.cost_per_contact = 1_000_000_001;
        cases.push(("cost too large", config));

        assert_eq!(cases.len(), 17);
        for (name, config) in cases {
            assert!(validate(&config).is_err(), "{name} should be rejected");
            assert!(analyze(&config).is_err(), "{name} should fail analyze");
        }
    }

    #[test]
    fn validation_accepts_boundary_values() {
        let mut config = Config::new();
        config.current_rating = 1.0;
        config.review_count = 1;
        config.target_rating = 1.0;
        config.new_review_rating = 1.0;
        config.orders_per_month = 1;
        config.response_rate_pct = 100.0;
        config.cost_per_contact = 0;
        assert!(validate(&config).is_ok());

        let mut config = Config::new();
        config.current_rating = 5.0;
        config.review_count = 10;
        config.target_rating = 5.0;
        config.new_review_rating = 5.0;
        config.orders_per_month = 10_000_000;
        config.response_rate_pct = 0.1;
        config.cost_per_contact = 1_000_000_000;
        assert!(validate(&config).is_ok());
    }

    #[test]
    fn display_threshold_handles_small_targets() {
        close(display_threshold(4.8), 4.795);
        close(display_threshold(3.0), 2.995);
        close(display_threshold(1.0), 0.995);
    }

    #[test]
    fn materiality_verdict_boundaries() {
        // 115 reviews at 10% response and 200 orders/month is 5.75 months.
        let mut config = Config::new();
        config.orders_per_month = 600;
        let report = analyze(&config).expect("faster orders are valid");
        close(report.display_plan.months.unwrap_or(0.0), 1150.0 / 600.0);
        assert_eq!(report.verdict, Verdict::Cepat);

        let mut config = Config::new();
        config.orders_per_month = 200;
        let report = analyze(&config).expect("default orders are valid");
        assert_eq!(report.verdict, Verdict::Wajar);

        let mut config = Config::new();
        config.orders_per_month = 100;
        let report = analyze(&config).expect("slower orders are valid");
        close(report.display_plan.months.unwrap_or(0.0), 11.5);
        assert_eq!(report.verdict, Verdict::Lama);

        let mut config = Config::new();
        config.orders_per_month = 50;
        let report = analyze(&config).expect("very slow orders are valid");
        close(report.display_plan.months.unwrap_or(0.0), 23.0);
        assert_eq!(report.verdict, Verdict::SangatLama);
    }

    #[test]
    fn recommendation_mentions_display_plan_exact_plan_and_buffer() {
        let report = analyze(&Config::new()).expect("default config should be valid");
        assert!(report
            .recommendation
            .contains("Rating tampil 4,80 tercapai setelah 115 ulasan baru"));
        assert!(report.recommendation.contains("Rp 1.725.000"));
        assert!(report
            .recommendation
            .contains("Rata-rata tepat 4,80 butuh 120 ulasan"));
        assert!(report
            .recommendation
            .contains("butuh 18 ulasan bintang 5 untuk pulih"));
    }
}
