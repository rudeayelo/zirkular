import { describe, expect, it } from 'vitest'
import { keyboardInset } from './viewport'

describe('keyboardInset', () => {
  it('is zero when the visual viewport fills the window', () => {
    expect(keyboardInset(800, { height: 800, offsetTop: 0 })).toBe(0)
  })

  it('is the part of the window the keyboard covers', () => {
    expect(keyboardInset(800, { height: 480, offsetTop: 0 })).toBe(320)
  })

  it('leaves out what the browser scrolled the visual viewport down by', () => {
    expect(keyboardInset(800, { height: 480, offsetTop: 40 })).toBe(280)
  })

  it('is never negative (pinch zoom can make the visual viewport taller)', () => {
    expect(keyboardInset(800, { height: 820, offsetTop: 0 })).toBe(0)
  })
})
