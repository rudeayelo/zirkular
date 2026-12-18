import { describe, expect, it } from 'vitest'
import { headingForSubmenu } from './safeTriangle'

const sub = { left: 300, right: 560, top: 100, bottom: 400 }

describe('headingForSubmenu', () => {
  it('is true when the pointer moves from a trigger toward the submenu, across the rows between', () => {
    // Left the trigger at (280, 120), now over a row below it, but only a little to the right and down.
    expect(headingForSubmenu({ x: 280, y: 120 }, { x: 292, y: 150 }, sub, 'right')).toBe(true)
  })

  it('is false when the pointer moves straight down the menu', () => {
    expect(headingForSubmenu({ x: 150, y: 120 }, { x: 150, y: 200 }, sub, 'right')).toBe(false)
  })

  it('is false when the pointer moves away from the submenu', () => {
    expect(headingForSubmenu({ x: 280, y: 120 }, { x: 200, y: 130 }, sub, 'right')).toBe(false)
  })

  it('works for a submenu opened to the left', () => {
    const left = { left: 0, right: 100, top: 100, bottom: 400 }
    expect(headingForSubmenu({ x: 120, y: 120 }, { x: 108, y: 150 }, left, 'left')).toBe(true)
    expect(headingForSubmenu({ x: 120, y: 120 }, { x: 160, y: 130 }, left, 'left')).toBe(false)
  })

  it('is false without a previous pointer position', () => {
    expect(headingForSubmenu(null, { x: 292, y: 150 }, sub, 'right')).toBe(false)
  })
})
