import { PullRequestsRail } from './PullRequests'
import { RelationsRail } from './RelationsRail'
import { SubIssues } from './SubIssues'
import './relations.css'

export { RelationsHost } from './CloseConfirm'
export { openPasteRow, PrLine, PullRequestsRail } from './PullRequests'
export { useRelations } from './store'
export { RelationMarks } from './RelationMarks'
export { addRelation, RelationsRail } from './RelationsRail'
export { RelationsTop, startSubIssue, SubIssues } from './SubIssues'

/**
 * Under the description: the sub-issues, and on a phone (where the rail is hidden) the two
 * rail sections too, so relations and pull requests stay reachable.
 */
export function UnderDescription({ issueKey }: { issueKey: string }) {
  return (
    <>
      <SubIssues issueKey={issueKey} />
      <div className="rl-mobile">
        <RelationsRail issueKey={issueKey} hideEmpty />
        <PullRequestsRail issueKey={issueKey} hideEmpty />
      </div>
    </>
  )
}
