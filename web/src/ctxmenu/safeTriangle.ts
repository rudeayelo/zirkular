export type Point = { x: number; y: number }
export type Box = { left: number; right: number; top: number; bottom: number }
export type Side = 'left' | 'right'

/** The triangle reaches a little past the submenu's corners, so a pointer aiming at its edge is not punished. */
const CORNER_SLACK_PX = 10

const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)

function inTriangle(p: Point, a: Point, b: Point, c: Point) {
  const d1 = cross(a, b, p)
  const d2 = cross(b, c, p)
  const d3 = cross(c, a, p)
  const negative = d1 < 0 || d2 < 0 || d3 < 0
  const positive = d1 > 0 || d2 > 0 || d3 > 0
  return !(negative && positive)
}

/**
 * Whether the pointer, now at `to` after being at `from`, is still on its way to an open submenu.
 * The safe triangle: the previous position and the two corners of the submenu's near edge.
 * While it holds, rows between the trigger and the submenu must not replace the submenu.
 */
export function headingForSubmenu(from: Point | null, to: Point, submenu: Box, side: Side): boolean {
  if (!from) return false
  const x = side === 'right' ? submenu.left : submenu.right
  const top = { x, y: submenu.top - CORNER_SLACK_PX }
  const bottom = { x, y: submenu.bottom + CORNER_SLACK_PX }
  return inTriangle(to, from, top, bottom)
}
