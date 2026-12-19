/**
 * Pinch-zoom and pan of a picture or demo in the phone viewer. The content fills a box of w×h at
 * scale 1; a view moves it by x, y and scales it from its top-left corner.
 */
export type View = { scale: number; x: number; y: number }
export type Box = { w: number; h: number }

export const FIT: View = { scale: 1, x: 0, y: 0 }
export const MAX_ZOOM = 4
const TAP_ZOOM = 2.5

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** No smaller than the fit, no larger than MAX_ZOOM, and no edge of the content pulled inside the box. */
export function clampView(v: View, box: Box): View {
  const scale = clamp(v.scale, 1, MAX_ZOOM)
  return { scale, x: clamp(v.x, box.w - box.w * scale, 0) || 0, y: clamp(v.y, box.h - box.h * scale, 0) || 0 }
}

/** Scales by `factor` round (cx, cy), the point between the fingers, which stays where it was. */
export function zoomAt(v: View, factor: number, cx: number, cy: number, box: Box): View {
  const scale = clamp(v.scale * factor, 1, MAX_ZOOM)
  const k = scale / v.scale
  return clampView({ scale, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k }, box)
}

export const panBy = (v: View, dx: number, dy: number, box: Box): View => clampView({ ...v, x: v.x + dx, y: v.y + dy }, box)

/** A double tap: in where it landed, or back to the fit. */
export const toggleZoom = (v: View, cx: number, cy: number, box: Box): View => (v.scale > 1 ? FIT : zoomAt(v, TAP_ZOOM, cx, cy, box))
