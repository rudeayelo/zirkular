import { describe, expect, it } from 'vitest'
import type { Issue, LogEvent } from '../../replica/types'
import { backlinksTo, withBacklinks } from './backlinks'

const issue = (key: string, description = '', over: Partial<Issue> = {}): Issue =>
  ({ key, title: key, description, creator_id: 'u1', updated_at: 100, created_at: 1, ...over }) as Issue
const comment = (at: number, body: string, actor = 'u2'): LogEvent => ({
  seq: at,
  at,
  actor,
  kind: 'comment.created',
  issue_key: 'ZIR-9',
  payload: { id: `c${at}`, body },
})

describe('backlinksTo', () => {
  it('finds descriptions and comments of other issues that name the key', () => {
    const view = {
      issues: { 'ZIR-1': issue('ZIR-1'), 'ZIR-30': issue('ZIR-30', 'Follow-up of ZIR-1.'), 'ZIR-9': issue('ZIR-9') },
      history: { 'ZIR-9': [comment(50, 'Blocked on ZIR-1 until Friday')] },
    }
    expect(backlinksTo(view, 'ZIR-1')).toEqual([
      { from: 'ZIR-9', actor: 'u2', at: 50, where: 'comment' },
      { from: 'ZIR-30', actor: 'u1', at: 100, where: 'description' },
    ])
  })

  it('does not count the issue itself, a longer key, or a key inside a word', () => {
    const view = {
      issues: { 'ZIR-1': issue('ZIR-1', 'About ZIR-1'), 'ZIR-2': issue('ZIR-2', 'ZIR-12 and XZIR-1 and ZIR-1x') },
      history: {},
    }
    expect(backlinksTo(view, 'ZIR-1')).toEqual([])
  })

  it('counts an issue once per place, however often the key is written there', () => {
    const view = { issues: { 'ZIR-2': issue('ZIR-2', 'ZIR-1 and again ZIR-1') }, history: {} }
    expect(backlinksTo(view, 'ZIR-1')).toHaveLength(1)
  })
})

describe('withBacklinks', () => {
  it('puts each backlink among the events at the time it happened', () => {
    const items = [
      { kind: 'comment' as const, ev: comment(10, 'a') },
      { kind: 'comment' as const, ev: comment(90, 'b') },
    ]
    const merged = withBacklinks(items, [{ from: 'ZIR-3', actor: 'u1', at: 50, where: 'comment' }])
    expect(merged.map((i) => i.kind)).toEqual(['comment', 'backlink', 'comment'])
  })
})
