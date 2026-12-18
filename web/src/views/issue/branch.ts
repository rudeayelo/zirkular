const MAX_BRANCH_LENGTH = 60

/** The branch an agent or a person would cut for an issue: `zir-12-short-title`. */
export function branchName(key: string, title: string): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const head = key.toLowerCase()
  const room = MAX_BRANCH_LENGTH - head.length - 1
  if (!slug || room <= 0) return head
  const words = slug.split('-')
  let kept = ''
  for (const w of words) {
    const next = kept ? `${kept}-${w}` : w
    if (next.length > room) break
    kept = next
  }
  return kept ? `${head}-${kept}` : head
}
