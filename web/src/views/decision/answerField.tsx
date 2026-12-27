import { EditorContent, type Editor } from '@tiptap/react'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { TableTools } from '../../editor/TableTools'
import { sentMarkdown, setMarkdown, useRichEditor } from '../../editor/useRichEditor'

/** What W puts the caret in. */
export type Focusable = { focus: () => void }

const LINE_BREAK = 'hardBreak'

/** The Markdown of what is written, or nothing: an emptied list would otherwise go as its bare marker. */
export function writtenMarkdown(editor: Editor): string {
  let words = false
  editor.state.doc.descendants((node) => {
    if (words) return false
    if (node.isText ? node.text?.trim() : node.isInline && node.isLeaf && node.type.name !== LINE_BREAK) words = true
  })
  return words ? sentMarkdown(editor) : ''
}

/**
 * An answer written in the app's editor, inside the box of a field: Markdown in, Markdown out, with no `@` menu and no
 * files. The request's keys send it, so ⌘↵ here does nothing of its own. A `value` from elsewhere (Undo, an answer
 * that did not go) replaces what the editor shows.
 */
export function AnswerField({
  value,
  onChange,
  label,
  placeholder,
  big,
  focusRef,
}: {
  value: string
  onChange: (markdown: string) => void
  label: string
  placeholder: string
  big?: boolean
  focusRef?: RefObject<Focusable | null>
}) {
  const shown = useRef(value)
  const editor = useRichEditor({
    content: value,
    label,
    placeholder,
    mentions: false,
    onSubmit: () => {},
    onChange: (_, ed) => {
      shown.current = writtenMarkdown(ed)
      onChange(shown.current)
    },
  })
  useEffect(() => {
    if (!editor || editor.isDestroyed || value === shown.current) return
    shown.current = value
    setMarkdown(editor, value, { undoable: false })
  }, [editor, value])
  // On every render: two fields share the ref while the viewer is open, and the one that stays takes it back.
  useLayoutEffect(() => {
    if (!focusRef) return
    focusRef.current = editor ? { focus: () => editor.commands.focus('end') } : null
    return () => void (focusRef.current = null)
  })
  return (
    <>
      <EditorContent editor={editor} className={'rq-field ed-comment ed-answer' + (big ? ' big' : '')} />
      <TableTools editor={editor} />
    </>
  )
}
