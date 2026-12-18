import { EditorContent } from '@tiptap/react'
import { COMMENT_PLACEHOLDER } from '../editor/placeholder'
import { markdownOf, useRichEditor } from '../editor/useRichEditor'
import { addComment } from '../replica/actions'
import { useState } from 'react'
import { SendButton } from './composerParts'

/** The comment box: the same editor as the description, in a rounded box that grows as you type. */
export default function CommentBox({ issueKey }: { issueKey: string }) {
  const [empty, setEmpty] = useState(true)
  const editor = useRichEditor({
    content: '',
    label: 'Comment',
    placeholder: COMMENT_PLACEHOLDER,
    onChange: (md) => setEmpty(!md),
    onSubmit: () => send(),
  })
  const send = () => {
    if (!editor) return
    const body = markdownOf(editor)
    if (!body) return
    editor.commands.clearContent(true)
    setEmpty(true)
    void addComment(issueKey, body)
  }
  return (
    <>
      <EditorContent editor={editor} className="ed-comment composer-text" />
      <SendButton disabled={empty} onSend={send} />
    </>
  )
}
