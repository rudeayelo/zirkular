use std::process::Command;

// rust-embed refuses to compile when its folder is missing. A fresh clone has
// no `web/dist` yet, so create it empty: the server then serves a notice.
fn main() {
    let _ = std::fs::create_dir_all("web/dist");
    println!("cargo:rerun-if-changed=web/dist");
    println!("cargo:rerun-if-changed=src");
    println!("cargo:rerun-if-changed=.git/HEAD");
    println!("cargo:rerun-if-changed=.git/index");
    println!("cargo:rustc-env=ZIRKULAR_SHA={}", git_sha());
    println!("cargo:rustc-env=ZIRKULAR_BUILT_AT={}", build_time());
}

fn run(cmd: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(cmd).args(args).output().ok()?;
    out.status
        .success()
        .then(|| String::from_utf8_lossy(&out.stdout).trim().to_string())
}

/// Short SHA, plus `-dirty` when the tree has changes; `unknown` without git.
fn git_sha() -> String {
    let Some(sha) = run("git", &["rev-parse", "--short", "HEAD"]).filter(|s| !s.is_empty()) else {
        return "unknown".into();
    };
    let dirty = run("git", &["status", "--porcelain", "--untracked-files=no"])
        .is_some_and(|s| !s.is_empty());
    if dirty {
        format!("{sha}-dirty")
    } else {
        sha
    }
}

fn build_time() -> String {
    run("date", &["-u", "+%Y-%m-%dT%H:%M:%SZ"]).unwrap_or_else(|| "unknown".into())
}
