//! Pull request links. A link is kept as text: nothing is fetched, nothing
//! is checked against the host. Two spellings of one pull request become one
//! string, so an issue never lists a pull request twice.

use crate::error::{Error, Result};

/// An issue links at most this many pull requests.
pub const MAX_PULL_REQUESTS: usize = 10;
const MAX_URL_CHARS: usize = 500;
const GITHUB_HOST: &str = "github.com";

/// The canonical spelling of a pull request link.
///
/// GitHub links become `https://github.com/owner/repo/pull/N` (tab suffixes
/// such as `/files`, queries and fragments are dropped). Any other http(s)
/// link keeps its host and path, without fragment and trailing slash.
pub fn normalize(input: &str) -> Result<String> {
    let invalid = |why: &str| Error::Invalid(format!("not a pull request link ({why}): {input}"));
    let input = input.trim();
    if input.is_empty() || input.chars().count() > MAX_URL_CHARS {
        return Err(invalid("empty or longer than 500 characters"));
    }
    if input.chars().any(char::is_whitespace) {
        return Err(invalid("it has spaces"));
    }
    let (https, rest) =
        split_scheme(input).ok_or_else(|| invalid("it must start with http:// or https://"))?;
    let rest = rest.split('#').next().unwrap_or_default();
    let (before_query, query) = match rest.split_once('?') {
        Some((before, query)) => (before, Some(query)),
        None => (rest, None),
    };
    let (authority, path) = match before_query.find('/') {
        Some(at) => before_query.split_at(at),
        None => (before_query, ""),
    };
    if authority.is_empty() || authority.contains('@') {
        return Err(invalid("the host is missing, or the link carries a login"));
    }
    let host = authority.to_ascii_lowercase();
    let host_name = host.split(':').next().unwrap_or_default();
    if host_name.is_empty()
        || !host_name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-')
    {
        return Err(invalid("the host is not valid"));
    }
    let path = path.trim_end_matches('/');
    if path.is_empty() {
        return Err(invalid("it has no path"));
    }
    if matches!(host.as_str(), GITHUB_HOST | "www.github.com") {
        let parts: Vec<&str> = path.split('/').skip(1).collect();
        return match parts.as_slice() {
            [owner, repo, "pull", number, ..]
                if !owner.is_empty() && !repo.is_empty() && is_number(number) =>
            {
                Ok(format!(
                    "https://{GITHUB_HOST}/{owner}/{repo}/pull/{number}"
                ))
            }
            _ => Err(invalid(
                "GitHub links look like https://github.com/owner/repo/pull/12",
            )),
        };
    }
    let scheme = if https { "https" } else { "http" };
    let query = query
        .filter(|q| !q.is_empty())
        .map_or(String::new(), |q| format!("?{q}"));
    Ok(format!("{scheme}://{host}{path}{query}"))
}

fn split_scheme(input: &str) -> Option<(bool, &str)> {
    let lower = input.get(..8).map(str::to_ascii_lowercase);
    if lower.as_deref() == Some("https://") {
        return Some((true, &input[8..]));
    }
    let lower = input.get(..7).map(str::to_ascii_lowercase);
    (lower.as_deref() == Some("http://")).then(|| (false, &input[7..]))
}

fn is_number(s: &str) -> bool {
    !s.is_empty() && s.chars().all(|c| c.is_ascii_digit())
}

/// The list after `add` and `remove`, in the order links were added: removals
/// first, then new links at the end. Links already there stay where they are.
pub fn apply_changes(current: &[String], add: &[String], remove: &[String]) -> Result<Vec<String>> {
    let remove = remove
        .iter()
        .map(|u| normalize(u))
        .collect::<Result<Vec<_>>>()?;
    let mut list: Vec<String> = current
        .iter()
        .filter(|u| !remove.contains(u))
        .cloned()
        .collect();
    for url in add {
        let url = normalize(url)?;
        if !list.contains(&url) {
            list.push(url);
        }
    }
    if list.len() > MAX_PULL_REQUESTS {
        return Err(Error::Unprocessable(format!(
            "an issue links at most {MAX_PULL_REQUESTS} pull requests"
        )));
    }
    Ok(list)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(input: &str) -> String {
        normalize(input).unwrap()
    }

    #[test]
    fn github_spellings_of_one_pull_request_are_one_link() {
        let canonical = "https://github.com/uesteibar/zirkular/pull/12";
        for input in [
            "https://github.com/uesteibar/zirkular/pull/12",
            "  http://www.GitHub.com/uesteibar/zirkular/pull/12/files?diff=split#top ",
            "https://github.com/uesteibar/zirkular/pull/12/",
        ] {
            assert_eq!(ok(input), canonical, "{input}");
        }
    }

    #[test]
    fn other_hosts_keep_their_path_and_lose_the_fragment() {
        assert_eq!(
            ok("HTTPS://GitLab.com/group/sub/proj/-/merge_requests/7/#note_1"),
            "https://gitlab.com/group/sub/proj/-/merge_requests/7"
        );
        assert_eq!(
            ok("http://git.example.org:3000/o/r/pulls/3"),
            "http://git.example.org:3000/o/r/pulls/3"
        );
        assert_eq!(
            ok("https://gerrit.example.org/c/x/+/9?tab=1"),
            "https://gerrit.example.org/c/x/+/9?tab=1"
        );
    }

    #[test]
    fn links_that_are_not_pull_requests_are_rejected_with_a_reason() {
        for input in [
            "",
            "   ",
            "uesteibar/zirkular#12",
            "ftp://github.com/o/r/pull/1",
            "javascript:alert(1)",
            "https://",
            "https://example.com",
            "https://user:pw@example.com/o/r/pull/1",
            "https://exa mple.com/o/r/pull/1",
            "https://github.com/uesteibar/zirkular/issues/12",
            "https://github.com/uesteibar/zirkular/pull/abc",
            "https://github.com/uesteibar",
        ] {
            let err = normalize(input).unwrap_err();
            assert!(
                matches!(err, Error::Invalid(m) if m.contains("not a pull request link")),
                "{input}"
            );
        }
        assert!(normalize(&format!("https://example.com/{}", "a".repeat(500))).is_err());
    }

    #[test]
    fn changes_remove_first_then_append_without_duplicates() {
        let a = "https://github.com/o/r/pull/1".to_string();
        let b = "https://github.com/o/r/pull/2".to_string();
        let list = apply_changes(
            std::slice::from_ref(&a),
            &[b.clone(), "https://www.github.com/o/r/pull/2/files".into()],
            &[],
        )
        .unwrap();
        assert_eq!(list, [a.clone(), b.clone()]);
        let list = apply_changes(&list, &[], &["http://github.com/o/r/pull/1".into()]).unwrap();
        assert_eq!(list, std::slice::from_ref(&b));
        // Removing what is not there changes nothing.
        assert_eq!(
            apply_changes(&list, &[], &["https://github.com/o/r/pull/9".into()]).unwrap(),
            list
        );
        // Removing and adding one link in one call keeps it.
        assert_eq!(
            apply_changes(&list, std::slice::from_ref(&b), std::slice::from_ref(&b)).unwrap(),
            [b]
        );
    }

    #[test]
    fn there_is_a_ceiling() {
        let many: Vec<String> = (1..=MAX_PULL_REQUESTS + 1)
            .map(|n| format!("https://github.com/o/r/pull/{n}"))
            .collect();
        assert!(matches!(
            apply_changes(&[], &many, &[]),
            Err(Error::Unprocessable(_))
        ));
        assert_eq!(
            apply_changes(&[], &many[..MAX_PULL_REQUESTS], &[])
                .unwrap()
                .len(),
            MAX_PULL_REQUESTS
        );
    }
}
