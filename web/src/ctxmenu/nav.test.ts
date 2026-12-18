import { describe, expect, it } from 'vitest'
import { stepActive } from './nav'

const rows = (...disabled: boolean[]) => disabled.map((d) => ({ disabled: d }))

describe('stepActive', () => {
  it('moves down and up one row', () => {
    expect(stepActive(rows(false, false, false), 0, 1)).toBe(1)
    expect(stepActive(rows(false, false, false), 2, -1)).toBe(1)
  })

  it('wraps around at both ends', () => {
    expect(stepActive(rows(false, false, false), 2, 1)).toBe(0)
    expect(stepActive(rows(false, false, false), 0, -1)).toBe(2)
  })

  it('starts at the first row going down and the last going up when nothing is active', () => {
    expect(stepActive(rows(false, false, false), -1, 1)).toBe(0)
    expect(stepActive(rows(false, false, false), -1, -1)).toBe(2)
  })

  it('skips rows that cannot be picked', () => {
    expect(stepActive(rows(false, true, true, false), 0, 1)).toBe(3)
    expect(stepActive(rows(true, false), 1, 1)).toBe(1)
  })

  it('stays put when no row can be picked', () => {
    expect(stepActive(rows(true, true), 0, 1)).toBe(0)
    expect(stepActive([], -1, 1)).toBe(-1)
  })
})
