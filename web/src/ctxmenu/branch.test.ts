import { describe, expect, it } from 'vitest'
import { branchName } from './branch'

describe('branchName', () => {
  it('is the lowercase key and the title as words', () => {
    expect(branchName('ZIR-12', 'Short title')).toBe('zir-12-short-title')
  })

  it('drops punctuation, accents and runs of separators', () => {
    expect(branchName('ZIR-3', 'Fix: déjà vu — the “bug”!  ')).toBe('zir-3-fix-deja-vu-the-bug')
  })

  it('cuts a long title at a word, not in the middle of one', () => {
    const name = branchName('ZIR-7', 'Group multiple notifications about the same thing into a single digest')
    expect(name).toBe('zir-7-group-multiple-notifications-about-the')
    expect(name.endsWith('-')).toBe(false)
  })

  it('is just the key when the title has nothing a branch can hold', () => {
    expect(branchName('ZIR-9', '日本語 !!!')).toBe('zir-9')
  })
})
