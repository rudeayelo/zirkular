import type { Placement } from '../../replica/rank'
import type { Drop } from '../../replica/move'
import type { Status } from '../../replica/types'

/**
 * The neighbors of a gap in a cell. `keys` are the cards that stay (the moving
 * one is not among them) top to bottom, `index` is where the gap is. `before`
 * is the first eligible card below the gap, `after` the nearest one above it.
 * A card is not eligible when the server would refuse it as a neighbor, such
 * as one of another project in a list that mixes projects.
 */
export function neighborsAt(keys: string[], index: number, eligible: (key: string) => boolean = () => true): Placement {
  const at: Placement = {}
  const below = keys.slice(index).find(eligible)
  const above = keys.slice(0, index).reverse().find(eligible)
  if (below !== undefined) at.before = below
  if (above !== undefined) at.after = above
  return at
}

/** What a cell says about a drop onto it: set by the board and the list on their cells. */
export const CELL_ATTR = { status: 'status', field: 'setField', value: 'setValue' } as const
export const LANE_FIELDS = ['epic_id', 'assignee_id'] as const

type CellData = { status?: string; setField?: string; setValue?: string; project?: string }

/** The drop a cell stands for, from its data attributes (`dataset`). */
export function dropOnto(cell: CellData, at: Placement): Drop {
  const drop: Drop = { status: cell.status as Status, ...at }
  const field = LANE_FIELDS.find((f) => f === cell.setField)
  if (field) drop.lane = { [field]: cell.setValue || null }
  if (cell.project) drop.project = cell.project
  return drop
}
