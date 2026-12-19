-- Every project says which agents can use it: all of them (0) or only those in
-- project_agents (1). A personal project was always the latter, a shared one
-- the former. Projected from project.created, project.agent_access and project.restored.
ALTER TABLE projects ADD COLUMN agents_restricted INTEGER NOT NULL DEFAULT 0;
UPDATE projects SET agents_restricted = 1 WHERE owner_id IS NOT NULL;

-- Who could see a project when it was deleted, so its events stay hidden from
-- whoever could not. Its allowed agents stay in project_agents. Every project
-- deleted before this version was a shared one, open to all agents.
CREATE TABLE deleted_projects (
  id                TEXT PRIMARY KEY,
  owner_id          TEXT,
  agents_restricted INTEGER NOT NULL
);
INSERT OR IGNORE INTO deleted_projects (id, owner_id, agents_restricted)
  SELECT json_extract(e.payload, '$.id'), NULL, 0 FROM events e
  WHERE e.kind = 'project.deleted'
    AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = json_extract(e.payload, '$.id'));
