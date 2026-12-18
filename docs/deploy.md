# Deploy

The scripts in `deploy/` run Zirkular as systemd user units on one host, with two environments: `prod` (port 7790) and `pre` (port 7791, volatile data). They listen on `127.0.0.1`; put your own HTTPS route in front.

## Commands

- `just ship` is the only way to prod: a clean `main` equal to `origin/main`, `just verify`, a rehearsal on pre, then prod with a database backup.
- `just deploy-pre` deploys the current checkout to pre.
- `just rollback [prod|pre]` swaps back to the previous binary, restarts and reports the SHA now running.
- `just pre-reset` replaces the pre database with a copy of prod. It drops sessions and pre data, and keeps pre-only members and agent tokens. Every `just ship` runs it.

Every deploy keeps the old binary as `bin/zirkular.prev`, polls `/api/health` for the new build's SHA (about 20 s) and rolls back by itself on failure. `GET /api/version` and `GET /api/health` need no login; the SHA is also at the foot of the sidebar.

## Local settings

Settings for your host stay outside the repo:

- `~/.config/zirkular/deploy.env`: `ZK_ROUTE_CMD`, an optional command that runs after a prod or pre deploy to publish the port (a reverse proxy or tunnel route), with `$name` and `$port` set.
- `~/.config/zirkular/zirkular.env` and `zirkular-pre.env`: environment for each service, for example `ZIRKULAR_PUBLIC_URL=https://zirkular.example.com`.

## Data

- Release builds keep data in `~/.local/share/zirkular` (`--home` or `$ZIRKULAR_HOME` wins). Debug builds default to `./.zirkular-dev`, so development never touches prod data.
- Prod backups go to `~/.local/share/zirkular-backups` (the last 30).
