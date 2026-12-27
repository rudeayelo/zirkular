// @vitest-environment jsdom
import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { descriptionExtensions } from './extensions'
import { keepSource } from './keepSource'
import { readMarkdown } from './readMarkdown'
import { withoutEmptyEnd } from './writeMarkdown'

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

const TYPED_TABLE = '| Plan | Price |\n| --- | --- |\n| Pro | 10 |'

describe('a table typed by hand', () => {
  it.each([
    ['on its own', TYPED_TABLE, TYPED_TABLE],
    ['between paragraphs', `Prices:\n${TYPED_TABLE}\nThat is all | for now`, `Prices:\n\n${TYPED_TABLE}\n\nThat is all | for now`],
    ['with formatting in its cells', '| **Plan** | Price |\n| :-- | --: |\n| `a_b` | https://example.com |', '| **Plan** | Price |\n| :-- | --: |\n| `a_b` | https://example.com |'],
    ['with no pipes at its edges', 'Plan | Price\n:-- | --:\nPro | 10', 'Plan | Price\n:-- | --:\nPro | 10'],
    ['with only its header', '| Plan |\n| --- |', '| Plan |\n| --- |'],
  ])('%s is written as one', (_, typed, written) => {
    const { editor, saved } = editing()
    type(editor, typed)
    expect(saved()).toBe(written)
    expect(readMarkdown(written).content!.map((node) => node.type)).toContain('table')
  })

  it('is the last line of a paragraph and what follows it', () => {
    const { editor, saved } = editing()
    type(editor, 'Prices:')
    editor.commands.setHardBreak()
    type(editor, TYPED_TABLE)
    expect(saved()).toBe(`Prices:\n${TYPED_TABLE}`)
  })

  it.each([
    ['lines with pipes and no line of dashes', '| a | b |\n| c | d |', '| a | b |\n\n| c | d |'],
    ['rows that an empty line parts from their table', '| a |\n| - |\n\n| b |', '| a |\n| - |\n\n| b |'],
    ['a line of dashes of another width', '| a | b |\n| - |', '| a | b |\n\n| - |'],
  ])('is not made of %s', (_, typed, written) => {
    const { editor, saved } = editing()
    type(editor, typed)
    expect(saved()).toBe(written)
  })

  it('goes on under a header that was stored as text', () => {
    const { editor, saved } = editing('Prices:\n\n| Plan | Price |')
    type(editor, '\n| --- | --- |\n| Pro | 10 |')
    expect(saved()).toBe(`Prices:\n\n${TYPED_TABLE}`)
  })

  it('stays as it was stored, empty lines and all, when something else is written', () => {
    const stored = '| Plan |\n\n| --- |\n\n| Pro |\n\nend'
    const { editor, saved } = editing(stored)
    expect(saved()).toBe(stored)
    type(editor, 'ed')
    expect(saved()).toBe(`${stored}ed`)
  })
})

describe('a text that is sent', () => {
  it.each([
    ['an empty item at its end', '- one\ntwo\n', '- one\n- two'],
    ['an empty task', '- [ ] one\n', '- [ ] one'],
    ['a list that holds nothing', 'Yes.\n- ', 'Yes.'],
  ])('leaves out %s', (_, typed, written) => {
    const { editor } = editing()
    type(editor, typed)
    expect(keepSource('', withoutEmptyEnd(editor.getJSON()))).toBe(written)
  })

  it.each([
    ['nested items', '- one\n  - &nbsp;', '- one'],
    ['an item over a full one', '- one\n- &nbsp;\n  - two', '- one\n- &nbsp;\n  - two'],
    ['an item between others', '- one\n- \n- two', '- one\n- \n- two'],
  ])('reads %s from the end', (_, read, written) => {
    expect(keepSource('', withoutEmptyEnd(readMarkdown(read)))).toBe(written)
  })
})
