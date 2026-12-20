-- Actions the server holds for a moment before applying them, so the client can
-- still take them back (the pending-actions queue, `apply::queue`). Not
-- projected from events and not part of a replay: a queue, not a log. A row
-- goes the moment its action is applied (in the transaction that writes its
-- event) or taken back (and then nothing is written). `action` is the JSON the
-- applier needs for its `kind`; `due_at` is when it applies, by the server
-- clock. One waiting action per kind and target.
CREATE TABLE pending_actions (
  id        TEXT PRIMARY KEY,
  kind      TEXT NOT NULL,
  actor     TEXT NOT NULL,
  target    TEXT NOT NULL,
  action    TEXT NOT NULL,
  queued_at INTEGER NOT NULL,
  due_at    INTEGER NOT NULL
);
CREATE INDEX pending_actions_due ON pending_actions(due_at);
CREATE UNIQUE INDEX pending_actions_one_per_action ON pending_actions(kind, target);
