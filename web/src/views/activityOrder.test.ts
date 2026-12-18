import { describe, expect, it } from 'vitest'
import type { LogEvent } from '../replica/types'
import type { ActivityItem } from './activity'
import { orderedActivity } from './activityOrder'

const comment = (at: number): ActivityItem => ({
  kind: 'comment',
  ev: { seq: at, at, actor: 'u1', kind: 'comment.created', issue_key: 'ZIR-1', payload: {} } as LogEvent,
})
const request = (at: number): ActivityItem => ({ kind: 'request', requestId: 'r1', ev: { seq: at, at, actor: 'u1', kind: 'request.created', issue_key: 'ZIR-1', payload: {} } as LogEvent })
const link = (at: number) => ({ from: 'ZIR-3', actor: 'u1', at, where: 'comment' as const })

describe('orderedActivity', () => {
  const kinds = (order: 'newest' | 'oldest') => orderedActivity([comment(10), request(90)], [link(50)], order).map((i) => i.kind)

  it('puts backlinks among the events at their time, oldest first', () => {
    expect(kinds('oldest')).toEqual(['comment', 'backlink', 'request'])
  })

  it('reverses the whole mix when newest comes first', () => {
    expect(kinds('newest')).toEqual(['request', 'backlink', 'comment'])
  })
})
