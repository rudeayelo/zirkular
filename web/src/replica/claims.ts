import { rel, relLong } from '../ui/time'
import type { Claim, Issue, Member } from './types'

/** A claim past its expiry counts as free: the server never sends an event for it. */
export const isStale = (c: Claim, now: number) => c.expires_at <= now

/** The claim that is in force now, if any. */
export const activeClaim = (i: Issue, now: number): Claim | null => (i.claim && !isStale(i.claim, now) ? i.claim : null)

/** `Tenex · PM chat · renewed 12m ago`: who, which chat, and how fresh. */
export function claimSummary(c: Claim, holder: Member | undefined, now: number): string {
  const parts = [holder?.short ?? 'someone']
  if (c.label) parts.push(c.label)
  parts.push(`renewed ${relLong(c.renewed_at, now)}`)
  return parts.join(' · ')
}

/** The tooltip on a claimed avatar: `Claimed by Tenex · PM chat · 2h`. */
export function claimTip(c: Claim, holder: Member | undefined, now: number): string {
  return ['Claimed by ' + (holder?.short ?? 'someone'), ...(c.label ? [c.label] : []), rel(c.renewed_at, now)].join(' · ')
}
