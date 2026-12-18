/**
 * Pull request links, spelled as the server spells them (`src/pull_request.rs`).
 * The server decides; this copy lets a link show at once and tells a bad paste
 * apart before anything is sent. Nothing is fetched: the label comes from the URL.
 */
export const MAX_PULL_REQUESTS = 10
const MAX_URL_CHARS = 500
const GITHUB_HOST = 'github.com'

/** The canonical spelling of a pull request link, or null when it is not one. */
export function normalizePullRequest(input: string): string | null {
  const text = input.trim()
  if (!text || [...text].length > MAX_URL_CHARS || /\s/.test(text)) return null
  const scheme = /^(https?):\/\//i.exec(text)
  if (!scheme) return null
  const https = scheme[1]!.toLowerCase() === 'https'
  const rest = text.slice(scheme[0].length).split('#')[0]!
  const q = rest.indexOf('?')
  const beforeQuery = q < 0 ? rest : rest.slice(0, q)
  const query = q < 0 ? '' : rest.slice(q + 1)
  const slash = beforeQuery.indexOf('/')
  const authority = slash < 0 ? beforeQuery : beforeQuery.slice(0, slash)
  const path = (slash < 0 ? '' : beforeQuery.slice(slash)).replace(/\/+$/, '')
  if (!authority || authority.includes('@')) return null
  const host = authority.toLowerCase()
  if (!/^[a-z0-9.-]+$/.test(host.split(':')[0]!) || !path) return null
  if (host === GITHUB_HOST || host === `www.${GITHUB_HOST}`) {
    const [, owner, repo, kind, n] = path.split('/')
    return owner && repo && kind === 'pull' && n && /^\d+$/.test(n) ? `https://${GITHUB_HOST}/${owner}/${repo}/pull/${n}` : null
  }
  return `${https ? 'https' : 'http'}://${host}${path}${query ? `?${query}` : ''}`
}

/** The list after `add` and `remove`: removals first, new links at the end, no duplicates. Null when a link is not valid. */
export function changePullRequests(current: string[], add: string[], remove: string[]): string[] | null {
  const gone = remove.map(normalizePullRequest)
  const fresh = add.map(normalizePullRequest)
  if (gone.includes(null) || fresh.includes(null)) return null
  const list = current.filter((u) => !gone.includes(u))
  for (const url of fresh as string[]) if (!list.includes(url)) list.push(url)
  return list
}

/** What a link shows: `owner/repo #12` for GitHub, `host · repo !7` for merge requests and Forgejo pulls, else host and path. */
export type PullRequest = { url: string; github: boolean; label: string }

const GITHUB_PULL = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)$/
const GITLAB_MERGE_REQUEST = /^\/(?:.+\/)?([^/]+)\/-\/merge_requests\/(\d+)$/
const FORGEJO_PULL = /^\/[^/]+\/([^/]+)\/pulls\/(\d+)$/
const PULL_ON_ANOTHER_HOST = /^\/[^/]+\/([^/]+)\/pull\/(\d+)$/

export function describePullRequest(url: string): PullRequest {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return { url, github: false, label: url }
  }
  const host = parsed.host
  const gh = host === GITHUB_HOST ? GITHUB_PULL.exec(parsed.pathname) : null
  if (gh) return { url, github: true, label: `${gh[1]}/${gh[2]} #${gh[3]}` }
  const other = GITLAB_MERGE_REQUEST.exec(parsed.pathname) ?? FORGEJO_PULL.exec(parsed.pathname) ?? PULL_ON_ANOTHER_HOST.exec(parsed.pathname)
  if (other) return { url, github: false, label: `${host} · ${other[1]} !${other[2]}` }
  return { url, github: false, label: `${host}${parsed.pathname}` }
}
