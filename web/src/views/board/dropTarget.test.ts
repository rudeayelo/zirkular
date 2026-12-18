import { describe, expect, it } from 'vitest'
import { dropOnto, neighborsAt } from './dropTarget'

describe('neighborsAt', () => {
  const keys = ['A', 'B', 'C']

  it('puts the gap between two cards', () => {
    expect(neighborsAt(keys, 1)).toEqual({ before: 'B', after: 'A' })
  })

  it('has only an after neighbor at the end and only a before at the top', () => {
    expect(neighborsAt(keys, 3)).toEqual({ after: 'C' })
    expect(neighborsAt(keys, 0)).toEqual({ before: 'A' })
  })

  it('has none in an empty cell', () => {
    expect(neighborsAt([], 0)).toEqual({})
  })

  it('skips cards the server would refuse as neighbors', () => {
    expect(neighborsAt(keys, 1, (k) => k !== 'B' && k !== 'A')).toEqual({ before: 'C' })
    expect(neighborsAt(keys, 1, () => false)).toEqual({})
  })
})

describe('dropOnto', () => {
  it('reads the status and the lane fields off the cell', () => {
    expect(dropOnto({ status: 'todo', setField: 'epic_id', setValue: 'e1' }, { before: 'B' })).toEqual({
      status: 'todo',
      before: 'B',
      lane: { epic_id: 'e1' },
    })
  })

  it('reads an empty value as no epic or no assignee', () => {
    expect(dropOnto({ status: 'done', setField: 'assignee_id', setValue: '' }, {}).lane).toEqual({ assignee_id: null })
  })

  it('carries the project of a project lane, which has no field to set', () => {
    const drop = dropOnto({ status: 'todo', project: 'q' }, { after: 'A' })
    expect(drop).toEqual({ status: 'todo', after: 'A', project: 'q' })
  })

  it('has no lane when the cell does not split by anything', () => {
    expect(dropOnto({ status: 'todo' }, {}).lane).toBeUndefined()
  })
})
