import { describe, expect, it } from 'vitest'
import type { AgentRequest, Block } from '../../replica/types'
import { ordered, sendsOnPick } from './blocks'

const opt = (id: string, recommended = false) => ({ id, label: id, recommended })
const req = (blocks: Block[]): AgentRequest => ({ id: 'r', issue_key: 'ZIR-1', from: 'a', to: 'me', title: 't', blocks, state: 'pending', answer: null, created_at: 1 })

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
