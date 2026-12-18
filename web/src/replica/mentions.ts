/** Longest project key, as the server's `project_key` allows it. Same rule as `src/mentions.rs`. */
const MAX_PROJECT_KEY_CHARS = 8
const KEY_SEPARATOR = '-'

const isUpper = (c: string) => c >= 'A' && c <= 'Z'
const isDigit = (c: string) => c >= '0' && c <= '9'
const isGlue = (c: string | undefined) => !!c && (/[\p{L}\p{N}_]/u.test(c) || c === KEY_SEPARATOR)

/**
 * The distinct issue keys in `text`, in order of first appearance. A key is a project key, a dash
 * and a number that stands alone: `XZIR-1` and `ZIR-1-2` name nothing.
 */
export function issueKeys(text: string): string[] {
  const chars = [...text]
  const keys: string[] = []
  let at = 0
  while (at < chars.length) {
    if (!isUpper(chars[at]!) || (at > 0 && isGlue(chars[at - 1]))) {
      at += 1
      continue
    }
    let end = at
    while (end < chars.length && (isUpper(chars[end]!) || isDigit(chars[end]!))) end += 1
    const prefixLen = end - at
    const digitsFrom = end + 1
    let digitsTo = digitsFrom
    while (digitsTo < chars.length && isDigit(chars[digitsTo]!)) digitsTo += 1
    const wellFormed =
      prefixLen >= 2 &&
      prefixLen <= MAX_PROJECT_KEY_CHARS &&
      chars[end] === KEY_SEPARATOR &&
      digitsTo > digitsFrom &&
      !isGlue(chars[digitsTo])
    if (wellFormed) {
      const key = chars.slice(at, digitsTo).join('')
      if (!keys.includes(key)) keys.push(key)
    }
    at = Math.max(end, at + 1)
  }
  return keys
}
