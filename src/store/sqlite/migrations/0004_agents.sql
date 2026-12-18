-- Requests: projected from request.created and request.answered.
CREATE TABLE requests (
  id         TEXT PRIMARY KEY,
  seq        INTEGER NOT NULL,
  issue_key  TEXT NOT NULL,
  from_id    TEXT NOT NULL,
  to_id      TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('question', 'choice', 'approval')),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  options    TEXT NOT NULL CHECK (json_valid(options)),
  state      TEXT NOT NULL CHECK (state IN ('pending', 'answered')),
  answer     TEXT CHECK (answer IS NULL OR json_valid(answer)),
  created_at INTEGER NOT NULL
);
CREATE INDEX requests_issue ON requests(issue_key, seq);
CREATE INDEX requests_to ON requests(to_id, state);

-- Invite and connect codes. Not derived from the log, like sessions and
-- tokens: they survive a projection rebuild. Only the hash of a code is kept.
CREATE TABLE codes (
  code_hash  TEXT PRIMARY KEY,
  kind       TEXT NOT NULL CHECK (kind IN ('invite', 'connect')),
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at    INTEGER
);
