import { describe, expect, it } from 'vitest'
import { clampView, FIT, MAX_ZOOM, panBy, toggleZoom, zoomAt, type View } from './zoom'

const BOX = { w: 400, h: 300 }
/** The point of the content shown at (x, y) of the box. */
const under = (v: View, x: number, y: number) => [(x - v.x) / v.scale, (y - v.y) / v.scale]

describe('zoomAt', () => {
  it('keeps the point between the fingers where it was', () => {
    const v = zoomAt(FIT, 2, 100, 50, BOX)
    expect(v.scale).toBe(2)
    expect(under(v, 100, 50)).toEqual([100, 50])
    const w = zoomAt(v, 1.5, 300, 200, BOX)
    expect(under(w, 300, 200)).toEqual(under(v, 300, 200))
  })
  it('never shrinks below the fit or grows past the most zoom', () => {
    expect(zoomAt(FIT, 0.5, 200, 150, BOX)).toEqual(FIT)
    expect(zoomAt(FIT, 99, 200, 150, BOX).scale).toBe(MAX_ZOOM)
  })
})

describe('panBy', () => {
  it('moves a zoomed view, but never past an edge of the content', () => {
    const v = zoomAt(FIT, 2, 0, 0, BOX)
    expect(panBy(v, -50, -40, BOX)).toEqual({ scale: 2, x: -50, y: -40 })
    expect(panBy(v, 30, 30, BOX)).toEqual({ scale: 2, x: 0, y: 0 })
    expect(panBy(v, -999, -999, BOX)).toEqual({ scale: 2, x: -400, y: -300 })
  })
  it('does not move the fitted view', () => expect(panBy(FIT, 40, 40, BOX)).toEqual(FIT))
})

describe('toggleZoom', () => {
  it('zooms in where you tapped, and back to the fit from any zoom', () => {
    const v = toggleZoom(FIT, 100, 100, BOX)
    expect(v.scale).toBeGreaterThan(1)
    expect(under(v, 100, 100)).toEqual([100, 100])
    expect(toggleZoom(v, 0, 0, BOX)).toEqual(FIT)
  })
})

describe('clampView', () => {
  it('pulls a view back inside the content', () => {
    expect(clampView({ scale: 0.5, x: 10, y: 10 }, BOX)).toEqual(FIT)
  })
})
