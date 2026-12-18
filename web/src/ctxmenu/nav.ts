type Row = { disabled?: boolean; [other: string]: unknown }

/**
 * The row an arrow key lands on: one step from `from` (-1 for none) in `dir`, wrapping,
 * past rows that cannot be picked. With no pickable row it stays where it is.
 */
export function stepActive(rows: Row[], from: number, dir: 1 | -1): number {
  const n = rows.length
  if (!rows.some((r) => !r.disabled)) return from
  let at = from
  for (let i = 0; i < n; i++) {
    at = at < 0 ? (dir === 1 ? 0 : n - 1) : (at + dir + n) % n
    if (!rows[at]!.disabled) return at
  }
  return from
}
