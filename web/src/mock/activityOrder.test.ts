import { describe, expect, it } from 'vitest'
import type { LogEvent } from '../replica/types'
import type { ActivityItem } from '../views/activity'
import { orderedActivity } from './activityOrder'

const comment = (at: number): ActivityItem => ({
  kind: 'comment',
  ev: { seq: at, at, actor: 'u1', kind: 'comment.created', issue_key: 'ZIR-1', payload: {} } as LogEvent,
})
const link = (at: number) => ({ from: 'ZIR-3', actor: 'u1', at, where: 'comment' as const })
const note = (at: number) => ({ id: `n${at}`, issue: 'ZIR-1', at, actor: 'u1', verb: 'linked' as const, label: 'o/r #1', url: 'u' })

describe('orderedActivity', () => {
  const args: [ActivityItem[], ReturnType<typeof link>[], ReturnType<typeof note>[]] = [[comment(10), comment(90)], [link(50)], [note(70), note(5)]]
  const kinds = (order: 'newest' | 'oldest') => orderedActivity(...args, order).map((i) => i.kind)

  it('puts backlinks and PR lines among the events at their time, oldest first', () => {
    expect(kinds('oldest')).toEqual(['pr', 'comment', 'backlink', 'pr', 'comment'])
  })

  it('reverses the whole mix when newest comes first', () => {
    expect(kinds('newest')).toEqual(['comment', 'pr', 'backlink', 'comment', 'pr'])
  })
})
