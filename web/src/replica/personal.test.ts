import { describe, expect, it } from 'vitest'
import { assignablePeople, isPersonal, personalProject, projectsPersonalFirst } from './personal'
import { EMPTY_REPLICA, type Member, type Project, type Replica } from './types'

const member = (id: string, kind: 'human' | 'agent', revoked = false): Member => ({
  id,
  kind,
  name: id,
  short: id,
  avatar: 'a',
  email: null,
  role: null,
  created_at: 0,
  revoked_at: revoked ? 1 : null,
})
const project = (id: string, extra: Partial<Project> = {}): Project => ({ id, key: id.toUpperCase(), name: id, next_number: 1, created_at: 0, ...extra })

const replica = (): Replica => ({
  ...EMPTY_REPLICA,
  members: Object.fromEntries(
    [member('ana', 'human'), member('dan', 'human'), member('forge', 'agent'), member('atlas', 'agent'), member('gone', 'agent', true)].map((m) => [m.id, m]),
  ),
  projects: {
    shared: project('shared'),
    mine: project('mine', { owner_id: 'ana', agents: ['forge', 'gone'] }),
  },
})

describe('personal projects', () => {
  it('tells a personal project from a shared one', () => {
    const r = replica()
    expect(isPersonal(r.projects.mine)).toBe(true)
    expect(isPersonal(r.projects.shared)).toBe(false)
    expect(isPersonal(undefined)).toBe(false)
  })

  it('finds the project of the person signed in, not one they were let into', () => {
    const r = replica()
    expect(personalProject(r.projects, 'ana')?.id).toBe('mine')
    expect(personalProject(r.projects, 'forge')).toBeUndefined()
  })

  it('offers an issue of a personal project to its owner and the agents invited, and not to anyone revoked', () => {
    const r = replica()
    expect(assignablePeople(r, 'mine')!.map((m) => m.id)).toEqual(['ana', 'forge'])
  })

  it('offers an issue of a shared project to everyone', () => {
    expect(assignablePeople(replica(), 'shared')).toBeNull()
  })

  it('lists the person\'s own project ahead of the shared ones, whenever it was made', () => {
    const r = replica()
    r.projects.shared!.created_at = 1
    r.projects.mine!.created_at = 9
    expect(projectsPersonalFirst(r, 'ana').map((p) => p.id)).toEqual(['mine', 'shared'])
  })
})
