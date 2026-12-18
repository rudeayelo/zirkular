import type { Replica } from '../../replica/types'
import type { ActivityItem } from '../../views/activity'

/** ZIR-30 mock: "Mentioned in ZIR-n", worked out in the browser from what is loaded. No server record behind it. */
export type Backlink = { from: string; actor: string; at: number; where: 'description' | 'comment' }
export type BacklinkItem = { kind: 'backlink'; link: Backlink }

const COMMENT_CREATED = 'comment.created'
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The places in other issues that write this key: their description, and their comments that have been loaded. */
export function backlinksTo(view: Pick<Replica, 'issues' | 'history'>, key: string): Backlink[] {
  const names = new RegExp(`(?<![\\w-])${escapeRe(key)}(?![\\w-])`)
  const found: Backlink[] = []
  for (const other of Object.values(view.issues)) {
    if (other.key === key) continue
    // A description has no author of its own in the replica: its creator stands for it, and the last change gives the time.
    if (names.test(other.description)) found.push({ from: other.key, actor: other.creator_id, at: other.updated_at, where: 'description' })
    const mention = (view.history[other.key] ?? []).find((e) => e.kind === COMMENT_CREATED && names.test(String(e.payload.body)))
    if (mention) found.push({ from: other.key, actor: mention.actor, at: mention.at, where: 'comment' })
  }
  return found.sort((a, b) => a.at - b.at)
}

/** The activity with each backlink placed at its time. */
export function withBacklinks(items: ActivityItem[], links: Backlink[]): (ActivityItem | BacklinkItem)[] {
  const out: (ActivityItem | BacklinkItem)[] = [...items]
  for (const link of links) {
    const at = out.findIndex((i) => (i.kind === 'backlink' ? i.link.at : i.ev.at) > link.at)
    out.splice(at < 0 ? out.length : at, 0, { kind: 'backlink', link })
  }
  return out
}
