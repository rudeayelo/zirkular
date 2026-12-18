import { beforeEach, describe, expect, it } from 'vitest'
import { applyEvents } from './reducer'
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
