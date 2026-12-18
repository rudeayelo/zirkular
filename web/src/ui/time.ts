import { useSyncExternalStore } from 'react'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY
const TICK_MS = MINUTE

/** Compact age: now, 5m, 3h, 2d, 1w. */
export function rel(at: number, now = Date.now()): string {
  const ms = Math.max(0, now - at)
  if (ms < MINUTE) return 'now'
  if (ms < HOUR) return Math.round(ms / MINUTE) + 'm'
  if (ms < DAY) return Math.floor(ms / HOUR) + 'h'
  if (ms < WEEK) return Math.floor(ms / DAY) + 'd'
  return Math.floor(ms / WEEK) + 'w'
}

export function relLong(at: number, now = Date.now()): string {
  return rel(at, now) === 'now' ? 'just now' : rel(at, now) + ' ago'
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`

/** How long until something lapses: in 7 days, in 3 hours, in 10 minutes. */
export function expiresIn(at: number, now = Date.now()): string {
  const ms = at - now
  if (ms <= 0) return 'now'
  if (ms < MINUTE) return 'in under a minute'
  if (ms < HOUR) return 'in ' + plural(Math.floor(ms / MINUTE), 'minute')
  if (ms < DAY) return 'in ' + plural(Math.floor(ms / HOUR), 'hour')
  return 'in ' + plural(Math.round(ms / DAY), 'day')
}

/** The full timestamp for a tooltip: Mon, 5 Jan 2026, 14:03. */
export function abs(at: number): string {
  const d = new Date(at)
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  return day + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

let clock = Date.now()
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined

/** One shared timer for every age label on the page: it runs while something listens. */
export function subscribeClock(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    clock = Date.now()
    timer = setInterval(() => {
      clock = Date.now()
      listeners.forEach((l) => l())
    }, TICK_MS)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) clearInterval(timer)
  }
}

/** Re-renders the caller once a minute so ages stay true. */
export function useNow(): number {
  return useSyncExternalStore(subscribeClock, () => clock)
}
