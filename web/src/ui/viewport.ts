type Visual = Pick<VisualViewport, 'height' | 'offsetTop'>

/** How far up the on-screen keyboard pushes the bottom of what the user sees, in px. */
export function keyboardInset(innerHeight: number, vv: Visual): number {
  return Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))
}

/** Keeps `--kb` (keyboard inset) and `--vvh` (visible height) on `el` current. Returns the cleanup. */
export function trackKeyboard(el: HTMLElement): () => void {
  const vv = window.visualViewport
  if (!vv) return () => {}
  const fit = () => {
    el.style.setProperty('--kb', keyboardInset(window.innerHeight, vv) + 'px')
    el.style.setProperty('--vvh', vv.height + 'px')
  }
  fit()
  vv.addEventListener('resize', fit)
  vv.addEventListener('scroll', fit)
  return () => {
    vv.removeEventListener('resize', fit)
    vv.removeEventListener('scroll', fit)
  }
}
