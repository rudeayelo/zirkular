//! The icon of the external app a request is about, fetched once per domain:
//! the home page's apple-touch-icon, then its manifest's icons, then its
//! other raster icons, then `/favicon.ico`. Each fetch is guarded like an
//! attachment's.

use reqwest::Url;

use crate::attachments;
use crate::fetch::{self, Policy};

/// A domain's icon as cached: `sha256` names its bytes in the files, or is
/// `None` when nothing usable came back.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppIcon {
    pub domain: String,
    pub sha256: Option<String>,
    pub media_type: Option<String>,
    pub fetched_at: i64,
}

/// How long a domain with no usable icon waits before it is tried again.
pub const RETRY_AFTER_MS: i64 = 24 * 60 * 60 * 1000;
/// The most of a home page or manifest read to find icons.
const MAX_PAGE_BYTES: usize = 512 * 1024;
const FAVICON: &str = "/favicon.ico";
const TOUCH_RELS: [&str; 2] = ["apple-touch-icon", "apple-touch-icon-precomposed"];
const ICON_RELS: [&str; 2] = ["icon", "shortcut icon"];
const MANIFEST_REL: &str = "manifest";
const SVG: &str = "svg";

/// One `<link>` tag's attributes that matter here.
#[derive(Debug, Default, PartialEq, Eq)]
struct Link {
    rel: String,
    href: String,
    kind: String,
}

/// Every `<link>` tag in the page, read loosely: attributes in any order,
/// quoted or not.
fn links(page: &str) -> Vec<Link> {
    let lower = page.to_ascii_lowercase();
    let mut out = Vec::new();
    let mut from = 0;
    while let Some(start) = lower[from..].find("<link").map(|i| i + from) {
        let end = lower[start..].find('>').map_or(lower.len(), |i| i + start);
        out.push(attributes(&page[start + "<link".len()..end]));
        from = end;
    }
    out
}

fn attributes(tag: &str) -> Link {
    let mut link = Link::default();
    let mut rest = tag;
    loop {
        rest = rest.trim_start_matches(|c: char| c.is_whitespace() || c == '/');
        let Some(eq) = rest.find('=') else {
            break;
        };
        let name = rest[..eq].trim().to_ascii_lowercase();
        let after = rest[eq + 1..].trim_start();
        let (value, next) = match after.chars().next() {
            Some(q @ ('"' | '\'')) => {
                let body = &after[1..];
                let close = body.find(q).unwrap_or(body.len());
                (&body[..close], body.get(close + 1..).unwrap_or(""))
            }
            _ => {
                let close = after.find(char::is_whitespace).unwrap_or(after.len());
                (&after[..close], &after[close..])
            }
        };
        let value = value.trim().to_string();
        match name.rsplit(char::is_whitespace).next().unwrap_or("") {
            "rel" => link.rel = value.to_ascii_lowercase(),
            "href" => link.href = value,
            "type" => link.kind = value.to_ascii_lowercase(),
            _ => {}
        }
        rest = next;
    }
    link
}

fn is_svg(href: &str, kind: &str) -> bool {
    kind.contains(SVG)
        || href
            .to_ascii_lowercase()
            .split('?')
            .next()
            .unwrap_or("")
            .ends_with(".svg")
}

/// What the home page offers: its touch icons, its other raster icons, and
/// its manifest.
struct Offered {
    touch: Vec<Url>,
    icons: Vec<Url>,
    manifest: Option<Url>,
}

fn offered(page: &str, base: &Url) -> Offered {
    let links = links(page);
    let join = |l: &Link| base.join(&l.href).ok();
    let touch = links
        .iter()
        .filter(|l| TOUCH_RELS.contains(&l.rel.as_str()) && !l.href.is_empty())
        .filter_map(join)
        .collect();
    let icons = links
        .iter()
        .filter(|l| ICON_RELS.contains(&l.rel.as_str()) && !l.href.is_empty())
        .filter(|l| !is_svg(&l.href, &l.kind))
        .filter_map(join)
        .collect();
    let manifest = links
        .iter()
        .find(|l| l.rel == MANIFEST_REL && !l.href.is_empty())
        .and_then(join);
    Offered {
        touch,
        icons,
        manifest,
    }
}

/// A manifest's non-SVG icons, largest first.
fn manifest_candidates(manifest: &[u8], base: &Url) -> Vec<Url> {
    let Ok(value) = serde_json::from_slice::<serde_json::Value>(manifest) else {
        return vec![];
    };
    let mut icons: Vec<(u32, Url)> = value["icons"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|icon| {
            let src = icon["src"].as_str()?;
            let kind = icon["type"].as_str().unwrap_or("");
            if is_svg(src, kind) {
                return None;
            }
            let size = icon["sizes"]
                .as_str()
                .and_then(|s| s.split(['x', 'X']).next())
                .and_then(|w| w.parse().ok())
                .unwrap_or(0);
            Some((size, base.join(src).ok()?))
        })
        .collect();
    icons.sort_by_key(|(size, _)| std::cmp::Reverse(*size));
    icons.into_iter().map(|(_, url)| url).collect()
}

/// The domain's icon bytes and type, or `None` when nothing usable answers.
pub async fn find(policy: &Policy, domain: &str) -> Option<(Vec<u8>, &'static str)> {
    let origin = policy
        .icon_origin
        .clone()
        .unwrap_or_else(|| format!("https://{domain}"));
    let home = Url::parse(&format!("{}/", origin.trim_end_matches('/'))).ok()?;
    let mut candidates = Vec::new();
    if let Ok(page) = fetch::get(policy, home.as_str(), MAX_PAGE_BYTES).await {
        let text = String::from_utf8_lossy(&page.bytes);
        let offered = offered(&text, &page.url);
        candidates.extend(offered.touch);
        if let Some(manifest) = offered.manifest {
            if let Ok(found) = fetch::get(policy, manifest.as_str(), MAX_PAGE_BYTES).await {
                candidates.extend(manifest_candidates(&found.bytes, &found.url));
            }
        }
        candidates.extend(offered.icons);
    }
    candidates.extend(home.join(FAVICON).ok());
    for url in candidates {
        if let Ok(found) = fetch::get(policy, url.as_str(), attachments::MAX_BYTES).await {
            if let Some(kind) = attachments::icon_type(&found.bytes) {
                return Some((found.bytes, kind));
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_page_offers_its_touch_icons_its_raster_icons_and_its_manifest() {
        let base = Url::parse("https://mail.example.com/inbox/").unwrap();
        let page = r#"<HTML><head>
            <link rel="icon" type="image/svg+xml" href="/logo.svg">
            <link href=/favicon-32.png rel=icon sizes=32x32>
            <link rel='manifest' href='app.webmanifest'>
            <link rel="apple-touch-icon" href="https://cdn.example.com/touch.png" />
        </head></HTML>"#;
        let found = offered(page, &base);
        let strings = |urls: &[Url]| urls.iter().map(Url::to_string).collect::<Vec<_>>();
        assert_eq!(strings(&found.touch), ["https://cdn.example.com/touch.png"]);
        assert_eq!(
            strings(&found.icons),
            ["https://mail.example.com/favicon-32.png"]
        );
        assert_eq!(
            found.manifest.unwrap().as_str(),
            "https://mail.example.com/inbox/app.webmanifest"
        );
    }

    #[test]
    fn a_manifest_offers_its_largest_raster_icon_first() {
        let base = Url::parse("https://app.example.com/m.json").unwrap();
        let manifest = br#"{"icons": [
            {"src": "i48.png", "sizes": "48x48"},
            {"src": "any.svg", "sizes": "any", "type": "image/svg+xml"},
            {"src": "/i512.png", "sizes": "512x512", "type": "image/png"}
        ]}"#;
        let urls: Vec<String> = manifest_candidates(manifest, &base)
            .iter()
            .map(Url::to_string)
            .collect();
        assert_eq!(
            urls,
            [
                "https://app.example.com/i512.png",
                "https://app.example.com/i48.png"
            ]
        );
        assert!(manifest_candidates(b"not json", &base).is_empty());
    }
}
