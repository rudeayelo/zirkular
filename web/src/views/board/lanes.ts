import type { Drop } from '../../replica/move'
import { projectEpics } from '../../replica/select'
import type { Issue, Replica, Status } from '../../replica/types'

export const BOARD_COLUMNS: Status[] = ['backlog', 'todo', 'in_progress', 'in_review', 'done']

export const GROUPINGS = ['none', 'epic', 'assignee'] as const
export type Grouping = (typeof GROUPINGS)[number]
export const GROUPING_LABEL: Record<Grouping, string> = { none: 'None', epic: 'Epic', assignee: 'Assignee' }

/** The lane of every issue when the board is not split. */
export const ALL_LANE = '_all'
/** The lane of the issues without an epic or an assignee. */
export const NO_LANE = '_none'

export type Lane = {
  id: string
  label: string
  /** The member a lane stands for, to draw their avatar. `undefined` for epic lanes. */
  assignee?: string | null
  set: Drop['lane']
  match: (i: Issue) => boolean
}

/** On an epic page every issue has the same epic, so splitting by epic means nothing. */
export const effectiveGrouping = (g: Grouping, onEpic: boolean): Grouping => (g === 'epic' && onEpic ? 'none' : g)

export function laneDefs(r: Replica, projectId: string, issues: Issue[], by: Grouping): Lane[] {
  if (by === 'none') return [{ id: ALL_LANE, label: '', set: undefined, match: () => true }]
  let lanes: Lane[]
  if (by === 'epic') {
    lanes = [
      ...projectEpics(r, projectId).map((e) => ({
        id: e.id,
        label: e.name,
        set: { epic_id: e.id },
        match: (i: Issue) => i.epic_id === e.id,
      })),
      { id: NO_LANE, label: 'No epic', set: { epic_id: null }, match: (i: Issue) => !i.epic_id },
    ]
  } else {
    const members = (kind: 'human' | 'agent') =>
      Object.values(r.members)
        .filter((m) => m.kind === kind)
        .sort((a, b) => a.created_at - b.created_at)
    lanes = [
      ...[...members('human'), ...members('agent')].map((m) => ({
        id: m.id,
        label: m.name,
        assignee: m.id,
        set: { assignee_id: m.id },
        match: (i: Issue) => i.assignee_id === m.id,
      })),
      { id: NO_LANE, label: 'No assignee', assignee: null, set: { assignee_id: null }, match: (i: Issue) => !i.assignee_id },
    ]
  }
  // A lane with nothing in it would only take room.
  return lanes.filter((l) => issues.some((i) => i.status !== 'canceled' && l.match(i)))
}

/** The key the collapsed state of a lane is stored under. */
export const laneKey = (scope: string, by: Grouping, lane: string) => `${scope}:${by}:${lane}`
export const doneKey = (scope: string) => `${scope}:done`
export const canceledKey = (scope: string) => `${scope}:canceled`
