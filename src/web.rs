//! The embedded web app, with SPA fallback to `index.html`.

use axum::http::{header, StatusCode, Uri};
use axum::response::{Html, IntoResponse, Response};
use rust_embed::RustEmbed;

#[derive(RustEmbed)]
#[folder = "web/dist/"]
struct Assets;

const INDEX: &str = "index.html";
const HASHED_ASSET_DIR: &str = "assets/";
const NOTICE: &str = "<!doctype html><meta charset=utf-8><title>Zirkular</title>\
<body style=\"font:14px system-ui;margin:3rem\"><h1>Zirkular</h1>\
<p>The web app is not built into this binary. Run <code>just build</code>, \
or use <code>just dev</code> while developing.</p>";

/// True when the binary carries a web build.
pub fn is_embedded() -> bool {
    Assets::get(INDEX).is_some()
}

pub async fn serve_asset(uri: Uri) -> Response {
    let path = uri.path().trim_start_matches('/');
    if let Some(file) = Assets::get(path) {
        return file_response(path, file);
    }
    // A missing file with an extension is a real 404; anything else is an app route.
    let is_file_path = path
        .rsplit('/')
        .next()
        .is_some_and(|name| name.contains('.'));
    match Assets::get(INDEX) {
        Some(_) if is_file_path => StatusCode::NOT_FOUND.into_response(),
        Some(index) => file_response(INDEX, index),
        None => Html(NOTICE).into_response(),
    }
}

fn file_response(path: &str, file: rust_embed::EmbeddedFile) -> Response {
    let cache = if path.starts_with(HASHED_ASSET_DIR) {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };
    (
        [
            (header::CONTENT_TYPE, file.metadata.mimetype().to_string()),
            (header::CACHE_CONTROL, cache.to_string()),
        ],
        file.data.into_owned(),
    )
        .into_response()
}
