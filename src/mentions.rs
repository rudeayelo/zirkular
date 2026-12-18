//! Issue keys named in a text: `ZIR-12` in a description or a comment.

/// Longest project key, as `project_key` allows it.
const MAX_PROJECT_KEY_CHARS: usize = 8;
const KEY_SEPARATOR: char = '-';

/// The distinct issue keys in `text`, in order of first appearance.
///
/// A key is a project key, a dash and a number that stands alone: `XZIR-1` or
/// `ZIR-1-2` name nothing, and neither does a key glued to other letters.
pub fn issue_keys(text: &str) -> Vec<String> {
    let chars: Vec<char> = text.chars().collect();
    let mut keys: Vec<String> = Vec::new();
    let mut at = 0;
    while at < chars.len() {
        if !chars[at].is_ascii_uppercase() || (at > 0 && is_glue(chars[at - 1])) {
            at += 1;
            continue;
        }
        let mut end = at;
        while end < chars.len() && (chars[end].is_ascii_uppercase() || chars[end].is_ascii_digit())
        {
            end += 1;
        }
        let prefix_len = end - at;
        let digits_from = end + 1;
        let mut digits_to = digits_from;
        while digits_to < chars.len() && chars[digits_to].is_ascii_digit() {
            digits_to += 1;
        }
        let well_formed = (2..=MAX_PROJECT_KEY_CHARS).contains(&prefix_len)
            && chars.get(end) == Some(&KEY_SEPARATOR)
            && digits_to > digits_from
            && !chars.get(digits_to).is_some_and(|c| is_glue(*c));
        if well_formed {
            let key: String = chars[at..digits_to].iter().collect();
            if !keys.contains(&key) {
                keys.push(key);
            }
        }
        at = end.max(at + 1);
    }
    keys
}

fn is_glue(c: char) -> bool {
    c.is_alphanumeric() || c == '_' || c == KEY_SEPARATOR
}

#[cfg(test)]
mod tests {
    use super::issue_keys;

    #[test]
    fn finds_each_key_once_in_order() {
        let text = "See ZIR-12, then (ABC-3) and ZIR-12 again.";
        assert_eq!(issue_keys(text), ["ZIR-12", "ABC-3"]);
    }

    #[test]
    fn a_key_glued_to_other_text_names_nothing() {
        for text in [
            "XZIR-1x", "zir-1", "ZIR-", "ZIR-1-2", "a_ZIR-1", "ZIR-1a", "Z-1", "-ZIR-1",
        ] {
            assert!(issue_keys(text).is_empty(), "{text}");
        }
    }

    #[test]
    fn punctuation_and_line_ends_around_a_key_are_fine() {
        assert_eq!(issue_keys("ZIR-1\nZIR-2."), ["ZIR-1", "ZIR-2"]);
        assert_eq!(issue_keys("[ZIR-7](/x) `ZIR-8`"), ["ZIR-7", "ZIR-8"]);
    }
}
