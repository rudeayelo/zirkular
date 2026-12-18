import { describe, expect, it } from 'vitest'
import { applyEvents, KIND } from '../../replica/reducer'
import { EMPTY_REPLICA, type LogEvent } from '../../replica/types'
import type { Member } from '../../replica/types'
import { claimsEvents, isPersonalId, newIssueEvent, personalKey, personalPeople, seedEvents } from './logic'

const ME = { id: 'm_1', short: 'Unai' }
const at = (n: number) => 1_000 + n
const ev = (kind: string, issue_key: string | null, payload: object): LogEvent => ({
  seq: 0,
  at: at(1),
  actor: ME.id,
  kind,
  issue_key,
  payload,
})

const personal = () => applyEvents(EMPTY_REPLICA, seedEvents(ME))

describe('personalKey', () => {
  it('is the short name in capitals, letters and digits only', () => {
    expect(personalKey('Unai')).toBe('UNAI')
    expect(personalKey('d.e v')).toBe('DEV')
  })
  it('falls back when nothing is left', () => {
    expect(personalKey('…')).toBe('ME')
  })
})

describe('the seeded project', () => {
  it('is recognised by its id and sorts before every real project', () => {
    const r = personal()
    const [project] = Object.values(r.projects)
    expect(isPersonalId(project!.id)).toBe(true)
    expect(project!.key).toBe('UNAI')
    expect(project!.created_at).toBe(0)
  })
})

describe('newIssueEvent', () => {
  it('numbers issues one after another', () => {
    let r = personal()
    const first = newIssueEvent(r, ME.id, { project_id: Object.keys(r.projects)[0]!, title: 'One' }, at(1))
    r = applyEvents(r, [first])
    const second = newIssueEvent(r, ME.id, { project_id: Object.keys(r.projects)[0]!, title: 'Two' }, at(2))
    expect([first.issue_key, second.issue_key]).toEqual(['UNAI-1', 'UNAI-2'])
  })

  it('puts the new issue above the others of its status', () => {
    let r = personal()
    const project_id = Object.keys(r.projects)[0]!
    r = applyEvents(r, [newIssueEvent(r, ME.id, { project_id, title: 'One', status: 'todo' }, at(1))])
    const next = newIssueEvent(r, ME.id, { project_id, title: 'Two', status: 'todo' }, at(2))
    expect((next.payload as { rank: string }).rank < r.issues['UNAI-1']!.rank).toBe(true)
  })
})

describe('claimsEvents', () => {
  const r = () => {
    let s = personal()
    const project_id = Object.keys(s.projects)[0]!
    s = applyEvents(s, [newIssueEvent(s, ME.id, { project_id, title: 'One' }, at(1))])
    return { s, project_id }
  }

  it('claims writes to its own issues, epics and project', () => {
    const { s, project_id } = r()
    expect(claimsEvents(s, [ev(KIND.issueUpdated, 'UNAI-1', { title: { from: 'One', to: 'Uno' } })])).toBe(true)
    expect(
      claimsEvents(s, [
        ev(KIND.projectUpdated, null, {
          id: project_id,
          name: { from: 'Unai', to: 'Me' },
        }),
      ]),
    ).toBe(true)
  })

  it('leaves writes to real issues alone', () => {
    const { s } = r()
    expect(claimsEvents(s, [ev(KIND.issueUpdated, 'ZIR-1', { title: { from: 'a', to: 'b' } })])).toBe(false)
  })

  it('claims nothing of a write that touches both', () => {
    const { s } = r()
    const both = [ev(KIND.issueUpdated, 'UNAI-1', {}), ev(KIND.issueUpdated, 'ZIR-1', {})]
    expect(claimsEvents(s, both)).toBe(false)
  })
})

describe('personalPeople', () => {
  const member = (id: string, kind: Member['kind'], revoked_at: number | null = null): Member => ({
    id,
    kind,
    name: id,
    short: id,
    avatar: '',
    email: null,
    role: null,
    created_at: 0,
    revoked_at,
  })
  const everyone = [member('me', 'human'), member('ane', 'human'), member('tenex', 'agent'), member('forge', 'agent'), member('gone', 'agent', 5)]

  it('is the owner and the invited agents, nobody else', () => {
    expect(personalPeople(everyone, 'me', ['forge']).map((m) => m.id)).toEqual(['me', 'forge'])
  })
  it('is the owner alone while nobody is invited', () => {
    expect(personalPeople(everyone, 'me', []).map((m) => m.id)).toEqual(['me'])
  })
  it('leaves out an invited agent that was revoked', () => {
    expect(personalPeople(everyone, 'me', ['gone', 'tenex']).map((m) => m.id)).toEqual(['me', 'tenex'])
  })
})
