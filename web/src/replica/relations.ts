import { lockOwner } from './ownership'
import type { Issue, LinkKind, Mention, Replica, Status } from './types'

/** The kinds of link, as the server names them (`from <kind> to`). */
export const LINK = { blocks: 'blocks', relates: 'relates', duplicateOf: 'duplicate_of', parent: 'parent' } as const satisfies Record<string, LinkKind>

const FINISHED: Status[] = ['done', 'canceled']
export const isFinished = (status: Status) => FINISHED.includes(status)

const exists = (r: Replica, key: string) => !!r.issues[key]

/** The sub-issues of `parent`: the issues whose parent link points at it. */
export const subIssues = (r: Replica, parent: string): string[] =>
  r.links.filter((l) => l.kind === LINK.parent && l.to === parent).map((l) => l.from)

export const parentOf = (r: Replica, child: string): string | null =>
  r.links.find((l) => l.kind === LINK.parent && l.from === child)?.to ?? null

/** Finished sub-issues out of all of them; null for an issue without any. */
export function progress(r: Replica, parent: string): { done: number; total: number } | null {
  const subs = subIssues(r, parent)
    .map((k) => r.issues[k])
    .filter((i): i is Issue => !!i)
  if (!subs.length) return null
  return { done: subs.filter((i) => isFinished(i.status)).length, total: subs.length }
}

export type Relations = {
  blockedBy: string[]
  blocks: string[]
  related: string[]
  duplicateOf: string[]
  duplicatedBy: string[]
}

/** Every link of `key` except the sub-issue ones, read from the side of `key`. */
export function relationsOf(r: Replica, key: string): Relations {
  const out: Relations = { blockedBy: [], blocks: [], related: [], duplicateOf: [], duplicatedBy: [] }
  for (const l of r.links) {
    if (l.kind === LINK.blocks) {
      if (l.from === key) out.blocks.push(l.to)
      else if (l.to === key) out.blockedBy.push(l.from)
    } else if (l.kind === LINK.relates) {
      if (l.from === key) out.related.push(l.to)
      else if (l.to === key) out.related.push(l.from)
    } else if (l.kind === LINK.duplicateOf) {
      if (l.from === key) out.duplicateOf.push(l.to)
      else if (l.to === key) out.duplicatedBy.push(l.from)
    }
  }
  return out
}

/** The blockers that still hold the issue back: Done and Canceled ones let go. */
export function openBlockers(r: Replica, key: string): string[] {
  return relationsOf(r, key).blockedBy.filter((k) => {
    const blocker = r.issues[k]
    return blocker && !isFinished(blocker.status)
  })
}

const PROBLEMS = {
  itself: { line: 'An issue cannot link to itself', note: 'This issue' },
  linked: { line: 'Already linked', note: 'Already linked' },
  levels: { line: 'Sub-issues go one level only', note: 'One level only' },
  taken: { line: 'Already a sub-issue of another issue', note: 'Sub-issue' },
  project: { line: 'Issues link only inside the same project', note: 'Other project' },
  loop: { line: 'That would make a loop of blockers', note: 'Would loop' },
}

/** Whether `from` blocks `to`, directly or through others. */
function blocksReach(r: Replica, from: string, to: string): boolean {
  const seen = new Set<string>()
  const queue = [from]
  while (queue.length) {
    const at = queue.pop()!
    if (at === to) return true
    if (seen.has(at)) continue
    seen.add(at)
    for (const l of r.links) if (l.kind === LINK.blocks && l.from === at) queue.push(l.to)
  }
  return false
}

/**
 * Why `from` and `to` cannot be linked this way, as one calm line and as the two words a picker row shows;
 * null when they can. The server decides in the end (same rules); this says it before the request.
 */
export function linkProblem(r: Replica, kind: LinkKind, from: string, to: string): { line: string; note: string } | null {
  if (from === to) return PROBLEMS.itself
  if (r.issues[from]?.project_id !== r.issues[to]?.project_id) return PROBLEMS.project
  if (r.links.some((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from))) return PROBLEMS.linked
  if (kind === LINK.blocks) return blocksReach(r, to, from) ? PROBLEMS.loop : null
  if (kind !== LINK.parent) return null
  // `from` becomes a sub-issue of `to`.
  if (parentOf(r, to) || subIssues(r, from).length) return PROBLEMS.levels
  if (parentOf(r, from)) return PROBLEMS.taken
  return null
}

/**
 * Closing a parent takes its open sub-issues with it, except those a human may not move:
 * an agent's issue only goes back to Backlog (law 13), so it stays open.
 */
export function closePlan(r: Replica, parent: string, me: string): { close: Issue[]; stay: Issue[] } {
  const open = subIssues(r, parent)
    .filter((k) => exists(r, k))
    .map((k) => r.issues[k]!)
    .filter((i) => !isFinished(i.status))
  return {
    close: open.filter((i) => !lockOwner(r, i, me)),
    stay: open.filter((i) => lockOwner(r, i, me)),
  }
}

/** The issues that name `key` in their description or a comment and still exist: one entry each, the latest mention, oldest first. */
export function mentionsOf(r: Replica, key: string): Mention[] {
  const latest = new Map<string, Mention>()
  for (const m of r.mentions) {
    if (m.to !== key || !exists(r, m.from)) continue
    const seen = latest.get(m.from)
    if (!seen || m.at >= seen.at) latest.set(m.from, m)
  }
  return [...latest.values()].sort((a, b) => a.at - b.at)
}
