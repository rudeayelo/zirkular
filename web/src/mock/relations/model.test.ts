import { describe, expect, it } from 'vitest'
import { EMPTY_REPLICA, type Issue, type Member, type Replica, type Status } from '../../replica/types'
import { closePlan, linkProblem, openBlockers, parentOf, progress, relationsOf, subIssues, type Link } from './model'

const member = (id: string, kind: Member['kind']): Member => ({
  id,
  kind,
  name: id,
  short: id,
  avatar: 'X',
  email: null,
  role: 'Member',
  created_at: 0,
  revoked_at: null,
})
const issue = (n: number, status: Status = 'todo', assignee: string | null = null, project = 'p'): Issue => ({
  key: `ZIR-${n}`,
  project_id: project,
  number: n,
  epic_id: null,
  title: `Issue ${n}`,
  description: '',
  status,
  assignee_id: assignee,
  labels: [], pull_requests: [],
  rank: 'V',
  creator_id: 'h',
  created_at: 0,
  updated_at: 0,
  paused_by: null,
  paused_at: null,
  claim: null,
})
const replica = (...issues: Issue[]): Replica => ({
  ...EMPTY_REPLICA,
  issues: Object.fromEntries(issues.map((i) => [i.key, i])),
  members: { h: member('h', 'human'), a: member('a', 'agent') },
})
const sub = (from: number, to: number): Link => ({ kind: 'sub', from: `ZIR-${from}`, to: `ZIR-${to}` })
const blocks = (from: number, to: number): Link => ({ kind: 'blocks', from: `ZIR-${from}`, to: `ZIR-${to}` })

describe('sub-issues', () => {
  const links = [sub(1, 2), sub(1, 3), sub(9, 4)]

  it('lists the children of a parent and finds the parent of a child', () => {
    expect(subIssues(links, 'ZIR-1')).toEqual(['ZIR-2', 'ZIR-3'])
    expect(parentOf(links, 'ZIR-3')).toBe('ZIR-1')
    expect(parentOf(links, 'ZIR-1')).toBeNull()
  })

  it('counts Done and Canceled sub-issues as finished, and says nothing for an issue with none', () => {
    const r = replica(issue(1), issue(2, 'done'), issue(3, 'canceled'), issue(5, 'todo'))
    expect(progress([...links, sub(1, 5)], r, 'ZIR-1')).toEqual({ done: 2, total: 3 })
    expect(progress(links, r, 'ZIR-7')).toBeNull()
  })

  it('leaves out sub-issues that no longer exist', () => {
    const r = replica(issue(1), issue(2, 'done'))
    expect(progress(links, r, 'ZIR-1')).toEqual({ done: 1, total: 1 })
  })
})

describe('relationsOf', () => {
  it('reads each link from the side of the issue asking', () => {
    const links: Link[] = [
      blocks(1, 2),
      blocks(3, 1),
      { kind: 'related', from: 'ZIR-4', to: 'ZIR-1' },
      { kind: 'duplicate', from: 'ZIR-1', to: 'ZIR-5' },
      { kind: 'duplicate', from: 'ZIR-6', to: 'ZIR-1' },
    ]
    expect(relationsOf(links, 'ZIR-1')).toEqual({
      blockedBy: ['ZIR-3'],
      blocks: ['ZIR-2'],
      related: ['ZIR-4'],
      duplicateOf: ['ZIR-5'],
      duplicatedBy: ['ZIR-6'],
    })
  })
})

describe('openBlockers', () => {
  it('goes away once every blocker is Done or Canceled', () => {
    const links = [blocks(2, 1), blocks(3, 1)]
    expect(openBlockers(links, replica(issue(1), issue(2, 'in_progress'), issue(3, 'done')), 'ZIR-1')).toEqual(['ZIR-2'])
    expect(openBlockers(links, replica(issue(1), issue(2, 'canceled'), issue(3, 'done')), 'ZIR-1')).toEqual([])
  })
})

describe('linkProblem', () => {
  const r = replica(issue(1), issue(2), issue(3), issue(4, 'todo', null, 'other'))

  it('refuses a link to itself and a pair that is already linked, whichever way round', () => {
    expect(linkProblem([], r, 'blocks', 'ZIR-1', 'ZIR-1')).toMatch(/itself/)
    expect(linkProblem([blocks(1, 2)], r, 'related', 'ZIR-2', 'ZIR-1')).toMatch(/already/i)
    expect(linkProblem([], r, 'blocks', 'ZIR-1', 'ZIR-2')).toBeNull()
  })

  it('keeps sub-issues to one level, in one project, with one parent', () => {
    expect(linkProblem([sub(1, 2)], r, 'sub', 'ZIR-2', 'ZIR-3')).toMatch(/one level/)
    expect(linkProblem([sub(1, 2)], r, 'sub', 'ZIR-3', 'ZIR-1')).toMatch(/one level/)
    expect(linkProblem([sub(1, 2)], r, 'sub', 'ZIR-3', 'ZIR-2')).toMatch(/already/i)
    expect(linkProblem([], r, 'sub', 'ZIR-1', 'ZIR-4')).toMatch(/project/)
    expect(linkProblem([], r, 'sub', 'ZIR-1', 'ZIR-2')).toBeNull()
  })
})

describe('closePlan', () => {
  it('closes the open sub-issues and leaves finished ones alone', () => {
    const r = replica(issue(1), issue(2, 'in_progress'), issue(3, 'done'), issue(4, 'backlog'))
    const plan = closePlan(r, [sub(1, 2), sub(1, 3), sub(1, 4)], 'ZIR-1', 'h')
    expect(plan.close.map((i) => i.key)).toEqual(['ZIR-2', 'ZIR-4'])
    expect(plan.stay).toEqual([])
  })

  it("keeps an agent's sub-issues open, because a human cannot move them", () => {
    const r = replica(issue(1), issue(2, 'todo', 'a'), issue(3, 'todo', 'h'))
    const plan = closePlan(r, [sub(1, 2), sub(1, 3)], 'ZIR-1', 'h')
    expect(plan.close.map((i) => i.key)).toEqual(['ZIR-3'])
    expect(plan.stay.map((i) => i.key)).toEqual(['ZIR-2'])
  })

  it('lets an agent close its own sub-issues', () => {
    const r = replica(issue(1), issue(2, 'todo', 'a'))
    expect(closePlan(r, [sub(1, 2)], 'ZIR-1', 'a').close.map((i) => i.key)).toEqual(['ZIR-2'])
  })
})
