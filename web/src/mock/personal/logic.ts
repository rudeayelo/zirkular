import type { NewIssue } from '../../api'
import { between } from '../../replica/rank'
import { KIND } from '../../replica/reducer'
import { byRank, projectIssues } from '../../replica/select'
import type { LogEvent, Member, Replica } from '../../replica/types'

/** Ids of the mock personal project start with this, so no real id can be taken for one. */
export const PERSONAL_ID_PREFIX = 'zk-mock-personal-'
const EPIC_ID_PREFIX = 'zk-mock-epic-'
const FALLBACK_KEY = 'ME'
/** `created_at` of the personal project: it sorts before every real one. */
const FIRST = 0
const DEFAULT_STATUS = 'backlog'

export const personalId = (memberId: string) => PERSONAL_ID_PREFIX + memberId
export const isPersonalId = (id: string) => id.startsWith(PERSONAL_ID_PREFIX)

export const personalKey = (short: string) => short.toUpperCase().replace(/[^A-Z0-9]/g, '') || FALLBACK_KEY

/** The events that make the project: standing events are the whole of the mock's state. */
export function seedEvents(member: Pick<Member, 'id' | 'short'>): LogEvent[] {
  return [
    {
      seq: 0,
      at: FIRST,
      actor: member.id,
      kind: KIND.projectCreated,
      issue_key: null,
      payload: {
        id: personalId(member.id),
        key: personalKey(member.short),
        name: member.short,
      },
    },
  ]
}

/** `issue.created` for the mock project: the next number, above the issues of its status. */
export function newIssueEvent(r: Replica, actor: string, input: NewIssue, at: number): LogEvent {
  const project = r.projects[input.project_id]!
  const status = input.status ?? DEFAULT_STATUS
  const column = projectIssues(r, project.id)
    .filter((i) => i.status === status)
    .sort(byRank)
  const number = project.next_number
  return {
    seq: 0,
    at,
    actor,
    kind: KIND.issueCreated,
    issue_key: `${project.key}-${number}`,
    payload: {
      project_id: project.id,
      number,
      epic_id: input.epic_id ?? null,
      title: input.title,
      description: input.description ?? '',
      status,
      assignee_id: input.assignee_id ?? null,
      labels: input.labels ?? [],
      rank: between(null, column[0]?.rank ?? null),
    },
  }
}

export function newEpicEvent(
  actor: string,
  projectId: string,
  name: string,
  description: string,
  at: number,
): LogEvent {
  const id = EPIC_ID_PREFIX + at.toString(36) + Math.random().toString(36).slice(2, 6)
  return {
    seq: 0,
    at,
    actor,
    kind: KIND.epicCreated,
    issue_key: null,
    payload: { id, project_id: projectId, name, description },
  }
}

/** Whether every event is a write to the mock's own project, issues or epics: those never go to the server. */
export function claimsEvents(standing: Replica, events: LogEvent[]): boolean {
  const mine = (e: LogEvent) => {
    const p = (e.payload ?? {}) as { id?: string; project_id?: string }
    if (e.issue_key) return !!standing.issues[e.issue_key]
    if (p.project_id) return !!standing.projects[p.project_id]
    return !!p.id && (!!standing.projects[p.id] || !!standing.epics[p.id])
  }
  return events.length > 0 && events.every(mine)
}

/** Who can be assigned in the personal project: its owner, then the agents invited to it. */
export function personalPeople(members: Member[], ownerId: string, invited: string[]): Member[] {
  const live = members.filter((m) => !m.revoked_at)
  return [...live.filter((m) => m.id === ownerId), ...live.filter((m) => m.kind === 'agent' && invited.includes(m.id))]
}
