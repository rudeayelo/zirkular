import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { applyEvents } from '../replica/reducer'
import { EMPTY_REPLICA, type LogEvent, type Replica } from '../replica/types'

const event = (seq: number, kind: string, issueKey: string | null, payload: object): LogEvent => ({ seq, at: seq, actor: 'u1', kind, issue_key: issueKey, payload })

// The viewer's replica holds the shared issue only: a personal issue they cannot see never reached it.
const view: Replica = applyEvents(EMPTY_REPLICA, [
  event(1, 'project.created', null, { id: 'p1', key: 'SHR', name: 'Shared' }),
  event(2, 'issue.created', 'SHR-1', { project_id: 'p1', number: 1, epic_id: null, title: 'Open to all', description: '', status: 'todo', assignee_id: null, labels: [], rank: 'V1' }),
])

// A static render has no store subscription, so the hook reads the view above.
vi.mock('../replica/store', () => ({ useReplica: (select: (s: { view: Replica }) => unknown) => select({ view }) }))

const { IssueRef } = await import('./issue-ref')

const render = (key: string) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <IssueRef issueKey={key} />
    </MemoryRouter>,
  )

describe('a mention of an issue key in text', () => {
  it('links an issue the viewer can see', () => {
    expect(render('SHR-1')).toContain('href="/issue/SHR-1"')
  })

  it('stays plain text for an issue the viewer cannot see, so it names nothing', () => {
    expect(render('ANA-1')).toBe('ANA-1')
  })
})
