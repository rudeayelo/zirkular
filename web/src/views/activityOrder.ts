import type { TimelineOrder } from '../ui/state'
import { withBacklinks, type Backlink, type BacklinkItem } from '../mock/backlinks/backlinks'
import type { ActivityItem } from './activity'

export type TimelineItem = ActivityItem | BacklinkItem

/** Everything in the Activity of an issue in one order. Items arrive oldest first; backlinks go among them at their time. */
export function orderedActivity(items: ActivityItem[], links: Backlink[], order: TimelineOrder): TimelineItem[] {
  const out: TimelineItem[] = withBacklinks(items, links)
  return order === 'newest' ? out.reverse() : out
}
