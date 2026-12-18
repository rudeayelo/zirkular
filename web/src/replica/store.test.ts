import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as idb from './idb'
import { applyEvents } from './reducer'
import { setStanding, setStandingHandler, standingEvents } from './standing'
import { commit, localEvent, receiveEvents, useReplica } from './store'
import { EMPTY_REPLICA, type LogEvent } from './types'

const created: LogEvent = {
  seq: 1,
  at: 1_000,
  actor: 'u1',
  kind: 'issue.created',
  issue_key: 'ZIR-1',
  payload: { project_id: 'p1', number: 1, epic_id: null, title: 'First', description: '', status: 'todo', assignee_id: null, labels: [], rank: 'V' },
}

const retitled = (seq: number): LogEvent => ({
  seq,
  at: 2_000,
  actor: 'u1',
  kind: 'issue.updated',
  issue_key: 'ZIR-1',
  payload: { title: { from: 'First', to: 'Second' } },
})

const title = () => useReplica.getState().view.issues['ZIR-1']!.title

describe('optimistic writes', () => {
  beforeEach(() => {
    const base = applyEvents(EMPTY_REPLICA, [created])
    useReplica.setState({ base, view: base, overlays: [], phase: 'ready' })
  })

  const local = () => localEvent('u1', 'issue.updated', 'ZIR-1', { title: { from: 'First', to: 'Second' } })

  it('shows the change before the server answers', async () => {
    let answer!: (v: { events: LogEvent[] }) => void
    const pending = commit([local()], () => new Promise((r) => (answer = r)))
    expect(title()).toBe('Second')
    answer({ events: [retitled(2)] })
    await pending
  })

  it('rolls back when the server refuses', async () => {
    const ok = await commit([local()], () => Promise.reject(new Error('nope')))
    expect(ok).toBe(false)
    expect(title()).toBe('First')
  })

  it('keeps the change until the log delivers the confirmed event, then drops the local copy', async () => {
    await commit([local()], () => Promise.resolve({ events: [retitled(2)] }))
    expect(title()).toBe('Second')
    expect(useReplica.getState().overlays).toHaveLength(1)
    receiveEvents([retitled(2)])
    expect(useReplica.getState().overlays).toHaveLength(0)
    expect(title()).toBe('Second')
  })

  it('drops the local copy at once when the log already has the event', async () => {
    useReplica.setState({ base: applyEvents(useReplica.getState().base, [retitled(2)]) })
    await commit([local()], () => Promise.resolve({ events: [retitled(2)] }))
    expect(useReplica.getState().overlays).toHaveLength(0)
    expect(title()).toBe('Second')
  })
})

describe('an event this build cannot reduce', () => {
  it('is not cached past: the next start loads a snapshot', async () => {
    vi.useFakeTimers()
    const saved = vi.spyOn(idb, 'saveCache').mockResolvedValue()
    const cleared = vi.spyOn(idb, 'clearCache').mockResolvedValue()
    receiveEvents([{ seq: 9, at: 1, actor: 'u1', kind: 'future.thing', issue_key: null, payload: {} } as LogEvent])
    await vi.advanceTimersByTimeAsync(1_000)
    expect(cleared).toHaveBeenCalled()
    expect(saved).not.toHaveBeenCalled()
    vi.useRealTimers()
  })
})

describe('standing data', () => {
  const kept: LogEvent[] = []
  beforeEach(() => {
    kept.length = 0
    setStandingHandler({
      claims: (events) => events.every((e) => e.issue_key === 'ZIR-1'),
      accept: (events) => {
        kept.push(...events)
        setStanding([...standingEvents(), ...events], false)
      },
      ownsProject: () => false,
      createIssue: () => '',
      createEpic: () => '',
    })
    const base = applyEvents(EMPTY_REPLICA, [created])
    useReplica.setState({ base, view: base, overlays: [], phase: 'ready' })
  })
  afterEach(() => {
    setStandingHandler(null)
    setStanding([])
  })

  it('keeps a claimed write on the client, which shows it and never sends it', async () => {
    const send = vi.fn(() => Promise.resolve({ events: [] }))
    const ok = await commit(
      [
        localEvent('u1', 'issue.updated', 'ZIR-1', {
          title: { from: 'First', to: 'Second' },
        }),
      ],
      send,
    )
    expect(ok).toBe(true)
    expect(send).not.toHaveBeenCalled()
    expect(kept).toHaveLength(1)
    expect(title()).toBe('Second')
  })

  it('shows standing events again after the replica reloads', () => {
    setStanding([{ ...retitled(0) }])
    expect(title()).toBe('Second')
    setStanding([])
    expect(title()).toBe('First')
  })
})
