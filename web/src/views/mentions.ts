import type { Member } from '../replica/types'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** `@Short` as typed becomes `@{id}` as stored. Longest names first, whole words only. */
export function storeMentions(text: string, members: Member[]): string {
  const active = members.filter((m) => !m.revoked_at).sort((a, b) => b.short.length - a.short.length)
  return active.reduce(
    (out, m) => out.replace(new RegExp(`@${escapeRe(m.short)}(?![\\w])`, 'g'), `@{${m.id}}`),
    text,
  )
}

const WORD_BEFORE_CARET = /(^|\s)@(\w*)$/

/** The `@word` the caret is in, if any. `start` is the index of the `@`. */
export function mentionAt(text: string, caret: number): { start: number; query: string } | null {
  const m = WORD_BEFORE_CARET.exec(text.slice(0, caret))
  if (!m) return null
  const query = m[2]!
  return { start: caret - query.length - 1, query }
}

/** Put `@Short` where the typed `@word` was and the caret after it and one space. */
export function insertMention(text: string, start: number, caret: number, short: string) {
  const rest = text.slice(caret)
  const spaced = /^\s/.test(rest) ? rest : ' ' + rest
  const head = text.slice(0, start) + '@' + short
  return { text: head + spaced, caret: head.length + 1 }
}
