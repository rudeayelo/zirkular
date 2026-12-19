export const SIDEBAR_DEFAULT_WIDTH = 244
export const SIDEBAR_MIN_WIDTH = 200
export const SIDEBAR_MAX_WIDTH = 360
export const SIDEBAR_RAIL_WIDTH = 56
/** Dragging the edge left of this snaps the sidebar to the rail. */
export const SIDEBAR_SNAP_X = 150

export type SidebarShape = { rail: boolean; width: number }

export const clampSidebarWidth = (w: number) => Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, w)))

/** What the sidebar is when its edge is dragged to `x`. The rail keeps `keep`, the width it opens to by button or key. */
export function sidebarAt(x: number, keep: number): SidebarShape {
  return x < SIDEBAR_SNAP_X ? { rail: true, width: keep } : { rail: false, width: clampSidebarWidth(x) }
}

/** A stored width, or the default when there is none worth using. */
export function parseSidebarWidth(raw: string | null): number {
  const w = raw ? Number(raw) : NaN
  return Number.isFinite(w) ? clampSidebarWidth(w) : SIDEBAR_DEFAULT_WIDTH
}
