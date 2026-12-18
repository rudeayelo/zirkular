import { describe, expect, it } from 'vitest'
import { between, rankFor } from './rank'
import type { Issue } from './types'

const issue = (key: string, rank: string) => ({ key, rank }) as Issue

describe('between', () => {
  it('goes before the first and after the last rank', () => {
    const middle = between(null, null)
    expect(between(null, middle) < middle).toBe(true)
    expect(between(middle, null) > middle).toBe(true)
  })

  it('finds room between ranks that are close', () => {
    const pairs: [string, string][] = [['V', 'W'], ['V', 'V1'], ['V', 'VV'], ['1', '2'], ['Vz', 'W'], ['zzz', 'zzzz1'], ['1', '10001']]
    for (const [lower, upper] of pairs) {
      const rank = between(lower, upper)
      expect(lower < rank && rank < upper, `${lower} < ${rank} < ${upper}`).toBe(true)
      expect(rank.endsWith('0')).toBe(false)
    }
  })

  it('keeps finding room when one gap is split again and again', () => {
    let lower = 'V'
    const upper = 'W'
    for (let k = 0; k < 40; k++) {
      const rank = between(lower, upper)
      expect(lower < rank && rank < upper).toBe(true)
      lower = rank
    }
  })
})

describe('rankFor', () => {
  const column = [issue('A', 'D'), issue('B', 'M'), issue('C', 'V')]

  it('puts an issue above the neighbor it is dropped before', () => {
    const rank = rankFor(column, { before: 'B' }, 'Z')!
    expect(rank > 'D' && rank < 'M').toBe(true)
  })

  it('puts an issue below the neighbor it is dropped after, also at the end', () => {
    expect(rankFor(column, { after: 'C' }, 'F')! > 'V').toBe(true)
    const rank = rankFor(column, { after: 'A' }, 'Z')!
    expect(rank > 'D' && rank < 'M').toBe(true)
  })

  it('goes first with no neighbor', () => {
    expect(rankFor(column, {}, 'Z')! < 'D').toBe(true)
  })

  it('stays between two neighbors that are not adjacent', () => {
    const rank = rankFor(column, { after: 'A', before: 'C' }, 'Z')!
    expect(rank > 'D' && rank < 'V').toBe(true)
  })

  it('is null when the issue already sits there', () => {
    expect(rankFor(column, { before: 'C', after: 'A' }, 'N')).toBeNull()
    expect(rankFor(column, { before: 'B' }, 'F')).toBeNull()
  })

  it('is null when a neighbor is not in the column', () => {
    expect(rankFor(column, { before: 'X' }, 'Z')).toBeNull()
  })
})
