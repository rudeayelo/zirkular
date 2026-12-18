/** A branch name stays readable: the title is cut at a word once the slug reaches this length. */
const MAX_SLUG_LENGTH = 40

const slug = (title: string) =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** `zir-12-short-title`: the key and the title as words, for `git switch -c`. */
export function branchName(key: string, title: string): string {
  const words = slug(title).split('-').filter(Boolean)
  const kept: string[] = []
  let length = 0
  for (const word of words) {
    const next = length + (kept.length ? 1 : 0) + word.length
    if (kept.length && next > MAX_SLUG_LENGTH) break
    kept.push(word)
    length = next
  }
  return [key.toLowerCase(), ...kept].join('-')
}
