import { describe, expect, it } from 'vitest'
import { branchName } from './branch'

describe('branchName', () => {
  it('is the lower-case key and a slug of the title', () => {
    expect(branchName('ZIR-12', 'Short title')).toBe('zir-12-short-title')
  })

  it('drops accents, punctuation and runs of separators', () => {
    expect(branchName('ZIR-3', '  Fix: the “Ñandú” bug -- (again)!  ')).toBe('zir-3-fix-the-nandu-bug-again')
  })

  it('stops at a word boundary when the title is long', () => {
    const name = branchName('ZIR-1', 'Make the replica cache survive a rebuild of the web bundle without losing events')
    expect(name.length).toBeLessThanOrEqual(60)
    expect(name).toBe('zir-1-make-the-replica-cache-survive-a-rebuild-of-the-web')
  })

  it('is just the key when the title has nothing to slug', () => {
    expect(branchName('ZIR-9', '¡¿?!')).toBe('zir-9')
  })
})
