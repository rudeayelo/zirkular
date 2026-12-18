-- Links between issues and the index of issue keys named in text. Both are
-- projected from the log: issue.linked, issue.unlinked, issue.created,
-- issue.updated (description) and comment.created.
CREATE TABLE issue_links (
  kind     TEXT NOT NULL CHECK (kind IN ('blocks', 'relates', 'duplicate_of', 'parent')),
  from_key TEXT NOT NULL,
  to_key   TEXT NOT NULL,
  seq      INTEGER NOT NULL,
  PRIMARY KEY (kind, from_key, to_key)
);
CREATE INDEX issue_links_to ON issue_links(to_key);

-- from_key's description or one of its comments names to_key.
-- comment_id is '' for the description.
CREATE TABLE issue_mentions (
  from_key   TEXT NOT NULL,
  to_key     TEXT NOT NULL,
  comment_id TEXT NOT NULL DEFAULT '',
  actor      TEXT NOT NULL,
  at         INTEGER NOT NULL,
  seq        INTEGER NOT NULL,
  PRIMARY KEY (from_key, to_key, comment_id)
);
CREATE INDEX issue_mentions_to ON issue_mentions(to_key);
