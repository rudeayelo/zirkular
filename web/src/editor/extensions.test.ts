import { MarkdownManager } from '@tiptap/markdown'
import { Marked, type marked } from 'marked'
import { describe, expect, it } from 'vitest'
import { descriptionExtensions } from './extensions'

// Each manager gets its own marked: tokenizers registered on the shared one would leak between tests.
const manager = () => new MarkdownManager({ extensions: descriptionExtensions(), marked: new Marked() as unknown as typeof marked })
const roundTrip = (md: string) => {
  const m = manager()
  return m.serialize(m.parse(md)).trim()
}

describe('the description editor reads and writes the stored Markdown', () => {
  it.each([
    ['a heading', '## Scope'],
    ['a bulleted list', '- one\n- two'],
    ['a numbered list', '1. first\n2. second'],
    ['inline code, bold, italic and a link', 'Use `seq` with **care** and *taste*, see [the docs](https://example.com/a).'],
    ['a code block', '```\nlet a = 1\n```'],
    ['a quote', '> not now'],
    ['a mention', 'Ask @{m_f1f9462240a6} first.'],
    ['a checklist', '- [ ] one\n- [x] two'],
    ['a code block with its language', '```ts\nlet a = 1\n```'],
    ['a divider', 'Above\n\n---\n\nBelow'],
    ['an issue mention', 'Blocked by ZIR-12 until Friday.'],
  ])('keeps %s as it was written', (_, md) => {
    expect(roundTrip(md)).toBe(md)
  })

  it('keeps blocks apart by a blank line', () => {
    expect(roundTrip('First.\n\nSecond.')).toBe('First.\n\nSecond.')
  })

  it('keeps a single line break inside a paragraph', () => {
    expect(roundTrip('One line\nnext line')).toBe('One line\nnext line')
  })

  it('turns a mention into a node and not text', () => {
    const doc = JSON.stringify(manager().parse('Ask @{m_1}.'))
    expect(doc).toContain('"type":"mention"')
    expect(doc).toContain('"id":"m_1"')
  })

  it('turns an issue key into an issue node', () => {
    const doc = JSON.stringify(manager().parse('See ZIR-12.'))
    expect(doc).toContain('"type":"issueMention"')
    expect(doc).toContain('"key":"ZIR-12"')
  })

  it('leaves a key that is no issue as text', () => {
    const m = new MarkdownManager({ extensions: descriptionExtensions({ knownIssue: (key) => key === 'ZIR-1' }), marked: new Marked() as unknown as typeof marked })
    const doc = JSON.stringify(m.parse('UTF-8 and ZIR-1'))
    expect(doc.match(/"type":"issueMention"/g)).toHaveLength(1)
  })
})
