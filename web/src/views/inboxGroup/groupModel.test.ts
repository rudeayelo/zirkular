import { describe, expect, it } from 'vitest'
import type { AgentRequest, Block } from '../../replica/types'
import { acceptLabel, neighbour, nextOpenId, openLabel, pickAnswer, recommendedPicks, sharedApp } from './groupModel'

const question: Block[] = [{ type: 'free_text', id: 'free_text' }]
const req = (id: string, over: Partial<AgentRequest> = {}): AgentRequest => ({
  id,
  issue_key: 'ZIR-1',
  from: 'tenex',
  to: 'me',
  title: id,
  blocks: question,
  state: 'pending',
  answer: null,
  created_at: 1,
  ...over,
})
const choice = (id: string, recommended?: number, over: Partial<AgentRequest> = {}) =>
  req(id, {
    blocks: [{ type: 'choice', id: 'pick', options: ['One', 'Two', 'Three'].map((label, i) => ({ id: String(i + 1), label, recommended: i === recommended })) }],
    ...over,
  })
const approval = (id: string) => req(id, { blocks: [{ type: 'approval', id: 'approval' }] })
const done = (r: AgentRequest): AgentRequest => ({ ...r, state: 'answered' })

describe('recommendedPicks', () => {
  it('takes the recommended option of every open lone choice, and nothing else', () => {
    const withMore = choice('g', 0, { blocks: [...choice('g', 0).blocks, { type: 'free_text', id: 'why' }] })
    const rs = [choice('a', 1), choice('b'), req('c'), approval('d'), done(choice('e', 0)), choice('f', 2), withMore]
    expect(recommendedPicks(rs).map((p) => [p.request.id, p.option])).toEqual([
      ['a', '2'],
      ['f', '3'],
    ])
  })
  it('answers with the pick as the choice block’s typed value', () => {
    const [p] = recommendedPicks([choice('a', 1)])
    expect(pickAnswer(p!)).toEqual({ values: { pick: { type: 'choice', option: '2', label: 'Two' } } })
  })
})

describe('acceptLabel', () => {
  it('counts the picks', () => expect(acceptLabel(3)).toBe('Accept 3 recommended'))
  it('says the same for one', () => expect(acceptLabel(1)).toBe('Accept 1 recommended'))
})

describe('openLabel', () => {
  it('counts what is open', () => expect(openLabel([req('a'), done(req('b')), req('c')])).toBe('2 open'))
  it('says so when nothing is', () => expect(openLabel([done(req('a'))])).toBe('All answered'))
})

describe('nextOpenId', () => {
  const rs = [req('a'), done(req('b')), req('c'), req('d')]
  it('goes to the next open request after the one just answered', () => expect(nextOpenId(rs, 'a')).toBe('c'))
  it('wraps to the first open one', () => expect(nextOpenId(rs, 'd')).toBe('a'))
  it('skips the answered request itself even while it still reads as open', () => expect(nextOpenId([req('a'), req('b')], 'b')).toBe('a'))
  it('is null when nothing else is open', () => expect(nextOpenId([done(req('a')), req('b')], 'b')).toBeNull())
})

describe('neighbour', () => {
  const ids = ['a', 'b', 'c']
  it('steps down and up', () => {
    expect(neighbour(ids, 'a', 1)).toBe('b')
    expect(neighbour(ids, 'c', -1)).toBe('b')
  })
  it('is null at either end, so the caller can leave the group', () => {
    expect(neighbour(ids, 'c', 1)).toBeNull()
    expect(neighbour(ids, 'a', -1)).toBeNull()
  })
  it('starts at the nearest end when nothing is active', () => {
    expect(neighbour(ids, null, 1)).toBe('a')
    expect(neighbour(ids, null, -1)).toBe('c')
  })
})

describe('sharedApp', () => {
  const gh = { domain: 'github.com', name: 'GitHub' }
  it('is the app every open request names, and nothing when they differ or one has none', () => {
    expect(sharedApp([req('a', { app: gh }), req('b', { app: { ...gh } })])).toEqual(gh)
    expect(sharedApp([req('a', { app: gh }), req('b', { app: { domain: 'mail.google.com' } })])).toBeNull()
    expect(sharedApp([req('a', { app: gh }), req('b')])).toBeNull()
  })
  it('looks at the open requests only', () => {
    expect(sharedApp([req('a', { app: gh }), done(req('b', { app: { domain: 'mail.google.com' } }))])).toEqual(gh)
    expect(sharedApp([done(req('a', { app: gh }))])).toBeNull()
  })
})
