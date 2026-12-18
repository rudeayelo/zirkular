import { Link } from 'react-router'
import { LINK, openBlockers, parentOf } from '../../replica/relations'
import { unlinkIssues } from '../../replica/linkActions'
import { useReplica } from '../../replica/store'
import { path } from '../../shell/routes'
import { Icon } from '../../ui/icons'
import { RIcon } from './RelationIcons'

/** "Sub-issue of ZIR-26 › title" above the title, and the quiet "Blocked by" line. */
export function RelationsTop({ issueKey }: { issueKey: string }) {
  const parentKey = useReplica((s) => parentOf(s.view, issueKey))
  const parent = useReplica((s) => (parentKey ? s.view.issues[parentKey] : undefined))
  const blocked = useReplica((s) => openBlockers(s.view, issueKey).join(','))
  const blockers = blocked ? blocked.split(',') : []
  const titles = useReplica((s) => s.view.issues)
  if (!parent && !blockers.length) return null
  return (
    <div className="rl-top">
      {parent && (
        <div className="rl-parent">
          <RIcon name="corner-down-right" />
          <span className="rl-parent-label">Sub-issue of</span>
          <Link to={path.issue(parent.key)} className="rl-parent-link">
            <span className="rl-key">{parent.key}</span>
            <span className="rl-sep">›</span>
            <span className="rl-title">{parent.title}</span>
          </Link>
          <button
            className="rl-x"
            aria-label={`Remove from ${parent.key}`}
            title="Remove from parent"
            onClick={() => void unlinkIssues({ kind: LINK.parent, from: issueKey, to: parent.key })}
          >
            <Icon name="x" size="sm" />
          </button>
        </div>
      )}
      {blockers.length > 0 && (
        <div className="rl-blocked">
          <RIcon name="ban" />
          <span>Blocked by</span>
          {blockers.map((k) => (
            <Link key={k} to={path.issue(k)} className="rl-blocker" title={titles[k]?.title}>
              {k}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
