import { Link } from 'react-router'
import { useReplica } from '../replica/store'
import { path } from '../shell/routes'
import { StatusIcon } from './icons'

/** A mention of an issue: its status, key and title, linking to it. A key that names no issue stays plain text. */
export function IssueRef({ issueKey }: { issueKey: string }) {
  const issue = useReplica((s) => s.view.issues[issueKey])
  if (!issue) return <>{issueKey}</>
  return (
    <Link className="mention issue-ref" to={path.issue(issue.key)} title={`${issue.key} ${issue.title}`}>
      <StatusIcon status={issue.status} />
      <span className="issue-ref-key">{issue.key}</span>
      <span className="issue-ref-title">{issue.title}</span>
    </Link>
  )
}
