/**
 * Fractional ranks, the client side of `src/rank.rs`: a rank is a base-62
 * fraction written with digits in ASCII order, so ranks sort by plain string
 * comparison and there is always room between two of them. The client uses
 * this only to show a drop at once; the log's `issue.ranked` replaces it.
 */
import type { Issue } from './types'

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const BASE = DIGITS.length
const ZERO = DIGITS[0]!

const valueOf = (digit: string) => Math.max(0, DIGITS.indexOf(digit))

/** A rank strictly between `lower` and `upper`; `null` means no bound on that side. */
export function between(lower: string | null, upper: string | null): string {
  if (lower !== null && upper !== null && lower >= upper) throw new Error('the lower rank must sort before the upper one')
  return midpoint(lower ?? '', upper)
}

function midpoint(lower: string, upper: string | null): string {
  if (upper !== null) {
    let shared = 0
    while (shared < upper.length && (lower[shared] ?? ZERO) === upper[shared]) shared++
    if (shared > 0) return upper.slice(0, shared) + midpoint(lower.slice(shared), upper.slice(shared))
  }
  const low = lower ? valueOf(lower[0]!) : 0
  const high = upper ? valueOf(upper[0]!) : BASE
  if (high - low > 1) return DIGITS[Math.ceil((low + high) / 2)]!
  // The digits are adjacent and `upper` goes on: its first digit alone sits between.
  if (upper !== null && upper.length > 1) return upper[0]!
  return DIGITS[low]! + midpoint(lower.slice(1), null)
}

export type Placement = { before?: string; after?: string }

/**
 * Where a move lands in a column (its issues without the moving one, top to
 * bottom), read the way the server reads `before` and `after`: `before` is the
 * neighbor it lands directly above, `after` the one directly below it.
 * `null` when a neighbor is not in the column.
 */
export function slotRange(column: Issue[], at: Placement): { lower: number; upper: number } | null {
  const position = (key: string) => column.findIndex((i) => i.key === key)
  const above = at.after === undefined ? -1 : position(at.after)
  const below = at.before === undefined ? column.length : position(at.before)
  if ((at.after !== undefined && above < 0) || (at.before !== undefined && below < 0)) return null
  if (at.before !== undefined && at.after !== undefined) return above < below ? { lower: above + 1, upper: below } : null
  if (at.before !== undefined) return { lower: below, upper: below }
  if (at.after !== undefined) return { lower: above + 1, upper: above + 1 }
  return { lower: 0, upper: 0 }
}

/**
 * The rank an issue needs to land at `at` in `column`, or `null` when it
 * already sits there (`own` is its rank when it is in this column already).
 */
export function rankFor(column: Issue[], at: Placement, own: string | null): string | null {
  const range = slotRange(column, at)
  if (!range) return null
  const lowerRank = range.lower > 0 ? column[range.lower - 1]!.rank : null
  const upperRank = range.upper < column.length ? column[range.upper]!.rank : null
  if (own !== null && (lowerRank === null || lowerRank < own) && (upperRank === null || own < upperRank)) return null
  return between(lowerRank, upperRank)
}
