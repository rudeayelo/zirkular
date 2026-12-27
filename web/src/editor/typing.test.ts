// @vitest-environment jsdom
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { descriptionExtensions } from './extensions'
import { keepSource } from './keepSource'
import { readMarkdown } from './readMarkdown'

const open: Editor[] = []
afterEach(() => {
  open.splice(0).forEach((editor) => editor.destroy())
  document.body.innerHTML = ''
})

/** An editor on `md`, with the caret at its end. */
const editing = (md = '') => {
  const editor = new Editor({
    element: document.body.appendChild(document.createElement('div')),
    extensions: descriptionExtensions(),
    content: readMarkdown(md),
    // Nothing has a place on the page here.
    editorProps: { handleScrollToSelection: () => true },
  })
  open.push(editor)
  editor.commands.setTextSelection(editor.state.doc.content.size)
  return { editor, saved: () => keepSource(md, editor.getJSON()) }
}
/** As a person types: one character at a time, through the editor's input rules, and a line break as the Enter key. */
const type = (editor: Editor, text: string) => {
  for (const char of text) {
    if (char === '\n') {
      editor.view.dom.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      continue
    }
    const { from, to } = editor.state.selection
    const plain = () => editor.state.tr.insertText(char, from, to)
    if (!editor.view.someProp('handleTextInput', (handle) => handle(editor.view, from, to, char, plain))) editor.view.dispatch(plain())
  }
}
const pasteHtml = (editor: Editor, html: string, text: string) => {
  const clipboardData = { getData: (kind: string) => (kind === 'text/html' ? html : kind === 'text/plain' ? text : ''), files: [] }
  editor.view.dom.dispatchEvent(Object.assign(new Event('paste', { bubbles: true, cancelable: true }), { clipboardData }))
}
const marks = (editor: Editor) => {
  const found: [string, string][] = []
  editor.state.doc.descendants((node) => void node.marks.forEach((mark) => found.push([mark.type.name, node.text!])))
  return found
}

const PLAIN = [
  '2 * 3 * 4',
  'a * b, c * d',
  'x **2 + y ** 2',
  '*args and **kwargs',
  'f(**a, **b) and **c, **d',
  'rm *.log *.tmp',
  'only *.ts,*.tsx here',
  'in **/dist/** and */tmp/* too',
  '__init__.py',
  'use __dirname__ here',
  '__init__ and __main__',
  'the _private_method of _this_',
  'snake_case_name',
  'see README.md now',
  'run deploy.sh then zirkular.dev ok',
  'mail ane@example.com now',
]

describe('text typed in the editor stays as typed', () => {
  it.each(PLAIN)('%s', (text) => {
    const { editor, saved } = editing()
    type(editor, `${text}\nend`)
    expect(marks(editor)).toEqual([])
    expect(saved()).toBe(`${text}\n\nend`)
  })

  it('also when it is pasted from a page or a code editor', () => {
    const { editor, saved } = editing()
    const text = '2 * 3 * 4 in __init__.py and README.md, *args and **kwargs'
    pasteHtml(editor, `<div><span>${text}</span></div>`, text)
    expect(marks(editor)).toEqual([])
    expect(saved()).toBe(text)
  })
})

describe('text typed as Markdown is formatted', () => {
  it.each([
    ['**bold**', 'bold', 'bold', '**bold**'],
    ['**two words**', 'bold', 'two words', '**two words**'],
    ['*italic*', 'italic', 'italic', '*italic*'],
    ['*two words*', 'italic', 'two words', '*two words*'],
    ['__two words__', 'bold', 'two words', '**two words**'],
    ['_two words_', 'italic', 'two words', '*two words*'],
  ])('%s', (typed, mark, words, written) => {
    const { editor, saved } = editing()
    type(editor, `so ${typed} it is`)
    expect(marks(editor)).toEqual([[mark, words]])
    expect(saved()).toBe(`so ${written} it is`)
  })

  it.each([
    ['https://example.com/a_b', 'https://example.com/a_b', 'https://example.com/a_b'],
    ['http://example.com', 'http://example.com', 'http://example.com'],
    ['www.example.com', 'http://www.example.com', '[www.example.com](http://www.example.com)'],
  ])('%s is a link', (typed, href, written) => {
    const { editor, saved } = editing()
    type(editor, `see ${typed} now`)
    expect(marks(editor)).toEqual([['link', typed]])
    expect(editor.getHTML()).toContain(`href="${href}"`)
    expect(saved()).toBe(`see ${written} now`)
  })

  it('an address pasted over words makes them a link', () => {
    const { editor, saved } = editing('the docs')
    editor.commands.selectAll()
    pasteHtml(editor, '<a href="https://example.com/a">https://example.com/a</a>', 'https://example.com/a')
    expect(saved()).toBe('[the docs](https://example.com/a)')
  })
})

describe('text that was stored', () => {
  const STORED = 'see [README.md](http://README.md) and __init__.py\n\n2  *3*  4, *args and **kwargs'

  it('keeps every character that was not touched when something is typed beside it', () => {
    const { editor, saved } = editing(STORED)
    expect(saved()).toBe(STORED)
    type(editor, '\nmore')
    expect(saved()).toBe(`${STORED}\n\nmore`)
  })
})
