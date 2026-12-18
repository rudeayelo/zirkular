import { useLayoutEffect, useRef, useState } from 'react'
import { addComment } from '../replica/actions'
import { useReplica } from '../replica/store'
import { mentionItems } from '../shell/issueMenus'
import { closeMenu, menuIsOpen, openMenu, setMenuQuery } from '../ui/menu'
import { insertMention, mentionAt, storeMentions } from './mentions'

/** Comment box with `@` autocomplete. What is stored holds `@{id}`; what is typed holds `@Short`. */
export function Composer({ issueKey }: { issueKey: string }) {
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  const latest = useRef({ text })
  latest.current = { text }
  const nextCaret = useRef<number | null>(null)

  // The caret goes after an inserted mention before the next key can land.
  useLayoutEffect(() => {
    if (nextCaret.current === null || !ref.current) return
    ref.current.focus()
    ref.current.setSelectionRange(nextCaret.current, nextCaret.current)
    nextCaret.current = null
  }, [text])

  const send = () => {
    const body = latest.current.text.trim()
    if (!body) return
    const members = Object.values(useReplica.getState().view.members)
    setText('')
    closeMenu()
    void addComment(issueKey, storeMentions(body, members))
  }

  const track = (value: string, caret: number) => {
    const at = mentionAt(value, caret)
    if (!at) {
      if (menuIsOpen('mention')) closeMenu()
      return
    }
    if (!menuIsOpen('mention') && ref.current) {
      openMenu(ref.current, {
        sig: 'mention',
        kind: 'mention',
        title: 'Mention',
        items: mentionItems(useReplica.getState().view),
        selected: () => [],
        search: false,
        onPick: (id) => {
          const el = ref.current
          const m = useReplica.getState().view.members[id]
          if (!el || !m) return
          const now = mentionAt(el.value, el.selectionStart)
          if (!now) return
          const next = insertMention(el.value, now.start, el.selectionStart, m.short)
          nextCaret.current = next.caret
          setText(next.text)
        },
      })
    }
    setMenuQuery(at.query)
  }

  return (
    <div className="composer">
      <textarea
        id="comment"
        ref={ref}
        rows={2}
        placeholder="Leave a comment. Type @ to mention someone."
        aria-label="Comment"
        value={text}
        onChange={(e) => {
          setText(e.target.value)
          track(e.target.value, e.target.selectionStart)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            send()
          }
        }}
        onClick={(e) => track(e.currentTarget.value, e.currentTarget.selectionStart)}
      />
      <div className="row-end">
        <span className="hint">
          <kbd>@</kbd> mention <kbd>⌘</kbd>
          <kbd>↵</kbd> send
        </span>
        <button className="btn primary" id="comment-btn" disabled={!text.trim()} onClick={send}>
          Comment
        </button>
      </div>
    </div>
  )
}
