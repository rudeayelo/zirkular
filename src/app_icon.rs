//! The icon of the external app a request is about, fetched once per domain.

/// A domain's icon as cached: `sha256` names its bytes in the files, or is
/// `None` when nothing usable came back.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppIcon {
    pub domain: String,
    pub sha256: Option<String>,
    pub media_type: Option<String>,
    pub fetched_at: i64,
}
