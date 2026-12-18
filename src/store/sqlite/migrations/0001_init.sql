-- The log. Append-only: the triggers refuse any change to existing rows.
CREATE TABLE events (
  seq       INTEGER PRIMARY KEY AUTOINCREMENT,
  at        INTEGER NOT NULL,
  actor     TEXT NOT NULL,
  kind      TEXT NOT NULL,
  issue_key TEXT,
  payload   TEXT NOT NULL CHECK (json_valid(payload))
);
CREATE INDEX events_issue_key ON events(issue_key) WHERE issue_key IS NOT NULL;
CREATE TRIGGER events_no_update BEFORE UPDATE ON events
BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;
CREATE TRIGGER events_no_delete BEFORE DELETE ON events
BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;

-- Projections: derived from the log, written only by the projection updater.
CREATE TABLE members (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('human', 'agent')),
  name       TEXT NOT NULL,
  short      TEXT NOT NULL,
  avatar     TEXT NOT NULL,
  email      TEXT,
  role       TEXT,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE UNIQUE INDEX members_email ON members(email) WHERE email IS NOT NULL;

-- Not derived from the log. They survive a projection rebuild.
CREATE TABLE credentials (
  member_id     TEXT PRIMARY KEY REFERENCES members(id),
  password_hash TEXT NOT NULL
);
CREATE TABLE sessions (
  secret_hash TEXT PRIMARY KEY,
  member_id   TEXT NOT NULL REFERENCES members(id),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE TABLE tokens (
  secret_hash TEXT PRIMARY KEY,
  member_id   TEXT NOT NULL REFERENCES members(id),
  created_at  INTEGER NOT NULL
);
