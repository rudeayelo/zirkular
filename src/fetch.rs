//! Fetching a URL once on someone's behalf: an attachment, or an app's icon.
//! The fetch carries no credentials, follows few redirects, stops at a size
//! and a time, and never reaches this machine or link-local addresses (cloud
//! metadata lives there). Private and tailnet addresses are reachable on
//! purpose: agents show pages served on the owner's network.

use std::net::{IpAddr, SocketAddr};
use std::sync::Once;
use std::time::Duration;

use reqwest::header::{CONTENT_TYPE, LOCATION};
use reqwest::Url;

use crate::error::{Error, Result};

pub const MAX_REDIRECTS: usize = 3;
pub const TIMEOUT: Duration = Duration::from_secs(10);
const USER_AGENT: &str = concat!("Zirkular/", env!("CARGO_PKG_VERSION"));
const SCHEMES: [&str; 2] = ["http", "https"];

/// What fetches may reach. The default is what the server runs with.
#[derive(Debug, Clone, Default)]
pub struct Policy {
    /// Lets fetches reach this machine. Only tests set it.
    pub allow_loopback: bool,
    /// Where app icons are looked for instead of `https://<domain>`. Only
    /// tests set it.
    pub icon_origin: Option<String>,
}

pub struct Fetched {
    pub bytes: Vec<u8>,
    pub content_type: Option<String>,
    /// Where the bytes came from, after redirects.
    pub url: Url,
}

fn refused(message: impl Into<String>) -> Error {
    Error::Unprocessable(message.into())
}

/// A URL a fetch may start from: http or https, with a host and no
/// credentials in it.
pub fn parse(url: &str) -> Result<Url> {
    let parsed = Url::parse(url.trim()).map_err(|e| refused(format!("bad URL {url:?}: {e}")))?;
    if !SCHEMES.contains(&parsed.scheme()) {
        return Err(refused(format!(
            "only http and https URLs can be fetched, not {}:",
            parsed.scheme()
        )));
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err(refused(
            "a URL to fetch must not carry credentials: the fetch sends none",
        ));
    }
    if parsed.host().is_none() {
        return Err(refused(format!("the URL {url:?} has no host")));
    }
    Ok(parsed)
}

/// Whether a fetch may connect to this address.
pub fn reachable(ip: IpAddr, policy: &Policy) -> bool {
    let ip = match ip {
        IpAddr::V6(v6) => v6.to_ipv4_mapped().map_or(ip, IpAddr::V4),
        v4 => v4,
    };
    if ip.is_loopback() {
        return policy.allow_loopback;
    }
    match ip {
        IpAddr::V4(v4) => {
            let this_network = v4.octets()[0] == 0;
            !(v4.is_unspecified()
                || this_network
                || v4.is_link_local()
                || v4.is_multicast()
                || v4.is_broadcast())
        }
        IpAddr::V6(v6) => {
            let link_local = (v6.segments()[0] & 0xffc0) == 0xfe80;
            !(v6.is_unspecified() || link_local || v6.is_multicast())
        }
    }
}

async fn addresses(url: &Url, policy: &Policy) -> Result<Vec<SocketAddr>> {
    let host = url.host_str().unwrap_or_default();
    let port = url.port_or_known_default().unwrap_or(80);
    let bare = host.trim_start_matches('[').trim_end_matches(']');
    let found: Vec<SocketAddr> = match bare.parse::<IpAddr>() {
        Ok(ip) => vec![SocketAddr::new(ip, port)],
        Err(_) => tokio::net::lookup_host((bare, port))
            .await
            .map_err(|e| refused(format!("could not resolve {host}: {e}")))?
            .collect(),
    };
    if found.is_empty() {
        return Err(refused(format!("could not resolve {host}")));
    }
    // Every address must be fine: a name that also points here is refused.
    if let Some(bad) = found.iter().find(|a| !reachable(a.ip(), policy)) {
        return Err(refused(format!(
            "{host} resolves to {}, which fetches may not reach (this machine, link-local or multicast)",
            bad.ip()
        )));
    }
    Ok(found)
}

/// ring, not aws-lc: it builds without a C toolchain. Its missing
/// post-quantum key exchange does not matter for fetching a public picture.
#[allow(deprecated)]
fn install_crypto() {
    static ONCE: Once = Once::new();
    ONCE.call_once(|| {
        // Fails only when a provider is already installed, which is fine.
        let _ = rustls::crypto::ring::default_provider().install_default();
    });
}

/// A client that connects only to the addresses already checked, so the name
/// cannot resolve elsewhere between the check and the connection.
fn client(url: &Url, addrs: &[SocketAddr]) -> Result<reqwest::Client> {
    install_crypto();
    let mut builder = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .no_proxy()
        .user_agent(USER_AGENT)
        .timeout(TIMEOUT);
    if let Some(host) = url.host_str() {
        builder = builder.resolve_to_addrs(host, addrs);
    }
    builder
        .build()
        .map_err(|e| Error::Internal(format!("fetch client: {e}")))
}

/// Gets the URL, following at most [`MAX_REDIRECTS`] redirects, each checked
/// like the first, and reads at most `max_bytes`.
pub async fn get(policy: &Policy, url: &str, max_bytes: usize) -> Result<Fetched> {
    let start = parse(url)?;
    match tokio::time::timeout(TIMEOUT, follow(policy, start, max_bytes)).await {
        Ok(result) => result,
        Err(_) => Err(refused(format!(
            "fetching {url} took longer than {} s",
            TIMEOUT.as_secs()
        ))),
    }
}

async fn follow(policy: &Policy, mut url: Url, max_bytes: usize) -> Result<Fetched> {
    for _ in 0..=MAX_REDIRECTS {
        let addrs = addresses(&url, policy).await?;
        let response = client(&url, &addrs)?
            .get(url.clone())
            .send()
            .await
            .map_err(|e| refused(format!("fetching {url} failed: {e}")))?;
        let status = response.status();
        if status.is_redirection() {
            let location = response
                .headers()
                .get(LOCATION)
                .and_then(|v| v.to_str().ok())
                .ok_or_else(|| refused(format!("{url} redirected without a Location")))?;
            let next = url
                .join(location)
                .map_err(|e| refused(format!("{url} redirected to a bad URL: {e}")))?;
            url = parse(next.as_str())?;
            continue;
        }
        if !status.is_success() {
            return Err(refused(format!("{url} answered {status}")));
        }
        let content_type = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .map(str::to_string);
        let bytes = read_capped(response, max_bytes).await?;
        return Ok(Fetched {
            bytes,
            content_type,
            url,
        });
    }
    Err(refused(format!(
        "too many redirects: a fetch follows at most {MAX_REDIRECTS}"
    )))
}

async fn read_capped(mut response: reqwest::Response, max_bytes: usize) -> Result<Vec<u8>> {
    let too_large = || {
        refused(format!(
            "the file is too large: more than {max_bytes} bytes"
        ))
    };
    if response
        .content_length()
        .is_some_and(|n| n > max_bytes as u64)
    {
        return Err(too_large());
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| refused(format!("reading the response failed: {e}")))?
    {
        if bytes.len() + chunk.len() > max_bytes {
            return Err(too_large());
        }
        bytes.extend_from_slice(&chunk);
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fetches_reach_private_and_tailnet_hosts_but_not_this_machine_or_link_local() {
        let strict = Policy::default();
        for open in [
            "10.0.0.5",
            "192.168.1.2",
            "100.101.102.103",
            "93.184.216.34",
            "fd7a:115c:a1e0::1",
        ] {
            assert!(reachable(open.parse().unwrap(), &strict), "{open}");
        }
        for closed in [
            "127.0.0.1",
            "0.0.0.0",
            "0.1.2.3",
            "169.254.169.254",
            "224.0.0.1",
            "255.255.255.255",
            "::1",
            "::",
            "fe80::1",
            "::ffff:127.0.0.1",
            "::ffff:169.254.169.254",
        ] {
            assert!(!reachable(closed.parse().unwrap(), &strict), "{closed}");
        }
        let local = Policy {
            allow_loopback: true,
            ..Policy::default()
        };
        assert!(reachable("127.0.0.1".parse().unwrap(), &local));
        assert!(!reachable("169.254.169.254".parse().unwrap(), &local));
    }

    #[test]
    fn only_plain_http_and_https_urls_start_a_fetch() {
        assert!(parse("https://example.com/a.png").is_ok());
        for bad in [
            "file:///etc/passwd",
            "ftp://example.com/a",
            "https://u:p@example.com/",
            "nonsense",
        ] {
            assert!(parse(bad).is_err(), "{bad}");
        }
    }
}
