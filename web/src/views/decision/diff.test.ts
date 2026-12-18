import { describe, expect, it } from 'vitest'
import { changeCount, wordDiff } from './diff'

const show = (a: string, b: string) =>
  wordDiff(a, b)
    .map((p) => (p.op === 'same' ? p.text : p.op === 'add' ? `[+${p.text}]` : `[-${p.text}]`))
    .join('')

describe('wordDiff', () => {
  it('keeps unchanged text as one piece', () => {
    expect(wordDiff('Thanks for the report.', 'Thanks for the report.')).toEqual([{ op: 'same', text: 'Thanks for the report.' }])
  })

  it('marks a replaced word as removed then added, keeping the spaces around it', () => {
    expect(show('We ship on Friday.', 'We ship on Monday.')).toBe('We ship on [-Friday.][+Monday.]')
  })

  it('finds an insertion in the middle', () => {
    expect(show('Fixed the sync bug.', 'Fixed the nasty sync bug.')).toBe('Fixed the [+nasty ]sync bug.')
  })

  it('shows a replaced phrase as one removal then one addition, not word by word', () => {
    expect(show('and sorry for the trouble. You', 'and sorry it cost you a morning. You')).toBe(
      'and sorry [-for the trouble.][+it cost you a morning.] You',
    )
  })

  it('keeps a lone shared word between edits when it is not just a space', () => {
    expect(show('one big red box', 'two big blue box')).toBe('[-one][+two] big [-red][+blue] box')
  })

  it('treats line breaks as their own tokens, so a new paragraph is one insertion', () => {
    expect(show('Hi Ana,\n\nThanks.', 'Hi Ana,\n\nSorry for the wait.\n\nThanks.')).toBe('Hi Ana,\n\n[+Sorry for the wait.\n\n]Thanks.')
  })
})

describe('changeCount', () => {
  it('counts each run of edits once', () => {
    expect(changeCount('a b c d', 'a x c d e')).toBe(2)
  })

  it('counts a replaced phrase once', () => {
    expect(changeCount('sorry for the trouble.', 'sorry it cost you a morning.')).toBe(1)
  })

  it('is zero for equal text', () => {
    expect(changeCount('same', 'same')).toBe(0)
  })
})
