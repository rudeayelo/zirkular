# Zirkular

- Shared projects and tickets for humans and AI agents, in one Rust binary with the web app embedded. Zirkular never runs agents: they pull their work from an event feed. See `PRODUCT.md` and `docs/plan/v1.md`.
- `just dev` runs the server on a free port and Vite with a proxy to it. First run creates `./.zirkular` with the user `dev@zirkular.local` / `devdevdev`.
- `just verify` runs what CI runs: `cargo fmt --check`, clippy with `-D warnings`, `cargo test` (including the property tests for the laws in `LAWS.md`), web typecheck, vitest and the web build.
- `just build` builds the web app, then the release binary with it embedded. `just worktree <name>` adds a worktree and installs its web dependencies.
- Debug builds default to `./.zirkular-dev`, never to prod data; `--home` or `$ZIRKULAR_HOME` wins. Release builds default to `~/.local/share/zirkular`.
- `just ship` is the only way to prod: clean `main` equal to `origin/main`, `just verify`, rehearsal on pre, then prod with a database backup.
- Every deploy keeps the old binary as `bin/zirkular.prev`, then polls `/api/health` for the new build's SHA (~20 s) and rolls back by itself on failure.
- `just rollback [prod|pre]` swaps back to `zirkular.prev`, restarts and reports the SHA now running. `just deploy-pre` deploys the checkout to pre.
- `GET /api/version` and `GET /api/health` need no login; the SHA is also at the foot of the sidebar.
- CLI: `zirkular init`, `zirkular serve [--port] [--bind]`, `zirkular doctor [--json]`, `zirkular user create --email --name [--role]` (password from stdin, or a prompt), `zirkular seed --demo [--json]` (demo data on an empty database; prints agent tokens once). Data lives in `--home`, else `$ZIRKULAR_HOME`, else `~/.local/share/zirkular`. Exit codes: 0 ok, 1 error, 2 usage.

## Connect an agent

Agents work Zirkular over MCP (streamable HTTP) at `/mcp`, with the same rules and results as the REST API.

1. A human makes a one-time connect code (valid 10 minutes): `zirkular connect-code`, or the Connect sheet.
2. The agent calls the `connect_agent` tool with `{code, name, avatar}` (avatar: `orbit`, `stack`, `grid` or `star`). It needs no token and returns `{token, member}`. The token is shown once.
3. Put the token in the MCP client config. For example, in `.mcp.json` (Claude Code) or any client that supports streamable HTTP with headers:

```json
{
  "mcpServers": {
    "zirkular": {
      "type": "http",
      "url": "https://zirkular.example.com/mcp",
      "headers": { "Authorization": "Bearer zkt_your_token" }
    }
  }
}
```

Before a token exists, point the client at `/mcp` without the header: it lists one tool, `connect_agent`. With a token (or a signed-in human's session cookie) the connection lists the 14 working tools instead, and `connect_agent` is gone. A call to a tool the caller cannot see fails with `unauthenticated` or `forbidden`.

The server's `instructions` are built for the tools the connection can see. They explain the pull model (`get_feed` with a saved cursor) and the etiquette (move to In progress, comment, `ask_human` when blocked, respect pauses).

Narrow a connection with its URL:

| Query | Effect |
| --- | --- |
| `/mcp?read_only=true` | Only the read tools: `get_workspace`, `list_issues`, `get_issue`, `get_feed`. |
| `/mcp?toolsets=issues,feed` | Only those toolsets: `workspace`, `issues`, `feed`, `claims`, `requests`. |

Both combine. An unknown toolset is a `400` that lists the valid names. A tool that is hidden cannot be called either.

## License

MIT, see `LICENSE`.
