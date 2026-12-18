import type { Issue, Member, Replica, Status } from './types'

/** The agent an issue is assigned to when someone else may not move it, as the server decides it (law 13). */
export function lockOwner(r: Replica, issue: Issue, me: string): Member | null {
  const owner = issue.assignee_id ? r.members[issue.assignee_id] : undefined
  return owner && owner.kind === 'agent' && owner.id !== me ? owner : null
}

/** Whether `me` may send the issue to `status`: staying put and Backlog are always free. */
export function mayMoveTo(r: Replica, issue: Issue, me: string, status: Status): boolean {
  return status === issue.status || status === 'backlog' || !lockOwner(r, issue, me)
}

/** The server's refusal, word for word, so a local refusal reads the same. */
export const ownedMessage = (name: string) => `Assigned to ${name}. Only ${name} moves it; you can move it to Backlog.`

/** The tooltip of a disabled status. */
export const lockReason = (name: string) => `Assigned to ${name}`

/** Why a drop on `status` is refused, as one calm line; null when it is allowed. Shown while dragging and in the toast. */
export function dropRefusal(r: Replica, issue: Issue, me: string, status: Status): string | null {
  if (mayMoveTo(r, issue, me, status)) return null
  return `${lockReason(lockOwner(r, issue, me)!.name)} · Backlog only`
}
