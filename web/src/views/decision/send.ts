import { answerRequest, type Undoable } from '../../replica/actions'
import type { AgentRequest, AnswerDraft } from '../../replica/types'
import { showToast } from '../../ui/toast'
import { summarize } from './draft'

const TOAST_SUMMARY_MAX = 48

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

/**
 * Sends an answer now; the toast says what went and offers Undo. `quiet`: the form shows
 * the answer with its own Undo, so no toast.
 */
export function sendAnswer(r: AgentRequest, body: AnswerDraft, agent: string, opts?: { quiet?: boolean; undone?: () => void }): Undoable | null {
  const sent = answerRequest(r.id, body)
  if (!sent || opts?.quiet) return sent
  showToast(`Sent to ${agent}: ${clip(summarize(r, body), TOAST_SUMMARY_MAX)}`, 'check', () => {
    void sent.undo()
    opts?.undone?.()
  })
  return sent
}
