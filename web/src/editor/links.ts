/** `[text](url)` as typed, ending at the caret. Only addresses the app's Markdown would link: the same rule as ui/markdown.ts. */
const TYPED_LINK = /\[([^[\]]+)\]\((\S+?)\)$/
const SAFE_HREF = /^(https?:\/\/|mailto:|\/)/i

export type TypedLink = { text: string; href: string; length: number }

export function typedLink(before: string): TypedLink | null {
  const m = TYPED_LINK.exec(before)
  if (!m || !SAFE_HREF.test(m[2]!)) return null
  return { text: m[1]!, href: m[2]!, length: m[0].length }
}

/** Whether text says itself that it is a web address. `README.md` and `deploy.sh` are file names, whatever domains exist. */
export const writtenAsAddress = (text: string) => /^(?:https?:\/\/|www\.)/i.test(text)

/** A pasted text that is one web address and nothing else. */
export const isBareUrl = (text: string) => /^https?:\/\/\S+$/i.test(text.trim())

const CHECKLIST_MARKER = /^\[([ xX]?)\]\s$/

/** "[ ] " or "[x] " typed at the start of a bullet: the item becomes a checklist item. */
export function checklistMarker(before: string): { checked: boolean } | null {
  const m = CHECKLIST_MARKER.exec(before)
  return m && { checked: m[1]!.toLowerCase() === 'x' }
}
