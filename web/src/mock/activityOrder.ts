import type { ActivityItem } from '../views/activity'
import type { TimelineOrder } from '../ui/state'
import { withBacklinks, type Backlink, type BacklinkItem } from './backlinks/backlinks'
import type { PrNote } from './relations/store'

export type PrItem = { kind: 'pr'; note: PrNote }
export type TimelineItem = ActivityItem | BacklinkItem | PrItem

const timeOf = (i: TimelineItem) => (i.kind === 'backlink' ? i.link.at : i.kind === 'pr' ? i.note.at : i.ev.at)

/** Everything in the Activity of an issue, mock lines included, in one order. Items arrive oldest first. */
export function orderedActivity(items: ActivityItem[], links: Backlink[], notes: PrNote[], order: TimelineOrder): TimelineItem[] {
  const out: TimelineItem[] = withBacklinks(items, links)
  for (const note of [...notes].sort((a, b) => a.at - b.at)) {
    const at = out.findIndex((i) => timeOf(i) > note.at)
    out.splice(at < 0 ? out.length : at, 0, { kind: 'pr', note })
  }
  return order === 'newest' ? out.reverse() : out
}
