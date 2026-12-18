import { describe, expect, it } from 'vitest'
import type { Member } from '../replica/types'
import { insertMention, mentionAt, storeMentions } from './mentions'

const member = (id: string, short: string, revoked = false): Member => ({
  id,
  kind: 'human',
  name: short,
  short,
  avatar: short.slice(0, 2),
  email: null,
  role: null,
  created_at: 0,
  revoked_at: revoked ? 1 : null,
})
const team = [member('m1', 'Ane'), member('m2', 'Anelise'), member('m3', 'Old', true)]

describe('storeMentions', () => {
  it('stores a typed name as the member id', () => {
    expect(storeMentions('ping @Ane please', team)).toBe('ping @{m1} please')
  })

  it('prefers the longest name that matches', () => {
    expect(storeMentions('@Anelise and @Ane', team)).toBe('@{m2} and @{m1}')
  })

  it('leaves unknown names and revoked members as typed', () => {
    expect(storeMentions('@Nobody @Old', team)).toBe('@Nobody @Old')
  })

  it('does not match inside a longer word', () => {
    expect(storeMentions('@Anemone', team)).toBe('@Anemone')
  })
})

describe('mentionAt', () => {
  it('finds the word being typed after an @', () => {
    expect(mentionAt('hello @an', 9)).toEqual({ start: 6, query: 'an' })
  })

  it('finds nothing without an @ right before the word', () => {
    expect(mentionAt('hello an', 8)).toBeNull()
    expect(mentionAt('mail me@x', 9)).toBeNull()
  })
})

describe('insertMention', () => {
  it('replaces the typed word with the name and puts the caret after the space that follows', () => {
    expect(insertMention('hi @an there', 3, 6, 'Ane')).toEqual({ text: 'hi @Ane there', caret: 8 })
  })

  it('adds the space at the end of the text', () => {
    expect(insertMention('hi @an', 3, 6, 'Ane')).toEqual({ text: 'hi @Ane ', caret: 8 })
  })
})
