-- A request is one decision: blocks to read and blocks to answer (ZIR-34).
-- The old kind, body and options become blocks, and old answers typed values;
-- the Rust hook for this version converts the rows from requests_legacy with
-- the same mapping that reads old events, then drops it.
ALTER TABLE requests RENAME TO requests_legacy;
DROP INDEX requests_issue;
DROP INDEX requests_to;
CREATE TABLE requests (
  id         TEXT PRIMARY KEY,
  seq        INTEGER NOT NULL,
  issue_key  TEXT NOT NULL,
  from_id    TEXT NOT NULL,
  to_id      TEXT NOT NULL,
  title      TEXT NOT NULL,
  app        TEXT CHECK (app IS NULL OR json_valid(app)),
  blocks     TEXT NOT NULL CHECK (json_valid(blocks)),
  state      TEXT NOT NULL CHECK (state IN ('pending', 'answered', 'withdrawn')),
  answer     TEXT CHECK (answer IS NULL OR json_valid(answer)),
  created_at INTEGER NOT NULL,
  withdrawal TEXT CHECK (withdrawal IS NULL OR json_valid(withdrawal))
);
CREATE INDEX requests_issue ON requests(issue_key, seq);
CREATE INDEX requests_to ON requests(to_id, state);

-- Files requests show. Not in the log: the log names them by id. The bytes are
-- stored by sha256 under ZIRKULAR_HOME.
CREATE TABLE attachments (
  id          TEXT PRIMARY KEY,
  sha256      TEXT NOT NULL,
  media_type  TEXT NOT NULL,
  size        INTEGER NOT NULL,
  name        TEXT,
  source_url  TEXT,
  created_by  TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);

-- The icon of each app domain a request names, fetched once. sha256 is NULL
-- when nothing usable came back; it is tried again after a while.
CREATE TABLE app_icons (
  domain      TEXT PRIMARY KEY,
  sha256      TEXT,
  media_type  TEXT,
  fetched_at  INTEGER NOT NULL
);

-- Short-lived keys to view one HTML demo in a sandboxed frame. The demo route
-- reads no cookies, so the ticket in its URL is the only key; only its hash is
-- kept.
CREATE TABLE demo_tickets (
  hash          TEXT PRIMARY KEY,
  attachment_id TEXT NOT NULL,
  member_id     TEXT NOT NULL,
  expires_at    INTEGER NOT NULL
);
