import type { AgentRequest, AnswerDraft, App } from '../../replica/types'
import { answerBlocks, sendsOnPick } from '../decision/blocks'

export const isOpen = (r: AgentRequest) => r.state === 'pending'
export const openOf = (rs: AgentRequest[]) => rs.filter(isOpen)

/** The app every open request is about, when they all name the same one. */
export function sharedApp(rs: AgentRequest[]): App | null {
  const open = openOf(rs)
  const first = open[0]?.app
  if (!first || !open.every((r) => r.app?.domain === first.domain)) return null
  return first
}

/** What the pips line says: how many are still open. */
export const openLabel = (rs: AgentRequest[]) => {
  const n = openOf(rs).length
  return n ? `${n} open` : 'All answered'
}

export type Pick = { request: AgentRequest; /** The choice block. */ block: string; option: string; label: string }

/** The open lone choices that come with a recommendation: each sends on its pick, so "accept" can send it. */
export function recommendedPicks(rs: AgentRequest[]): Pick[] {
  return openOf(rs).flatMap((request) => {
    const b = answerBlocks(request)[0]
    if (!sendsOnPick(request) || b?.type !== 'choice') return []
    const o = b.options.find((x) => x.recommended)
    return o ? [{ request, block: b.id, option: o.id, label: o.label }] : []
  })
}

/** The answer that accepts a pick, as the server records it. */
export const pickAnswer = (p: Pick): AnswerDraft => ({ values: { [p.block]: { type: 'choice', option: p.option, label: p.label } } })

export const acceptLabel = (n: number) => `Accept ${n} recommended`

/** The next open request after `fromId`, wrapping round. `fromId` itself is skipped, answered yet or not. */
export function nextOpenId(rs: AgentRequest[], fromId: string): string | null {
  const at = rs.findIndex((r) => r.id === fromId)
  const after = [...rs.slice(at + 1), ...rs.slice(0, Math.max(at, 0))]
  return after.find((r) => r.id !== fromId && isOpen(r))?.id ?? null
}

/** The id next to `id` in the given direction, or null past either end (or with nothing to step from, the nearest end). */
export function neighbour(ids: string[], id: string | null, dir: 1 | -1): string | null {
  const at = id === null ? -1 : ids.indexOf(id)
  if (at < 0) return (dir === 1 ? ids[0] : ids[ids.length - 1]) ?? null
  return ids[at + dir] ?? null
}
