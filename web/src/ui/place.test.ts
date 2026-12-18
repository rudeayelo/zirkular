import { describe, expect, it } from 'vitest'
import { listHeightOnRow, popoverLeft } from './place'

const panel = { left: 250, right: 1434 }
const window = { left: 0, right: 1440 }

describe('popoverLeft', () => {
  it('hangs from the left edge of a trigger in the left half', () => {
    expect(popoverLeft({ left: 400, right: 480 }, 264, panel)).toBe(400)
  })

  it('hangs from the right edge of a trigger in the right half', () => {
    expect(popoverLeft({ left: 1263, right: 1332 }, 264, panel)).toBe(1068)
  })

  it('stays 8 px inside the panel even when the trigger is at its edge', () => {
    expect(popoverLeft({ left: 1380, right: 1432 }, 264, panel)).toBe(1162)
  })

  it('stays 8 px inside the left edge too', () => {
    expect(popoverLeft({ left: 252, right: 270 }, 264, panel)).toBe(258)
  })

  it('uses the window when the trigger is outside the panel', () => {
    expect(popoverLeft({ left: 10, right: 200 }, 264, window)).toBe(10)
  })
})

describe('listHeightOnRow', () => {
  const rows = [36, 68, 100, 132, 164, 196, 228, 260, 292, 324]

  it('cuts after the last row that fits whole', () => {
    expect(listHeightOnRow(rows, 300, 4)).toBe(296)
  })

  it('keeps the whole list when it fits', () => {
    expect(listHeightOnRow(rows.slice(0, 3), 300, 4)).toBeUndefined()
  })
})
