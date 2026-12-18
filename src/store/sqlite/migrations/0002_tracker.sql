-- Projections for projects, epics and labels. Derived from the log.
CREATE TABLE projects (
  id          TEXT PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  next_number INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL
);

CREATE TABLE epics (
  id         TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  name       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX epics_project ON epics(project_id);

CREATE TABLE labels (
  name       TEXT PRIMARY KEY COLLATE NOCASE,
  created_at INTEGER NOT NULL
);
