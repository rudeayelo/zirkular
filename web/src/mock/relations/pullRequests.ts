/** A pull request as far as its URL tells. Nothing is fetched. */
export type PullRequest = { url: string; host: string; github: boolean; label: string }

const GITHUB_HOST = 'github.com'
const GITHUB_PULL = /^\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:\/|$)/
const GITLAB_MERGE_REQUEST = /^\/(?:.+\/)?([^/]+)\/-\/merge_requests\/(\d+)(?:\/|$)/
const FORGEJO_PULL = /^\/[^/]+\/([^/]+)\/pulls\/(\d+)(?:\/|$)/
const PULL_ON_ANOTHER_HOST = /^\/[^/]+\/([^/]+)\/pull\/(\d+)(?:\/|$)/

export function parsePullRequest(input: string): PullRequest | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.host.replace(/^www\./, '')
  const github = host === GITHUB_HOST
  const gh = github ? GITHUB_PULL.exec(url.pathname) : null
  if (gh) {
    const [, owner, repo, n] = gh
    return { url: `https://${host}/${owner}/${repo}/pull/${n}`, host, github, label: `${owner}/${repo} #${n}` }
  }
  const other = GITLAB_MERGE_REQUEST.exec(url.pathname) ?? FORGEJO_PULL.exec(url.pathname) ?? PULL_ON_ANOTHER_HOST.exec(url.pathname)
  if (other) {
    const [, repo, n] = other
    return { url: `${url.protocol}//${url.host}${url.pathname.replace(/\/$/, '')}`, host, github: false, label: `${host} · ${repo} !${n}` }
  }
  const path = url.pathname.replace(/\/$/, '')
  return { url: url.href, host, github: false, label: `${host}${path}` }
}
