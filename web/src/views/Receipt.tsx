import { useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/icons'
import { reducedMotion } from '../ui/state'
import { useAgentNames } from './inboxGroup/shared'
import { RECEIPT_MS } from './inboxReceipt'

export const RECEIPT_FOLD_MS = 240

type ReceiptProps = {
  /** What was sent, in a few words. */
  summary: string
  /** The request, or the issue of a bundle. */
  title: string
  /** Who reads it. */
  askers: string[]
  /** More than one answer went out: a bundle. */
  many?: boolean
  /** The receipt sits above a bundle, whose column is a little narrower. */
  grp?: boolean
  onUndo: () => void
  /**
   * The last instant at which Undo takes the answer back with nothing written. Past it the receipt
   * says what went out but stops offering Undo: a click there could only reopen the request, which
   * its asker reads as an answer and then as its Undo.
   */
  undoUntil: number
  /** The receipt folded away by itself. */
  onGone: () => void
}

/**
 * One line above the request that came next: what you sent, who reads it, and Undo. It folds away
 * by itself after a few seconds; hovering it holds it.
 */
export function Receipt({ summary, title, askers, many, grp, undoUntil, onUndo, onGone }: ReceiptProps) {
  const names = useAgentNames(askers)
  const root = useRef<HTMLDivElement>(null)
  const left = useRef(RECEIPT_MS)
  const since = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const folding = useRef(false)
  const gone = useRef(onGone)
  gone.current = onGone
  // Undo goes away when the window closes, even if a hover or a focus is holding the receipt up.
  const [undoable, setUndoable] = useState(() => Date.now() < undoUntil)
  useEffect(() => {
    const left = undoUntil - Date.now()
    setUndoable(left > 0)
    if (left <= 0) return
    const t = setTimeout(() => setUndoable(false), left)
    return () => clearTimeout(t)
  }, [undoUntil])

  const fold = () => {
    folding.current = true
    const el = root.current
    if (!el || reducedMotion()) return gone.current()
    el.style.overflow = 'hidden'
    const anim = el.animate(
      [
        { height: el.offsetHeight + 'px', opacity: 1 },
        { height: '0px', opacity: 0, paddingTop: '0px' },
      ],
      { duration: RECEIPT_FOLD_MS, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
    )
    anim.onfinish = () => gone.current()
  }
  const start = () => {
    if (folding.current) return
    clearTimeout(timer.current)
    since.current = Date.now()
    timer.current = setTimeout(fold, left.current)
  }
  const hold = () => {
    if (folding.current) return
    clearTimeout(timer.current)
    left.current = Math.max(0, left.current - (Date.now() - since.current))
  }
  useEffect(() => {
    start()
    return () => clearTimeout(timer.current)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={'rq-receipt' + (grp ? ' grp' : '')} ref={root} role="status">
      <div className="rq-receipt-in" onMouseEnter={hold} onMouseLeave={start} onFocus={hold} onBlur={start}>
        <span className="rq-receipt-ck">
          <Icon name="check" size="sm" />
        </span>
        <span className="rq-receipt-a">{summary}</span>
        <span className="rq-receipt-q">
          {title} · {names} reads {many ? 'them' : 'it'} on its next sync
        </span>
        {/* Past the window the receipt keeps its room so the row does not jump under the cursor that
            was aiming at Undo: the space stays, the offer goes. */}
        <button className="rq-receipt-undo" onClick={onUndo} style={undoable ? undefined : { visibility: 'hidden' }}>
          Undo
        </button>
      </div>
    </div>
  )
}
