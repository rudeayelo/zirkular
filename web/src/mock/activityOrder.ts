import { withMentions, type ActivityItem, type MentionItem } from '../views/activity'
import type { Mention } from '../replica/types'
import type { TimelineOrder } from '../ui/state'
import type { PrNote } from './relations/store'

export type PrItem = { kind: 'pr'; note: PrNote }
export type TimelineItem = ActivityItem | MentionItem | PrItem

const timeOf = (i: TimelineItem) => (i.kind === 'mention' ? i.mention.at : i.kind === 'pr' ? i.note.at : i.ev.at)

/** Everything in the Activity of an issue, mock lines included, in one order. Items arrive oldest first. */
export function orderedActivity(items: ActivityItem[], mentions: Mention[], notes: PrNote[], order: TimelineOrder): TimelineItem[] {
  const out: TimelineItem[] = withMentions(items, mentions)
  for (const note of [...notes].sort((a, b) => a.at - b.at)) {
    const at = out.findIndex((i) => timeOf(i) > note.at)
    out.splice(at < 0 ? out.length : at, 0, { kind: 'pr', note })
  }
  return order === 'newest' ? out.reverse() : out
}
