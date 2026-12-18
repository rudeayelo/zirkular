import { describe, expect, it } from 'vitest'
import { issueKeys } from './mentions'

describe('issueKeys', () => {
  it('finds each key once, in the order it is first written', () => {
    expect(issueKeys('After ZIR-2 and ZIR-10, then ZIR-2 again; also OPS-7.')).toEqual(['ZIR-2', 'ZIR-10', 'OPS-7'])
  })

  it('ignores a key glued to other letters, digits, dashes or underscores', () => {
    expect(issueKeys('XZIR-1x ZIR-1-2 _ZIR-3 ZIR-4_ a-ZIR-5 ZIR-6a')).toEqual([])
  })

  it('ignores a prefix that is too short or too long, or a dash without a number', () => {
    expect(issueKeys('Z-1 ABCDEFGHI-1 ZIR- ZIR-x')).toEqual([])
  })

  it('reads a key at the start and the end of the text and next to punctuation', () => {
    expect(issueKeys('ZIR-1, (ZIR-2) "ZIR-3"')).toEqual(['ZIR-1', 'ZIR-2', 'ZIR-3'])
  })
})
