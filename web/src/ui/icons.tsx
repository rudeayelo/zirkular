import type { Status } from '../replica/types'
import { ICONS } from './icon-paths'

type IconProps = { name: string; size?: 'sm'; className?: string }

/** A Lucide icon. The markup is the prototype's own, static strings. */
export function Icon({ name, size, className }: IconProps) {
  return (
    <svg
      className={['i', size, className].filter(Boolean).join(' ')}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }}
    />
  )
}

export function Chevron({ open, small }: { open: boolean; small?: boolean }) {
  return <Icon name="chevron-right" size={small ? 'sm' : undefined} className={'chev' + (open ? ' open' : '')} />
}

/**
 * The Zirkular mark for tiles of up to 16 px: the paths of the small-size mark in Figma (node 4:45,
 * a 32 box, heavier than the flat mark), in the 25 box around them: the ring is 72.5 % of the box.
 * The same paths: desktop/ui/index.html, web/public/icons/icon.svg (the favicon) and android
 * res/drawable/ic_stat_zirkular.xml. Above 16 px the flat mark (node 4:24) is drawn instead:
 * docs/assets/logo-*.svg and android res/drawable/ic_mark.xml.
 */
export function Mark() {
  return (
    <svg viewBox="3.5 3.5 25 25" fill="currentColor" aria-hidden="true">
      <path d="M24.754 18.3457C24.3422 19.8823 23.5331 21.2834 22.4083 22.4082C21.2834 23.533 19.8823 24.3422 18.3458 24.7539C16.8092 25.1656 15.191 25.1656 13.6544 24.7539C12.1178 24.3422 10.7167 23.533 9.59186 22.4082L11.8292 20.1699C13.0109 21.2975 14.6662 22 16.5001 22C19.4121 22 21.8762 20.2322 22.7032 17.7959L24.754 18.3457Z" />
      <path d="M13.6543 7.24607C15.1909 6.83434 16.8091 6.83434 18.3457 7.24607C19.8823 7.65781 21.2834 8.46693 22.4082 9.59177L20.1699 11.8291C18.9882 10.702 17.3334 9.99998 15.5 9.99998C12.5882 9.99998 10.1231 11.7671 9.2959 14.2031L7.24609 13.6543C7.65783 12.1177 8.46696 10.7166 9.5918 9.59177C10.7166 8.46693 12.1177 7.65781 13.6543 7.24607Z" />
      <path d="M6.96414 24.257C6.96414 24.257 9.90661 20.2149 15.0607 15.0607C20.2149 9.9066 24.257 6.96413 24.257 6.96413L25.0669 7.7741C25.0669 7.7741 21.8044 12.0742 16.9393 16.9393C12.0742 21.8044 7.7741 25.0669 7.7741 25.0669L6.96414 24.257Z" />
    </svg>
  )
}

export const FALLBACK_GLYPH = 'star'

/** Agent avatars, on a 20 by 20 box. */
export const GLYPHS: Record<string, string> = {
  orbit:
    '<circle cx="10" cy="10" r="5.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="15.4" cy="4.8" r="2.1" fill="currentColor"/>',
  stack:
    '<rect x="3.5" y="4" width="13" height="2.8" rx="1.4" fill="currentColor"/><rect x="3.5" y="8.6" width="9.5" height="2.8" rx="1.4" fill="currentColor"/><rect x="3.5" y="13.2" width="6" height="2.8" rx="1.4" fill="currentColor"/>',
  grid: '<circle cx="5" cy="5" r="1.7" fill="currentColor"/><circle cx="10" cy="5" r="1.7" fill="currentColor"/><circle cx="15" cy="5" r="1.7" fill="currentColor"/><circle cx="5" cy="10" r="1.7" fill="currentColor"/><circle cx="10" cy="10" r="1.7" fill="currentColor"/><circle cx="5" cy="15" r="1.7" fill="currentColor"/>',
  star: '<path d="M10 2.8l1.7 5.5 5.5 1.7-5.5 1.7L10 17.2l-1.7-5.5L2.8 10l5.5-1.7z" fill="currentColor"/>',
}

const STATUS_SVG: Record<Status, string> = {
  backlog:
    '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#9b9ba4" stroke-width="1.5" stroke-dasharray="1.5 2.05"/>',
  todo: '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#8b8b94" stroke-width="1.5"/>',
  in_progress:
    '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#52525b" stroke-width="1.5"/><path d="M7 3.4A3.6 3.6 0 0 1 7 10.6Z" fill="#52525b"/>',
  waiting:
    '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#52525b" stroke-width="1.5"/><path d="M7 4v3.2l2 1.2" fill="none" stroke="#52525b" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  in_review:
    '<circle cx="7" cy="7" r="5.6" fill="none" stroke="#3f3f46" stroke-width="1.5"/><path d="M7 3.4A3.6 3.6 0 1 1 3.4 7H7Z" fill="#3f3f46"/>',
  done: '<circle cx="7" cy="7" r="6.3" fill="#27272a"/><path d="M4.4 7.2l1.8 1.8 3.5-3.7" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  canceled:
    '<circle cx="7" cy="7" r="6.3" fill="#a1a1aa"/><path d="M5 5l4 4M9 5l-4 4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>',
}

export function StatusIcon({ status }: { status: Status }) {
  return <svg className="st" viewBox="0 0 14 14" aria-hidden="true" dangerouslySetInnerHTML={{ __html: STATUS_SVG[status] }} />
}
