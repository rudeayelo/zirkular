import { useReplica } from '../../replica/store'
import { PrIcon } from './icons'
import '../../styles/pullRequests.css'

/** How many pull requests an issue links. */
export const usePullRequestCount = (issueKey: string) => useReplica((s) => s.view.issues[issueKey]?.pull_requests.length ?? 0)

/** The small mark with the count, for the chips line of a card or a row. Renders nothing without pull requests. */
export function PrMark({ issueKey }: { issueKey: string }) {
  const count = usePullRequestCount(issueKey)
  if (!count) return null
  return (
    <span className="pr-mark" data-tip={count === 1 ? '1 pull request' : `${count} pull requests`}>
      <PrIcon name="git-pull-request" />
      {count}
    </span>
  )
}
