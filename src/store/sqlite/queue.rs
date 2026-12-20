//! The pending-actions queue: actions the server holds for a moment before
//! applying them. A queue, not a log: a row exists only while its action is
//! still waiting.

use rusqlite::{params, Connection, OptionalExtension};

use crate::error::Result;
use crate::model::PendingAction;

const COLUMNS: &str = "id, kind, actor, target, action, queued_at, due_at";

fn from_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<PendingAction> {
    let action: String = row.get(4)?;
    Ok(PendingAction {
        id: row.get(0)?,
        kind: row.get(1)?,
        actor: row.get(2)?,
        target: row.get(3)?,
        action: serde_json::from_str(&action).map_err(|e| {
            rusqlite::Error::FromSqlConversionFailure(4, rusqlite::types::Type::Text, Box::new(e))
        })?,
        queued_at: row.get(5)?,
        due_at: row.get(6)?,
    })
}

pub fn insert(conn: &Connection, action: &PendingAction) -> Result<()> {
    conn.execute(
        "INSERT INTO pending_actions (id, kind, actor, target, action, queued_at, due_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            action.id,
            action.kind,
            action.actor,
            action.target,
            serde_json::to_string(&action.action)?,
            action.queued_at,
            action.due_at
        ],
    )?;
    Ok(())
}

/// The waiting action of this kind on this target, if there is one.
pub fn find(conn: &Connection, kind: &str, target: &str) -> Result<Option<PendingAction>> {
    let row = conn
        .query_row(
            &format!("SELECT {COLUMNS} FROM pending_actions WHERE kind = ?1 AND target = ?2"),
            params![kind, target],
            from_row,
        )
        .optional()?;
    Ok(row)
}

pub fn delete(conn: &Connection, id: &str) -> Result<()> {
    conn.execute("DELETE FROM pending_actions WHERE id = ?1", [id])?;
    Ok(())
}

/// The waiting actions due at `now`, oldest due first.
pub fn due(conn: &Connection, now: i64) -> Result<Vec<PendingAction>> {
    read(conn, "WHERE due_at <= ?1", [now])
}

/// Every waiting action, in the order they will apply.
pub fn all(conn: &Connection) -> Result<Vec<PendingAction>> {
    read(conn, "", [])
}

fn read<P: rusqlite::Params>(
    conn: &Connection,
    filter: &str,
    args: P,
) -> Result<Vec<PendingAction>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {COLUMNS} FROM pending_actions {filter} ORDER BY due_at, queued_at"
    ))?;
    let rows = stmt.query_map(args, from_row)?;
    Ok(rows.collect::<rusqlite::Result<Vec<_>>>()?)
}
