import { describe, expect, it } from 'vitest'
import { cleanKey, suggestKey, validKey } from './projectKey'

describe('project key', () => {
  it('is suggested from the name: initials of several words, else the first three letters', () => {
    expect(suggestKey('Zirkular')).toBe('ZIR')
    expect(suggestKey('Mobile App Team')).toBe('MAT')
    expect(suggestKey('  ')).toBe('')
  })
  it('keeps letters only, uppercase, at most five', () => {
    expect(cleanKey('ab-c1d e f')).toBe('ABCDE')
  })
  it('needs two to five letters', () => {
    expect(validKey('A')).toBe(false)
    expect(validKey('AB')).toBe(true)
    expect(validKey('ABCDEF')).toBe(false)
  })
})
