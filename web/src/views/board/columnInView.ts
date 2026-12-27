import type { Status } from '../../replica/types'
import { isMobile } from '../../ui/state'

/** A column header: where it starts, and the status a new issue can start in there. */
type Head = { left: number; status?: Status }

/** The status of the column nearest to where the board is scrolled. */
export function columnInView(heads: readonly Head[], scrollLeft: number): Status | undefined {
  const from = (h: Head) => Math.abs(h.left - heads[0]!.left - scrollLeft)
  return [...heads].sort((a, b) => from(a) - from(b))[0]?.status
}

/** On a phone, which shows one column of the board, the status of that column. Headers without a "+" have none. */
export function statusInView(): Status | undefined {
  const board = isMobile() ? document.getElementById('board') : null
  if (!board) return
  const heads = [...board.querySelectorAll<HTMLElement>('.kh')].map((h) => ({ left: h.offsetLeft, status: h.dataset.status as Status | undefined }))
  return columnInView(heads, board.scrollLeft)
}
