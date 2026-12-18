import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, type Member } from '../api'
import { useSession } from '../session'
import { deleteIssue, deleteProject, renameProject, UNDO_WINDOW_MS } from './actions'
import { applyEvents } from './reducer'
import { receiveEvents, useReplica } from './store'
import { EMPTY_REPLICA, type LogEvent } from './types'

const created: LogEvent = {
  seq: 1,
  at: 1_000,
  actor: 'u1',
  kind: 'issue.created',
  issue_key: 'ZIR-1',
  payload: { project_id: 'p1', number: 1, epic_id: null, title: 'First', description: '', status: 'todo', assignee_id: null, labels: [], rank: 'V' },
}
const deleted: LogEvent = { seq: 2, at: 2_000, actor: 'u1', kind: 'issue.deleted', issue_key: 'ZIR-1', payload: { key: 'ZIR-1', title: 'First', project_id: 'p1' } }

const held = () => !!useReplica.getState().view.issues['ZIR-1']

describe('deleteIssue', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    const base = applyEvents(EMPTY_REPLICA, [created])
    useReplica.setState({ base, view: base, overlays: [], phase: 'ready' })
    useSession.setState({ member: { id: 'u1' } as Member })
  })
  afterEach(() => vi.useRealTimers())

  it('removes the issue at once and sends nothing when undone', async () => {
    const send = vi.spyOn(api, 'deleteIssue').mockResolvedValue()
    const pending = deleteIssue('ZIR-1')!
    expect(held()).toBe(false)
    pending.cancel()
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS * 2)
    expect(held()).toBe(true)
    expect(send).not.toHaveBeenCalled()
  })

  it('sends the DELETE after the undo window and keeps the issue gone until the log confirms it', async () => {
    const send = vi.spyOn(api, 'deleteIssue').mockResolvedValue()
    deleteIssue('ZIR-1')
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS - 1)
    expect(send).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(2)
    expect(send).toHaveBeenCalledWith('ZIR-1')
    expect(held()).toBe(false)
    receiveEvents([deleted])
    await vi.advanceTimersByTimeAsync(0)
    expect(held()).toBe(false)
    expect(useReplica.getState().overlays).toHaveLength(0)
  })
})

describe('projects', () => {
  const project = ev0('project.created', { id: 'p1', key: 'ZIR', name: 'Zirkular' }, 2)
  const gone = ev0('project.deleted', { id: 'p1', key: 'ZIR', name: 'Zirkular', issues: 1 }, 3)
  const shown = () => !!useReplica.getState().view.projects['p1']

  function ev0(kind: string, payload: object, seq: number): LogEvent {
    return { seq, at: seq * 1000, actor: 'u1', kind, issue_key: null, payload }
  }

  beforeEach(() => {
    vi.useFakeTimers()
    const base = applyEvents(EMPTY_REPLICA, [created, project])
    useReplica.setState({ base, view: base, overlays: [], phase: 'ready' })
    useSession.setState({ member: { id: 'u1' } as Member })
  })
  afterEach(() => vi.useRealTimers())

  it('deleting hides the project and its issues at once, and undo sends nothing', async () => {
    const send = vi.spyOn(api, 'deleteProject').mockResolvedValue()
    const pending = deleteProject('p1')!
    expect(shown()).toBe(false)
    expect(held()).toBe(false)
    pending.cancel()
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS * 2)
    expect(shown()).toBe(true)
    expect(held()).toBe(true)
    expect(send).not.toHaveBeenCalled()
  })

  it('sends the DELETE after the undo window and stays gone until the log confirms it', async () => {
    const send = vi.spyOn(api, 'deleteProject').mockResolvedValue()
    deleteProject('p1')
    await vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS + 1)
    expect(send).toHaveBeenCalledWith('p1')
    expect(shown()).toBe(false)
    receiveEvents([gone])
    await vi.advanceTimersByTimeAsync(0)
    expect(shown()).toBe(false)
    expect(useReplica.getState().overlays).toHaveLength(0)
  })

  it('renaming shows the new name at once and sends only a real change', async () => {
    const send = vi.spyOn(api, 'renameProject').mockResolvedValue({ events: [] })
    expect(await renameProject('p1', '  Zirkular ')).toBe(true)
    expect(send).not.toHaveBeenCalled()
    const done = renameProject('p1', 'Board')
    expect(useReplica.getState().view.projects['p1']!.name).toBe('Board')
    await done
    expect(send).toHaveBeenCalledWith('p1', 'Board')
  })
})
