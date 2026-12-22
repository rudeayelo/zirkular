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
 * The Zirkular mark: two arcs of a ring and a blade across it, the paths of the flat mark in Figma
 * (node 4:24, a 512 box). The view box is cut to 400 so the ring is as big in its slot as the
 * old mark's ring was. desktop/ui/index.html and docs/assets/logo-*.svg draw the same paths.
 */
export function Mark() {
  return (
    <svg viewBox="56 56 400 400" fill="currentColor" aria-hidden="true">
      <path d="M396.06 293.528C389.472 318.114 376.528 340.532 358.53 358.53C340.532 376.528 318.114 389.472 293.528 396.06C268.943 402.647 243.056 402.647 218.471 396.06C193.885 389.472 171.467 376.528 153.47 358.53L171.797 340.202C194.378 362.299 225.779 376 260.5 376C317.285 376 365.188 339.357 380.151 289.266L396.06 293.528Z" />
      <path d="M218.472 115.941C243.057 109.353 268.943 109.353 293.528 115.941C318.114 122.528 340.532 135.471 358.53 153.469L340.201 171.797C317.62 149.701 286.221 136 251.5 136C194.716 136 146.812 172.642 131.848 222.733L115.94 218.471C122.528 193.886 135.472 171.467 153.47 153.469C171.468 135.471 193.886 122.528 218.472 115.941Z" />
      <path d="M113.76 390.445C113.76 390.445 164.135 329.067 246.601 246.601C329.067 164.135 390.445 113.76 390.445 113.76L398.55 121.865C398.55 121.865 343.241 187.557 265.399 265.399C187.557 343.241 121.865 398.55 121.865 398.55L113.76 390.445Z" />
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
