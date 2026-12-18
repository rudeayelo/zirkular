import { lockOwner } from '../../replica/ownership'
import type { Issue, Replica, Status } from '../../replica/types'

/**
 * One model for every link between issues.
 * - `sub`: `from` is the parent, `to` the sub-issue.
 * - `blocks`: `from` blocks `to`.
 * - `related`: no direction.
 * - `duplicate`: `from` is a duplicate of `to`.
 */
export type LinkKind = 'sub' | 'blocks' | 'related' | 'duplicate'
export type Link = { kind: LinkKind; from: string; to: string }

const FINISHED: Status[] = ['done', 'canceled']
export const isFinished = (status: Status) => FINISHED.includes(status)

const exists = (r: Replica, key: string) => !!r.issues[key]

export const subIssues = (links: Link[], parent: string): string[] =>
  links.filter((l) => l.kind === 'sub' && l.from === parent).map((l) => l.to)

export const parentOf = (links: Link[], child: string): string | null =>
  links.find((l) => l.kind === 'sub' && l.to === child)?.from ?? null

/** Finished sub-issues out of all of them; null for an issue without any. */
export function progress(links: Link[], r: Replica, parent: string): { done: number; total: number } | null {
  const subs = subIssues(links, parent)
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

export function relationsOf(links: Link[], key: string): Relations {
  const out: Relations = { blockedBy: [], blocks: [], related: [], duplicateOf: [], duplicatedBy: [] }
  for (const l of links) {
    if (l.kind === 'blocks') {
      if (l.from === key) out.blocks.push(l.to)
      else if (l.to === key) out.blockedBy.push(l.from)
    } else if (l.kind === 'related') {
      if (l.from === key) out.related.push(l.to)
      else if (l.to === key) out.related.push(l.from)
    } else if (l.kind === 'duplicate') {
      if (l.from === key) out.duplicateOf.push(l.to)
      else if (l.to === key) out.duplicatedBy.push(l.from)
    }
  }
  return out
}

/** The blockers that still hold the issue back: Done and Canceled ones let go. */
export function openBlockers(links: Link[], r: Replica, key: string): string[] {
  return relationsOf(links, key).blockedBy.filter((k) => {
    const blocker = r.issues[k]
    return blocker && !isFinished(blocker.status)
  })
}

const PROBLEMS = {
  itself: { line: 'An issue cannot link to itself', note: 'This issue' },
  linked: { line: 'Already linked', note: 'Already linked' },
  levels: { line: 'Sub-issues go one level only', note: 'One level only' },
  taken: { line: 'Already a sub-issue of another issue', note: 'Sub-issue' },
  project: { line: 'Sub-issues stay in the same project', note: 'Other project' },
}

/** Why `from` and `to` cannot be linked this way, as one calm line and as the two words a picker row shows; null when they can. */
export function linkProblemNote(links: Link[], r: Replica, kind: LinkKind, from: string, to: string): { line: string; note: string } | null {
  if (from === to) return PROBLEMS.itself
  if (links.some((l) => (l.from === from && l.to === to) || (l.from === to && l.to === from))) return PROBLEMS.linked
  if (kind !== 'sub') return null
  if (parentOf(links, from) || subIssues(links, to).length) return PROBLEMS.levels
  if (parentOf(links, to)) return PROBLEMS.taken
  if (r.issues[from]?.project_id !== r.issues[to]?.project_id) return PROBLEMS.project
  return null
}

/** Why `from` and `to` cannot be linked this way, as one calm line; null when they can. */
export const linkProblem = (links: Link[], r: Replica, kind: LinkKind, from: string, to: string): string | null =>
  linkProblemNote(links, r, kind, from, to)?.line ?? null

/**
 * Closing a parent takes its open sub-issues with it, except those a human may not move:
 * an agent's issue only goes back to Backlog (law 13), so it stays open.
 */
export function closePlan(r: Replica, links: Link[], parent: string, me: string): { close: Issue[]; stay: Issue[] } {
  const open = subIssues(links, parent)
    .filter((k) => exists(r, k))
    .map((k) => r.issues[k]!)
    .filter((i) => !isFinished(i.status))
  return {
    close: open.filter((i) => !lockOwner(r, i, me)),
    stay: open.filter((i) => lockOwner(r, i, me)),
  }
}
