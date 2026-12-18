import { updateIssue } from '../../replica/actions'
import { useReplica } from '../../replica/store'
import { changePullRequests, MAX_PULL_REQUESTS, normalizePullRequest } from './links'

export const NOT_A_PULL_REQUEST = 'That is not a pull request link'
export const ALREADY_LINKED = 'Already linked'
export const TOO_MANY = `An issue links at most ${MAX_PULL_REQUESTS} pull requests`

/** Link the pull request behind `raw`. Gives a line for the paste row when it will not go in, or null when it went. */
export function linkPullRequest(issueKey: string, raw: string): string | null {
  const url = normalizePullRequest(raw)
  if (!url) return NOT_A_PULL_REQUEST
  const linked = useReplica.getState().view.issues[issueKey]?.pull_requests ?? []
  if (linked.includes(url)) return ALREADY_LINKED
  if (changePullRequests(linked, [url], [])!.length > MAX_PULL_REQUESTS) return TOO_MANY
  void updateIssue(issueKey, { pull_requests: { add: [url] } })
  return null
}

export const unlinkPullRequest = (issueKey: string, url: string) => updateIssue(issueKey, { pull_requests: { remove: [url] } })
