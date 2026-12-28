//! Indonesian number formatting for user-facing output.

/// Format a number with Indonesian separators: dot for thousands and comma
/// for decimals. Returns "0" for non-finite values so output never contains
/// NaN or infinity.
pub fn number(value: f64, decimals: usize) -> String {
    if !value.is_finite() {
        return "0".to_string();
    }

    let negative = value < 0.0;
    let factor = 10f64.powi(decimals as i32);
    let rounded = (value.abs() * factor).round() / factor;
    let raw = format!("{:.*}", decimals, rounded);

    let (integer_part, fraction_part) = match raw.split_once('.') {
        Some((integer, fraction)) => (integer, Some(fraction)),
        None => (raw.as_str(), None),
    };

    let mut grouped = String::with_capacity(integer_part.len() + integer_part.len() / 3);
    for (index, character) in integer_part.chars().enumerate() {
        if index > 0 && (integer_part.len() - index) % 3 == 0 {
            grouped.push('.');
        }
        grouped.push(character);
    }

    let mut output = String::new();
    if negative && rounded != 0.0 {
        output.push('-');
    }
    output.push_str(&grouped);
    if let Some(fraction) = fraction_part {
        output.push(',');
        output.push_str(fraction);
    }
    output
}

/// Format rupiah without decimals. Negative values use the "-Rp" form.
pub fn rupiah(value: f64) -> String {
    if !value.is_finite() {
        return "Rp 0".to_string();
    }

    let rounded = value.abs().round();
    if value < 0.0 && rounded != 0.0 {
        format!("-Rp {}", number(rounded, 0))
    } else {
        format!("Rp {}", number(rounded, 0))
    }
}

/// Format a percentage with two decimals.
pub fn percent(value: f64) -> String {
    format!("{}%", number(value, 2))
}

/// Format a number for CSV: dot decimal, no thousands separator.
pub fn decimal(value: f64, decimals: usize) -> String {
    if !value.is_finite() {
        return "0".to_string();
    }
    let factor = 10f64.powi(decimals as i32);
    let rounded = (value * factor).round() / factor;
    let normalized = if rounded == 0.0 { 0.0 } else { rounded };
    format!("{:.*}", decimals, normalized)
}

#[cfg(test)]
mod tests {
    use super::{decimal, number, percent, rupiah};

    #[test]
    fn groups_thousands_and_uses_decimal_comma() {
        assert_eq!(number(1_234_567.891, 2), "1.234.567,89");
        assert_eq!(number(1_000.0, 0), "1.000");
        assert_eq!(number(999_999.999, 2), "1.000.000,00");
        assert_eq!(number(4.795, 3), "4,795");
    }

    #[test]
    fn formats_rupiah_and_negative_rupiah() {
        assert_eq!(rupiah(1_725_000.0), "Rp 1.725.000");
        assert_eq!(rupiah(-15_000.0), "-Rp 15.000");
        assert_eq!(rupiah(0.0), "Rp 0");
    }

    #[test]
    fn formats_percent_with_two_decimals() {
        assert_eq!(percent(10.0), "10,00%");
        assert_eq!(percent(0.632_911), "0,63%");
    }

    #[test]
    fn formats_csv_decimals_with_a_dot() {
        assert_eq!(decimal(115.0, 0), "115");
        assert_eq!(decimal(5.75, 2), "5.75");
        assert_eq!(decimal(-2.5, 2), "-2.50");
    }

    #[test]
    fn non_finite_values_become_zero() {
        assert_eq!(number(f64::NAN, 2), "0");
        assert_eq!(rupiah(f64::INFINITY), "Rp 0");
        assert_eq!(decimal(f64::NEG_INFINITY, 2), "0");
    }
}
