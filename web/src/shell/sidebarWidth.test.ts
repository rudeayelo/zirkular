import { describe, expect, it } from 'vitest'
import { parseSidebarWidth, sidebarAt } from './sidebarWidth'

describe('dragging the sidebar edge', () => {
  it('follows the pointer between the minimum and the maximum width', () => {
    expect(sidebarAt(320, 244)).toEqual({ rail: false, width: 320 })
    expect(sidebarAt(200, 244)).toEqual({ rail: false, width: 200 })
    expect(sidebarAt(360, 244)).toEqual({ rail: false, width: 360 })
  })

  it('stops at the minimum and the maximum while the pointer goes on', () => {
    expect(sidebarAt(151, 244)).toEqual({ rail: false, width: 200 })
    expect(sidebarAt(900, 244)).toEqual({ rail: false, width: 360 })
  })

  it('snaps to the rail below the snap line and keeps the width it had', () => {
    expect(sidebarAt(149, 300)).toEqual({ rail: true, width: 300 })
    expect(sidebarAt(0, 300)).toEqual({ rail: true, width: 300 })
  })

  it('opens the rail again at the width asked for, clamped', () => {
    expect(sidebarAt(280, 300).rail).toBe(false)
    expect(sidebarAt(150, 300)).toEqual({ rail: false, width: 200 })
  })
})

describe('the stored sidebar width', () => {
  it('is used when it is a width the sidebar can have', () => {
    expect(parseSidebarWidth('300')).toBe(300)
  })

  it('is clamped when the range changed since it was stored', () => {
    expect(parseSidebarWidth('90')).toBe(200)
    expect(parseSidebarWidth('4000')).toBe(360)
  })

  it('falls back to the default when there is nothing usable', () => {
    expect(parseSidebarWidth(null)).toBe(244)
    expect(parseSidebarWidth('wide')).toBe(244)
    expect(parseSidebarWidth('')).toBe(244)
  })
})
