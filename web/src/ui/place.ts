/** A popover stays this far inside the edge of the panel it opens from. */
export const POPOVER_EDGE_PX = 8

type Span = { left: number; right: number }

/**
 * Left edge for a popover hung under `trigger`: right-aligned to a trigger in the right half of `bounds`,
 * left-aligned to one in the left half; never closer than the edge gap to either side of `bounds`.
 */
export function popoverLeft(trigger: Span, width: number, bounds: Span): number {
  const min = bounds.left + POPOVER_EDGE_PX
  const max = bounds.right - POPOVER_EDGE_PX - width
  const rightHalf = trigger.left + trigger.right > bounds.left + bounds.right
  const left = rightHalf ? trigger.right - width : trigger.left
  return Math.max(min, Math.min(left, max))
}

/** The white content panel when the trigger is inside it, otherwise the whole window. */
export function boundsFor(trigger: Span): Span {
  const panel = document.querySelector('.main')?.getBoundingClientRect()
  if (panel && trigger.left >= panel.left && trigger.right <= panel.right) return panel
  return { left: 0, right: window.innerWidth }
}

/**
 * Height for a scrolling list capped at `max` so the cut falls between two rows: the bottom edge of the
 * last row that fits whole, plus the list's bottom padding. Undefined when everything fits.
 */
export function listHeightOnRow(rowBottoms: number[], max: number, bottomPad: number): number | undefined {
  const last = rowBottoms[rowBottoms.length - 1]
  if (last === undefined || last + bottomPad <= max) return undefined
  const fit = rowBottoms.filter((b) => b + bottomPad <= max)
  return fit.length ? fit[fit.length - 1]! + bottomPad : undefined
}
