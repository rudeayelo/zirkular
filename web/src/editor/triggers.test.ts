import { describe, expect, it } from 'vitest'
import { triggerAt } from './triggers'

describe('triggerAt', () => {
  it('finds the @word the caret is in', () => {
    expect(triggerAt('hello @an')).toEqual({ kind: 'mention', query: 'an', length: 3 })
  })

  it('takes an issue key typed after @, dash and all', () => {
    expect(triggerAt('see @ZIR-1')).toEqual({ kind: 'mention', query: 'ZIR-1', length: 6 })
  })

  it('finds a slash at the start of a line or after a space', () => {
    expect(triggerAt('/he')).toEqual({ kind: 'slash', query: 'he', length: 3 })
    expect(triggerAt('and then /')).toEqual({ kind: 'slash', query: '', length: 1 })
  })

  it('is nothing inside a word, an address or a path', () => {
    expect(triggerAt('mail me@x')).toBeNull()
    expect(triggerAt('and/or')).toBeNull()
    expect(triggerAt('https://x.test/a')).toBeNull()
  })

  it('is nothing once the word has ended', () => {
    expect(triggerAt('hello @an ')).toBeNull()
    expect(triggerAt('hello')).toBeNull()
  })
})
