//! Fractional index strings: a rank sorts by plain string comparison, and there
//! is always room for a new rank between two others.
//!
//! A rank is a fraction `0.d1d2d3…` in base 62, written with the digits below
//! (they are in ASCII order). A rank never ends in the zero digit, which keeps
//! it unique as a fraction.

use crate::error::{Error, Result};

const DIGITS: &[u8; 62] = b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const BASE: usize = DIGITS.len();
const ZERO: u8 = DIGITS[0];

/// A rank strictly between `lower` and `upper`. `None` means no bound on that
/// side: `between(None, Some(first))` goes before the first rank.
pub fn between(lower: Option<&str>, upper: Option<&str>) -> Result<String> {
    for rank in [lower, upper].into_iter().flatten() {
        if !is_valid(rank) {
            return Err(Error::Internal(format!("invalid rank {rank:?}")));
        }
    }
    if let (Some(lower), Some(upper)) = (lower, upper) {
        if lower >= upper {
            return Err(Error::Invalid(
                "the lower rank must sort before the upper one".into(),
            ));
        }
    }
    Ok(midpoint(
        lower.unwrap_or("").as_bytes(),
        upper.map(str::as_bytes),
    ))
}

fn is_valid(rank: &str) -> bool {
    !rank.is_empty()
        && rank.bytes().all(|b| DIGITS.contains(&b))
        && !rank.ends_with(char::from(ZERO))
}

fn digit_value(byte: u8) -> usize {
    DIGITS.iter().position(|d| *d == byte).unwrap_or(0)
}

/// `lower < upper` as fractions; `lower` may be empty (zero), `upper` `None` (one).
fn midpoint(lower: &[u8], upper: Option<&[u8]>) -> String {
    if let Some(upper) = upper {
        // Keep the digits the two share, then split what is left.
        let shared = (0..upper.len())
            .take_while(|&i| lower.get(i).copied().unwrap_or(ZERO) == upper[i])
            .count();
        if shared > 0 {
            let rest_of_lower = lower.get(shared..).unwrap_or(&[]);
            let tail = midpoint(rest_of_lower, Some(&upper[shared..]));
            return format!("{}{tail}", String::from_utf8_lossy(&upper[..shared]));
        }
    }
    let low = lower.first().map_or(0, |b| digit_value(*b));
    let high = upper.map_or(BASE, |u| digit_value(u[0]));
    if high - low > 1 {
        return char::from(DIGITS[(low + high).div_ceil(2)]).to_string();
    }
    match upper {
        // The digits are adjacent and `upper` goes on: its first digit alone is
        // above `lower` and below `upper`.
        Some(upper) if upper.len() > 1 => char::from(upper[0]).to_string(),
        // Otherwise keep `lower`'s digit and look for room after it.
        _ => format!(
            "{}{}",
            char::from(DIGITS[low]),
            midpoint(lower.get(1..).unwrap_or(&[]), None)
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn between_ok(lower: Option<&str>, upper: Option<&str>) -> String {
        between(lower, upper).unwrap()
    }

    #[test]
    fn the_first_rank_has_no_bounds() {
        let rank = between_ok(None, None);
        assert!(is_valid(&rank), "{rank}");
    }

    #[test]
    fn a_rank_before_the_first_and_after_the_last() {
        let middle = between_ok(None, None);
        let before = between_ok(None, Some(&middle));
        let after = between_ok(Some(&middle), None);
        assert!(
            before < middle && middle < after,
            "{before} {middle} {after}"
        );
    }

    #[test]
    fn a_rank_sits_strictly_between_two_ranks_even_when_they_are_close() {
        let pairs = [
            ("V", "W"),
            ("V", "V1"),
            ("V", "VV"),
            ("1", "2"),
            ("Vz", "W"),
            ("zzz", "zzzz1"),
            ("1", "10001"),
        ];
        for (lower, upper) in pairs {
            let rank = between_ok(Some(lower), Some(upper));
            assert!(
                lower < rank.as_str() && rank.as_str() < upper && is_valid(&rank),
                "{lower} < {rank} < {upper}"
            );
        }
    }

    #[test]
    fn repeated_inserts_at_the_front_back_and_middle_stay_ordered_and_unique() {
        let mut ranks = vec![between_ok(None, None)];
        for step in 0..300 {
            let at = match step % 3 {
                0 => 0,
                1 => ranks.len(),
                _ => ranks.len() / 2,
            };
            let lower = at.checked_sub(1).map(|i| ranks[i].as_str());
            let upper = ranks.get(at).map(String::as_str);
            let rank = between_ok(lower, upper);
            ranks.insert(at, rank);
        }
        assert!(ranks.windows(2).all(|w| w[0] < w[1]), "{ranks:?}");
    }

    #[test]
    fn bounds_that_do_not_leave_room_are_rejected() {
        assert_eq!(between(Some("V"), Some("V")).unwrap_err().code(), "invalid");
        assert_eq!(between(Some("W"), Some("V")).unwrap_err().code(), "invalid");
        assert_eq!(between(Some("V0"), None).unwrap_err().code(), "internal");
        assert_eq!(between(Some("a b"), None).unwrap_err().code(), "internal");
    }
}
