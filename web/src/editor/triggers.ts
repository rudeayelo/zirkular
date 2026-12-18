export type Trigger = { kind: 'mention' | 'slash'; query: string; /** How many characters before the caret the trigger takes, its sign included. */ length: number }

const KINDS: { kind: Trigger['kind']; pattern: RegExp }[] = [
  { kind: 'mention', pattern: /(?:^|\s)@([\w-]*)$/ },
  { kind: 'slash', pattern: /(?:^|\s)\/(\w*)$/ },
]

/** The `@word` or `/word` that the text before the caret ends in, if any. */
export function triggerAt(before: string): Trigger | null {
  for (const { kind, pattern } of KINDS) {
    const m = pattern.exec(before)
    if (m) return { kind, query: m[1]!, length: m[1]!.length + 1 }
  }
  return null
}
