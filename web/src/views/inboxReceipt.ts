import { UNDO_WINDOW_MS, type Undoable } from '../replica/actions'
import type { AgentRequest, AnswerDraft } from '../replica/types'
import { summarize } from './decision/draft'
import type { InboxEntry } from './requestGroups'

/**
 * How long the receipt of an answer stays above the next request: the length of the Undo window, so
 * the two cannot drift apart. The receipt mounts a moment after the answer, so this is its own clock
 * for the confirmation it gives; the Undo it carries ends with the window itself (`undoableUntil`).
 */
export const RECEIPT_MS = UNDO_WINDOW_MS

/**
 * The entry that opens after `closedId` leaves the pending list: the one that took its place,
 * else the one before it, else none.
 */
export function nextEntryId(pending: InboxEntry[], closedId: string): string | null {
  const at = pending.findIndex((e) => e.id === closedId)
  const left = pending.filter((e) => e.id !== closedId)
  return (left[at < 0 ? 0 : at] ?? left[at - 1])?.id ?? null
}

/** An answer that closed an item, with the handle its write came back with. */
export type SentAnswer = { id: string; handle: Undoable; at: number }

/**
 * The last instant at which every answer on a receipt can still be taken back with nothing written.
 * Past it the receipt still says what went out, but it stops offering Undo: an Undo there could only
 * reopen the request, which the asker reads as an answer and its Undo. A bundle stops at its oldest
 * answer, because all of them go away together or not at all.
 */
export const undoableUntil = (answers: SentAnswer[]) => Math.min(...answers.map((a) => a.at)) + UNDO_WINDOW_MS

/**
 * Takes back every answer that closed an item. Inside the Undo window the answer's own handle
 * undoes it; after it, the request is reopened, which the server allows for longer.
 */
export function takeBack(answers: SentAnswer[], now: number, reopen: (id: string) => Promise<boolean>): Promise<boolean[]> {
  return Promise.all(answers.map((a) => (now - a.at < UNDO_WINDOW_MS ? a.handle.undo() : reopen(a.id))))
}

/** What an answer says on the receipt: its first line. */
export const answerLine = (r: AgentRequest, a: AnswerDraft) => summarize(r, a).split('\n')[0] || 'Answered'
