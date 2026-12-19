import { describe, expect, it } from 'vitest'
import type { AgentRequest, Block } from '../../replica/types'
import { keyTarget, keyedBlocks, ordered, sendsOnPick } from './blocks'

const opt = (id: string, recommended = false) => ({ id, label: id, recommended })
const req = (blocks: Block[]): AgentRequest => ({ id: 'r', issue_key: 'ZIR-1', from: 'a', to: 'me', title: 't', blocks, state: 'pending', answer: null, created_at: 1 })
const choice = (id: string): Block => ({ type: 'choice', id, options: [opt('A'), opt('B')] })

describe('ordered', () => {
  it('puts the recommended option first and keeps the rest in order', () => {
    expect(ordered([opt('A'), opt('B'), opt('C', true), opt('D')]).map((o) => o.id)).toEqual(['C', 'A', 'B', 'D'])
  })
  it('keeps the order when nothing is recommended', () => {
    expect(ordered([opt('A'), opt('B')]).map((o) => o.id)).toEqual(['A', 'B'])
  })
})

describe('sendsOnPick', () => {
  const choice: Block = { type: 'choice', id: 'choice', options: [opt('A'), opt('B')] }
  it('is true for a lone choice, whatever the request shows', () => {
    expect(sendsOnPick(req([{ type: 'text', text: 'Which?' }, choice]))).toBe(true)
  })
  it('is false once there is a second answer block, or another kind of answer', () => {
    expect(sendsOnPick(req([choice, { type: 'free_text', id: 'why' }]))).toBe(false)
    expect(sendsOnPick(req([{ type: 'multi', id: 'multi', options: [opt('A'), opt('B')] }]))).toBe(false)
  })
})

describe('keyedBlocks', () => {
  it('is every block with options, in the order the agent gave them', () => {
    expect(keyedBlocks(req([choice('one'), { type: 'text', text: 'and' }, { type: 'multi', id: 'two', options: [opt('A')] }])).map((b) => b.id)).toEqual(['one', 'two'])
  })
  it('is empty when nothing takes 1–9', () => {
    expect(keyedBlocks(req([{ type: 'free_text', id: 'why' }]))).toEqual([])
  })
})

describe('keyTarget', () => {
  const two = req([choice('one'), { type: 'text', text: 'and then' }, choice('two')])
  it('writes in the block touched last: a pick, the focus, the mouse over it', () => {
    expect(keyTarget(two, 'two', ['two'])?.id).toBe('two')
    expect(keyTarget(two, 'one', ['two'])?.id).toBe('one')
  })
  it('the first question answered, a key pressed on the second one writes in the second', () => {
    // The reported bug: with two questions in one request, 1–9 wrote in the first and wiped its answer.
    expect(keyTarget(two, 'two', ['two'])?.id).toBe('two')
  })
  it('a touched block that takes no keys leaves the target where it was', () => {
    expect(keyTarget(two, 'why', ['two'])?.id).toBe('two')
  })
  it('with nothing touched, the first still missing a value', () => {
    expect(keyTarget(two, null, ['one', 'two'])?.id).toBe('one')
    expect(keyTarget(two, null, ['two'])?.id).toBe('two')
  })
  it('with every block answered, the first with options', () => {
    expect(keyTarget(two, null, [])?.id).toBe('one')
  })
  it('is undefined when the request has no options', () => {
    expect(keyTarget(req([{ type: 'free_text', id: 'why' }]), null, ['why'])).toBeUndefined()
  })
  it('the touched block wins even alone', () => {
    expect(keyTarget(req([choice('one')]), 'one', ['one'])?.id).toBe('one')
  })
})
