-- A personal project has an owner; a shared one has none.
ALTER TABLE projects ADD COLUMN owner_id TEXT REFERENCES members(id);
-- Agents the owner of a personal project let in. A projection of
-- `project.agent_invited` and `project.agent_removed`.
CREATE TABLE project_agents (
  project_id TEXT NOT NULL,
  member_id  TEXT NOT NULL,
  position   INTEGER NOT NULL,
  PRIMARY KEY (project_id, member_id)
);
-- The personal project an event belongs to, set when the event is appended.
-- Null for everything that is not in a personal project, which is every event
-- written before this column existed.
ALTER TABLE events ADD COLUMN scope TEXT;
CREATE INDEX events_scope ON events(scope) WHERE scope IS NOT NULL;
