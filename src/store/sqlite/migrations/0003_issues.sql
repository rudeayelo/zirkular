-- Projections for issues, comments and who is involved in which issue.
CREATE TABLE issues (
  key         TEXT PRIMARY KEY,
  project_id  TEXT NOT NULL,
  number      INTEGER NOT NULL,
  epic_id     TEXT,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN
                ('backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled')),
  assignee_id TEXT,
  rank        TEXT NOT NULL,
  creator_id  TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL,
  paused_by   TEXT,
  paused_at   INTEGER
);
-- A project never hands out a number twice.
CREATE UNIQUE INDEX issues_project_number ON issues(project_id, number);
-- Not unique: a status change swaps the status before the new rank arrives.
CREATE INDEX issues_lane ON issues(project_id, status, rank);
CREATE INDEX issues_assignee ON issues(assignee_id) WHERE assignee_id IS NOT NULL;

CREATE TABLE issue_labels (
  issue_key TEXT NOT NULL,
  label     TEXT NOT NULL COLLATE NOCASE,
  PRIMARY KEY (issue_key, label)
);

CREATE TABLE comments (
  id        TEXT PRIMARY KEY,
  seq       INTEGER NOT NULL,
  issue_key TEXT NOT NULL,
  author_id TEXT NOT NULL,
  body      TEXT NOT NULL,
  mentions  TEXT NOT NULL CHECK (json_valid(mentions)),
  at        INTEGER NOT NULL
);
CREATE INDEX comments_issue ON comments(issue_key, seq);

-- Who is involved in an issue, and from which event to which. The feed reads
-- it: an event is relevant to a member when its seq falls inside an interval.
-- `permanent` (created, commented, mentioned) never ends; `assignee` ends
-- when the issue is handed to someone else. Both ends are inclusive.
CREATE TABLE involvement (
  issue_key  TEXT NOT NULL,
  member_id  TEXT NOT NULL,
  reason     TEXT NOT NULL CHECK (reason IN ('permanent', 'assignee')),
  from_seq   INTEGER NOT NULL,
  until_seq  INTEGER
);
CREATE UNIQUE INDEX involvement_permanent ON involvement(issue_key, member_id)
  WHERE reason = 'permanent';
CREATE INDEX involvement_member ON involvement(member_id, issue_key);
