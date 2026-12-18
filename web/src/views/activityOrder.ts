import type { Mention } from '../replica/types'
import type { TimelineOrder } from '../ui/state'
import { withMentions, type ActivityItem, type MentionItem } from './activity'

export type TimelineItem = ActivityItem | MentionItem

/** Everything in the Activity of an issue in one order. Items arrive oldest first; mentions go among them at their time. */
export function orderedActivity(items: ActivityItem[], mentions: Mention[], order: TimelineOrder): TimelineItem[] {
  const out: TimelineItem[] = withMentions(items, mentions)
  return order === 'newest' ? out.reverse() : out
}
