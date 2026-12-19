/** A nav item's tooltip while the sidebar is the icon rail, to the right of the icon; none while the label shows. */
export function railTip(rail: boolean, label: string, count = 0) {
  return rail ? { 'data-tip': count ? `${label} · ${count}` : label, 'data-tip-side': 'right' } : {}
}
