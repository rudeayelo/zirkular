//! Who may read what: the personal projects.
//!
//! An event in a personal project carries that project's id in `events.scope`,
//! set once when it is appended. A reader sees an event when its scope is
//! empty, or names a project the reader owns or was invited to. The one
//! exception is `project.agent_removed`, which also reaches the agent that was
//! removed, so it can forget the project.

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;

use crate::error::Result;
use crate::events;
use crate::model::{Event, NewEvent, SYSTEM_ACTOR};
use crate::store::{Hidden, Snapshot};

use super::{append_event, project};

/// The events a reader may see, as a SQL condition on `events` aliased `e`,
/// for the reader bound to `?{reader}`.
pub fn visible_events(reader: usize) -> String {
    format!(
        "(e.scope IS NULL
          OR e.scope IN (SELECT id FROM projects WHERE owner_id = ?{reader}
                         UNION SELECT project_id FROM project_agents WHERE member_id = ?{reader})
          OR (e.kind = '{removed}' AND json_extract(e.payload, '$.member') = ?{reader}))",
        removed = events::PROJECT_AGENT_REMOVED,
    )
}

/// The personal project an event is about, if it is in one.
pub fn scope_of(
    conn: &Connection,
    kind: &str,
    issue_key: Option<&str>,
    payload: &Value,
) -> Result<Option<String>> {
    let text = |field: &str| payload.get(field).and_then(Value::as_str);
    let project_id: Option<String> = if kind == events::PROJECT_CREATED {
        return Ok(text("owner_id").and(text("id")).map(str::to_string));
    } else if kind.starts_with("project.") {
        text("id").map(str::to_string)
    } else if let Some((prefix, _)) = issue_key.and_then(|k| k.rsplit_once('-')) {
        conn.query_row("SELECT id FROM projects WHERE key = ?1", [prefix], |r| {
            r.get(0)
        })
        .optional()?
    } else if let Some(id) = text("project_id") {
        Some(id.to_string())
    } else if kind == events::EPIC_UPDATED {
        conn.query_row(
            "SELECT project_id FROM epics WHERE id = ?1",
            [text("id").unwrap_or_default()],
            |r| r.get(0),
        )
        .optional()?
    } else {
        None
    };
    let Some(id) = project_id else {
        return Ok(None);
    };
    Ok(conn
        .query_row(
            "SELECT id FROM projects WHERE id = ?1 AND owner_id IS NOT NULL",
            [id],
            |r| r.get(0),
        )
        .optional()?)
}

/// The personal projects `viewer` may not see. The system actor sees all.
pub fn hidden_from(conn: &Connection, viewer: &str) -> Result<Hidden> {
    let mut hidden = Hidden::default();
    if viewer == SYSTEM_ACTOR {
        return Ok(hidden);
    }
    let mut stmt = conn.prepare(
        "SELECT id, key FROM projects
         WHERE owner_id IS NOT NULL AND owner_id <> ?1
           AND id NOT IN (SELECT project_id FROM project_agents WHERE member_id = ?1)",
    )?;
    let rows = stmt.query_map([viewer], |r| {
        Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
    })?;
    for row in rows {
        let (id, key) = row?;
        hidden.project_ids.insert(id);
        hidden.project_keys.insert(key);
    }
    Ok(hidden)
}

/// Events after `after` that `viewer` may see, with the cursor to read on from:
/// it passes events the viewer may not see, so the stream never stalls on them.
pub fn events_after_for(
    conn: &Connection,
    viewer: &str,
    after: i64,
    limit: usize,
) -> Result<(Vec<Event>, i64)> {
    let limit = i64::try_from(limit).unwrap_or(i64::MAX);
    let mut stmt = conn.prepare(&format!(
        "SELECT {columns} FROM events e WHERE e.seq > ?1 AND {visible} ORDER BY e.seq LIMIT ?3",
        columns = super::EVENT_COLUMNS,
        visible = visible_events(2),
    ))?;
    let rows = stmt.query_map(params![after, viewer, limit], super::event_from_row)?;
    let events = rows.collect::<rusqlite::Result<Vec<Event>>>()?;
    let next = match events.last() {
        Some(last) if i64::try_from(events.len()).is_ok_and(|n| n >= limit) => last.seq,
        _ => after.max(super::feed::head_seq(conn)?),
    };
    Ok((events, next))
}

/// The read model as `viewer` may see it.
pub fn snapshot_for(conn: &Connection, viewer: &str) -> Result<Snapshot> {
    let mut snapshot = super::feed::snapshot(conn)?;
    let hidden = hidden_from(conn, viewer)?;
    if hidden.is_empty() {
        return Ok(snapshot);
    }
    snapshot.projects.retain(|p| !hidden.project(&p.id));
    snapshot.epics.retain(|e| !hidden.project(&e.project_id));
    snapshot.issues.retain(|i| !hidden.issue(&i.key));
    snapshot.comments.retain(|c| !hidden.issue(&c.issue_key));
    snapshot.requests.retain(|r| !hidden.issue(&r.issue_key));
    Ok(snapshot)
}

/// Give every member who has none a personal project, as the log would have
/// it had they joined with this version: one `project.created` by the member.
pub fn backfill_personal_projects(conn: &Connection, now: i64) -> Result<()> {
    let mut stmt = conn.prepare(
        "SELECT id FROM members m
         WHERE m.revoked_at IS NULL
           AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.owner_id = m.id)
         ORDER BY m.created_at, m.id",
    )?;
    let ids: Vec<String> = stmt
        .query_map([], |r| r.get(0))?
        .collect::<rusqlite::Result<_>>()?;
    for id in ids {
        let Some(member) = super::find_member(conn, "id = ?1", &id)? else {
            continue;
        };
        let payload =
            crate::personal::project_created(&member.id, &member.short, |key| key_used(conn, key));
        let event = append_event(
            conn,
            NewEvent {
                at: now,
                actor: member.id.clone(),
                kind: events::PROJECT_CREATED.into(),
                issue_key: None,
                payload: serde_json::to_value(payload)?,
            },
        )?;
        project::project(conn, &event)?;
    }
    Ok(())
}

fn key_used(conn: &Connection, key: &str) -> bool {
    conn.query_row(
        "SELECT EXISTS (SELECT 1 FROM events WHERE kind = ?1 AND json_extract(payload, '$.key') = ?2)",
        params![events::PROJECT_CREATED, key],
        |r| r.get(0),
    )
    .unwrap_or(true)
}
