export const KEY_MIN = 2
export const KEY_MAX = 5

/** Letters only, uppercase, at most KEY_MAX. */
export const cleanKey = (text: string) =>
  text
    .replace(/[^a-z]/gi, '')
    .toUpperCase()
    .slice(0, KEY_MAX)

/** The initials of a name with several words, else its first letters: "Zirkular" → "ZIR". */
export function suggestKey(name: string) {
  const words = name.split(/[^a-z]+/i).filter(Boolean)
  const initials = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] ?? '').slice(0, 3)
  return cleanKey(initials)
}

export const validKey = (key: string) => key.length >= KEY_MIN && key.length <= KEY_MAX
