//! Files that requests show: pictures and HTML demos. Each upload gets its own
//! id, which requests name; the bytes are stored once per content, by SHA-256,
//! under `ZIRKULAR_HOME`. Whoever can see an issue can see the attachments its
//! requests show (law 18).

use std::collections::HashMap;
use std::io::Write;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use serde::Serialize;
use sha2::{Digest, Sha256};

use crate::decision::Use;
use crate::error::{Error, Result};
use crate::model::MemberId;

/// The most bytes one attachment may have.
pub const MAX_BYTES: usize = 5 * 1024 * 1024;
pub const ID_PREFIX: &str = "att_";
const ID_RANDOM_BYTES: usize = 8;

pub const PNG: &str = "image/png";
pub const JPEG: &str = "image/jpeg";
pub const WEBP: &str = "image/webp";
pub const GIF: &str = "image/gif";
pub const ICO: &str = "image/x-icon";
pub const HTML: &str = "text/html";
const HTML_EXTENSIONS: [&str; 2] = [".html", ".htm"];
const HTML_STARTS: [&str; 2] = ["<!doctype html", "<html"];
const UTF8_BOM: &str = "\u{feff}";

const PNG_MAGIC: [u8; 8] = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
const JPEG_MAGIC: [u8; 3] = [0xFF, 0xD8, 0xFF];
const GIF_MAGICS: [&[u8]; 2] = [b"GIF87a", b"GIF89a"];
const ICO_MAGIC: [u8; 4] = [0, 0, 1, 0];

/// An attachment as stored: its bytes are under `sha256` in [`Files`].
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Attachment {
    pub id: String,
    #[serde(skip)]
    pub sha256: String,
    pub media_type: String,
    pub size: i64,
    pub name: Option<String>,
    /// Set when Zirkular fetched it from a URL.
    pub source_url: Option<String>,
    pub created_by: MemberId,
    pub created_at: i64,
}

pub fn new_id() -> String {
    format!("{ID_PREFIX}{}", crate::auth::random_hex(ID_RANDOM_BYTES))
}

fn is_webp(bytes: &[u8]) -> bool {
    bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP"
}

/// The image type the bytes start like, if any.
pub fn image_type(bytes: &[u8]) -> Option<&'static str> {
    if bytes.starts_with(&PNG_MAGIC) {
        Some(PNG)
    } else if bytes.starts_with(&JPEG_MAGIC) {
        Some(JPEG)
    } else if is_webp(bytes) {
        Some(WEBP)
    } else if GIF_MAGICS.iter().any(|m| bytes.starts_with(m)) {
        Some(GIF)
    } else {
        None
    }
}

/// An icon type: the images above, or an `.ico`.
pub fn icon_type(bytes: &[u8]) -> Option<&'static str> {
    image_type(bytes).or_else(|| bytes.starts_with(&ICO_MAGIC).then_some(ICO))
}

fn looks_like_html(declared: Option<&str>, name: Option<&str>, text: &str) -> bool {
    let declared = declared
        .and_then(|d| d.split(';').next())
        .is_some_and(|d| d.trim().eq_ignore_ascii_case(HTML));
    let named = name.is_some_and(|n| {
        let n = n.to_ascii_lowercase();
        HTML_EXTENSIONS.iter().any(|e| n.ends_with(e))
    });
    let head: String = text
        .trim_start_matches(UTF8_BOM)
        .trim_start()
        .chars()
        .take(20)
        .collect::<String>()
        .to_ascii_lowercase();
    declared || named || HTML_STARTS.iter().any(|s| head.starts_with(s))
}

/// What the bytes are, or why they cannot be an attachment. Images go by
/// their bytes; HTML by its declared type, its name or its first tag, and it
/// must be UTF-8. SVG is refused: it can carry script.
pub fn sniff(bytes: &[u8], declared: Option<&str>, name: Option<&str>) -> Result<&'static str> {
    if bytes.is_empty() {
        return Err(Error::Invalid("the attachment is empty".into()));
    }
    if bytes.len() > MAX_BYTES {
        return Err(too_large(bytes.len()));
    }
    if let Some(found) = image_type(bytes) {
        return Ok(found);
    }
    match std::str::from_utf8(bytes) {
        Ok(text) if looks_like_html(declared, name, text) => Ok(HTML),
        _ => Err(Error::Unprocessable(
            "an attachment must be a png, jpeg, webp or gif image, or a UTF-8 HTML file \
             (send it as text/html or name it .html); SVG is not accepted because it can carry script"
                .into(),
        )),
    }
}

pub fn too_large(size: usize) -> Error {
    Error::Unprocessable(format!(
        "the attachment is too large: {size} bytes, at most {} MB",
        MAX_BYTES / (1024 * 1024)
    ))
}

/// Whether an attachment of this type can be shown as `used`.
pub fn fits(used: Use, media_type: &str) -> bool {
    match used {
        Use::Image => [PNG, JPEG, WEBP, GIF].contains(&media_type),
        Use::Demo => media_type == HTML,
    }
}

pub fn sha256_hex(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn is_sha(sha: &str) -> bool {
    sha.len() == 64 && sha.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Bytes by their SHA-256: in memory for tests, or in a folder.
pub enum Files {
    Memory(Mutex<HashMap<String, Arc<Vec<u8>>>>),
    Disk(PathBuf),
}

impl Files {
    pub fn memory() -> Files {
        Files::Memory(Mutex::new(HashMap::new()))
    }

    pub fn disk(root: PathBuf) -> Files {
        Files::Disk(root)
    }

    fn path(root: &std::path::Path, sha: &str) -> PathBuf {
        root.join(&sha[..2]).join(sha)
    }

    /// Stores the bytes once and returns their SHA-256.
    pub fn put(&self, bytes: &[u8]) -> Result<String> {
        let sha = sha256_hex(bytes);
        match self {
            Files::Memory(map) => {
                map.lock()
                    .map_err(|_| Error::Internal("files lock poisoned".into()))?
                    .entry(sha.clone())
                    .or_insert_with(|| Arc::new(bytes.to_vec()));
            }
            Files::Disk(root) => {
                let path = Files::path(root, &sha);
                if !path.exists() {
                    let dir = path.parent().unwrap_or(root);
                    std::fs::create_dir_all(dir).map_err(io)?;
                    // Written whole to a temporary name, then renamed: a reader
                    // never sees half a file.
                    let tmp = dir.join(format!(".{sha}.{}", crate::auth::random_hex(4)));
                    let mut file = std::fs::File::create(&tmp).map_err(io)?;
                    file.write_all(bytes).map_err(io)?;
                    file.sync_all().map_err(io)?;
                    std::fs::rename(&tmp, &path).map_err(io)?;
                }
            }
        }
        Ok(sha)
    }

    pub fn get(&self, sha: &str) -> Result<Option<Vec<u8>>> {
        if !is_sha(sha) {
            return Ok(None);
        }
        match self {
            Files::Memory(map) => Ok(map
                .lock()
                .map_err(|_| Error::Internal("files lock poisoned".into()))?
                .get(sha)
                .map(|b| b.to_vec())),
            Files::Disk(root) => match std::fs::read(Files::path(root, sha)) {
                Ok(bytes) => Ok(Some(bytes)),
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
                Err(e) => Err(io(e)),
            },
        }
    }
}

fn io(e: std::io::Error) -> Error {
    Error::Internal(format!("attachment storage: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const PNG_BYTES: &[u8] = &[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0];

    #[test]
    fn images_go_by_their_bytes_whatever_they_claim() {
        assert_eq!(sniff(PNG_BYTES, Some("text/html"), Some("x.html")), Ok(PNG));
        assert_eq!(sniff(b"GIF89a....", None, None), Ok(GIF));
        assert_eq!(sniff(b"RIFF\0\0\0\0WEBPVP8 ", None, None), Ok(WEBP));
    }

    #[test]
    fn html_is_known_by_its_type_its_name_or_its_first_tag() {
        let page = b"<div>hi</div>";
        assert_eq!(
            sniff(page, Some("text/html; charset=utf-8"), None),
            Ok(HTML)
        );
        assert_eq!(sniff(page, None, Some("Demo.HTML")), Ok(HTML));
        assert_eq!(
            sniff(b"\xef\xbb\xbf  <!DOCTYPE html><p>", None, None),
            Ok(HTML)
        );
        assert!(matches!(
            sniff(page, None, None),
            Err(Error::Unprocessable(_))
        ));
    }

    #[test]
    fn svg_and_binary_and_oversized_files_are_refused() {
        let svg = br#"<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script></svg>"#;
        assert!(
            matches!(sniff(svg, Some("image/svg+xml"), Some("a.svg")), Err(Error::Unprocessable(m)) if m.contains("SVG"))
        );
        assert!(sniff(&[0xff, 0xfe, 0x00], Some("text/html"), None).is_err());
        let big = vec![b'a'; MAX_BYTES + 1];
        assert!(
            matches!(sniff(&big, Some("text/html"), None), Err(Error::Unprocessable(m)) if m.contains("too large"))
        );
    }

    #[test]
    fn pictures_show_as_images_and_html_only_as_demos() {
        assert!(fits(Use::Image, PNG));
        assert!(!fits(Use::Image, HTML));
        assert!(fits(Use::Demo, HTML));
        assert!(!fits(Use::Demo, GIF));
    }

    #[test]
    fn files_keep_one_copy_per_content() {
        let dir = tempfile::tempdir().unwrap();
        for files in [Files::memory(), Files::disk(dir.path().to_path_buf())] {
            let a = files.put(b"same").unwrap();
            let b = files.put(b"same").unwrap();
            assert_eq!(a, b);
            assert_eq!(files.get(&a).unwrap().as_deref(), Some(&b"same"[..]));
            assert_eq!(files.get(&"0".repeat(64)).unwrap(), None);
            assert_eq!(files.get("../etc/passwd").unwrap(), None);
        }
        let stored: Vec<_> = walk(dir.path());
        assert_eq!(stored.len(), 1);
    }

    fn walk(dir: &std::path::Path) -> Vec<PathBuf> {
        std::fs::read_dir(dir)
            .unwrap()
            .flatten()
            .flat_map(|e| {
                if e.path().is_dir() {
                    walk(&e.path())
                } else {
                    vec![e.path()]
                }
            })
            .collect()
    }
}
