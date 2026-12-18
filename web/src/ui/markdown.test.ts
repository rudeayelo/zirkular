import { describe, expect, it } from 'vitest'
import { parseMarkdown } from './markdown'

describe('parseMarkdown', () => {
  it('splits paragraphs on blank lines and keeps single line breaks', () => {
    expect(parseMarkdown('one\ntwo\n\nthree')).toEqual([
      { t: 'p', children: [{ t: 'text', text: 'one' }, { t: 'br' }, { t: 'text', text: 'two' }] },
      { t: 'p', children: [{ t: 'text', text: 'three' }] },
    ])
  })

  it('reads bold, italic, code and safe links inline', () => {
    const [p] = parseMarkdown('a **b** *c* `d` [e](https://x.test)')
    expect(p).toMatchObject({
      t: 'p',
      children: [
        { t: 'text', text: 'a ' },
        { t: 'strong', children: [{ t: 'text', text: 'b' }] },
        { t: 'text', text: ' ' },
        { t: 'em', children: [{ t: 'text', text: 'c' }] },
        { t: 'text', text: ' ' },
        { t: 'code', text: 'd' },
        { t: 'text', text: ' ' },
        { t: 'link', href: 'https://x.test', children: [{ t: 'text', text: 'e' }] },
      ],
    })
  })

  it('does not turn a script link into a link', () => {
    const [p] = parseMarkdown('[x](javascript:alert(1))')
    expect(JSON.stringify(p)).not.toContain('"link"')
  })

  it('finds mentions by member id', () => {
    const [p] = parseMarkdown('ping @{m_abc12} now')
    expect(p).toMatchObject({
      children: [{ t: 'text', text: 'ping ' }, { t: 'mention', id: 'm_abc12' }, { t: 'text', text: ' now' }],
    })
  })

  it('reads bullet and numbered lists', () => {
    expect(parseMarkdown('- a\n- b')).toEqual([
      { t: 'ul', items: [[{ t: 'text', text: 'a' }], [{ t: 'text', text: 'b' }]] },
    ])
    expect(parseMarkdown('1. a\n2. b')[0]).toMatchObject({ t: 'ol' })
  })

  it('keeps a fenced block verbatim, with no inline parsing inside', () => {
    expect(parseMarkdown('```\n**x** @{m_1}\n```')).toEqual([{ t: 'pre', text: '**x** @{m_1}' }])
  })

  it('reads headings and quotes', () => {
    expect(parseMarkdown('## Title')[0]).toMatchObject({ t: 'h', level: 2 })
    expect(parseMarkdown('> said')[0]).toMatchObject({ t: 'quote' })
  })

  it('gives no blocks for empty text', () => {
    expect(parseMarkdown('  \n ')).toEqual([])
  })

  it('reads a checklist with its checked state', () => {
    expect(parseMarkdown('- [ ] one\n- [x] two')).toEqual([
      {
        t: 'tasks',
        items: [
          { checked: false, children: [{ t: 'text', text: 'one' }] },
          { checked: true, children: [{ t: 'text', text: 'two' }] },
        ],
      },
    ])
  })

  it('keeps the language of a fenced block', () => {
    expect(parseMarkdown('```ts\nlet a = 1\n```')).toEqual([{ t: 'pre', text: 'let a = 1', lang: 'ts' }])
  })

  it('reads a rule between blocks', () => {
    expect(parseMarkdown('a\n\n---\n\nb').map((b) => b.t)).toEqual(['p', 'hr', 'p'])
  })

  it('finds an issue key as a mention of that issue', () => {
    const [p] = parseMarkdown('blocked by ZIR-12, not (ZIR-3).')
    expect(p).toMatchObject({
      children: [
        { t: 'text', text: 'blocked by ' },
        { t: 'issue', key: 'ZIR-12' },
        { t: 'text', text: ', not (' },
        { t: 'issue', key: 'ZIR-3' },
        { t: 'text', text: ').' },
      ],
    })
  })

  it('leaves a key inside a word, a code span or a link label alone', () => {
    expect(JSON.stringify(parseMarkdown('xZIR-12 and `ZIR-12` and [ZIR-12](https://x.test)'))).not.toContain('"issue"')
  })
})
