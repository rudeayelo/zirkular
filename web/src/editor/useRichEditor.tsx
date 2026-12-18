import type { Node as TiptapNode } from '@tiptap/core'
import { NodeViewWrapper, ReactNodeViewRenderer, useEditor, type Editor, type ReactNodeViewProps } from '@tiptap/react'
import { useEffect, useMemo, useRef, type ComponentType } from 'react'
import { useReplica } from '../replica/store'
import { IssueRef } from '../ui/issue-ref'
import { Mention } from '../ui/people'
import { descriptionExtensions, ISSUE_NODE, MENTION_NODE } from './extensions'
import { isBareUrl } from './links'
import { inlineOnly } from './paste'
import { closeTriggerMenu, trackTriggers } from './triggerMenu'

const MARKDOWN = 'markdown'

/** `@{id}` shows the same chip as everywhere else. */
function MentionView({ node }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper as="span" contentEditable={false}>
      <Mention id={String(node.attrs.id)} />
    </NodeViewWrapper>
  )
}

/** An issue key shows the issue: status, key and title. */
function IssueView({ node }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper as="span" contentEditable={false}>
      <IssueRef issueKey={String(node.attrs.key)} />
    </NodeViewWrapper>
  )
}

const NODE_VIEWS: Record<string, ComponentType<ReactNodeViewProps>> = { [MENTION_NODE]: MentionView, [ISSUE_NODE]: IssueView }

export const markdownOf = (editor: Editor) => editor.getMarkdown().trim()
export const setMarkdown = (editor: Editor, text: string) => editor.commands.setContent(text, { contentType: MARKDOWN, emitUpdate: false })

const issueExists = (key: string) => !!useReplica.getState().view.issues[key]

export type RichEditorOptions = {
  content: string
  label: string
  placeholder?: string
  /** ⌘↵ or Ctrl+↵. */
  onSubmit?: () => void
  onFocus?: () => void
  onBlur?: () => void
  /** Called with the Markdown after every change made in the editor. */
  onChange?: (markdown: string, editor: Editor) => void
}

/** The one editor of the app: Markdown in, Markdown out, with `@` mentions of people and issues and a `/` menu. */
export function useRichEditor({ content, label, placeholder, onSubmit, onFocus, onBlur, onChange }: RichEditorOptions) {
  const editorRef = useRef<Editor | null>(null)
  const latest = useRef({ onSubmit, onFocus, onBlur, onChange })
  latest.current = { onSubmit, onFocus, onBlur, onChange }

  const extensions = useMemo(
    () =>
      descriptionExtensions({ knownIssue: issueExists, placeholder }).map((x) => {
        const view = NODE_VIEWS[x.name]
        return view ? (x as TiptapNode).extend({ addNodeView: () => ReactNodeViewRenderer(view, { as: 'span' }) }) : x
      }),
    [placeholder],
  )

  const editor = useEditor({
    extensions,
    content,
    contentType: MARKDOWN,
    editorProps: {
      attributes: { class: 'ed-prose', 'aria-label': label, role: 'textbox', 'aria-multiline': 'true' },
      // Plain text that is Markdown becomes what it says. A paste from a web page carries HTML and goes the usual way,
      // and so does an address pasted over selected text: that makes the selection a link.
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData('text/plain')
        if (!text || event.clipboardData?.getData('text/html') || view.state.selection.$from.parent.type.spec.code) return false
        if (isBareUrl(text) && !view.state.selection.empty) return false
        const ed = editorRef.current
        if (!ed) return false
        const inline = inlineOnly(ed.markdown?.parse(text) ?? { type: 'doc' })
        return inline ? ed.commands.insertContent(inline) : ed.commands.insertContent(text, { contentType: MARKDOWN })
      },
      handleClick: (_view, _pos, event) => {
        const a = (event.target as Element).closest('a')
        if (a && (event.metaKey || event.ctrlKey)) window.open(a.href, '_blank', 'noreferrer noopener')
        return false
      },
      handleKeyDown: (_view, event) => {
        if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || !latest.current.onSubmit) return false
        event.preventDefault()
        latest.current.onSubmit()
        return true
      },
    },
    onFocus: () => latest.current.onFocus?.(),
    onUpdate: ({ editor: ed }) => {
      latest.current.onChange?.(markdownOf(ed), ed)
      trackTriggers(ed)
    },
    onSelectionUpdate: ({ editor: ed }) => trackTriggers(ed),
    onBlur: () => latest.current.onBlur?.(),
  })
  editorRef.current = editor

  useEffect(() => closeTriggerMenu, [])
  return editor
}
