import { useReplica } from '../../replica/store'
import { PrMark, usePullRequestCount } from '../../views/pullRequests/PrMark'
import { RIcon, ProgressRing } from './icons'
import { openBlockers, parentOf, progress } from './model'
import { useRelations } from './store'
import './relations.css'

function useMarks(issueKey: string) {
  const links = useRelations((s) => s.links)
  const prs = usePullRequestCount(issueKey)
  const view = useReplica((s) => s.view)
  const prog = progress(links, view, issueKey)
  const blockers = openBlockers(links, view, issueKey)
  return { prog, blockers, prs, any: !!prog || blockers.length > 0 || prs > 0 }
}

/** Whether an issue has a mark to show, so a card knows whether it has a chips line. */
export const useHasMarks = (issueKey: string) => useMarks(issueKey).any

/** `› Parent title`, in gray after the key, for a sub-issue. Renders nothing for any other issue. */
export function ParentCrumb({ issueKey }: { issueKey: string }) {
  const parent = useRelations((s) => parentOf(s.links, issueKey))
  const title = useReplica((s) => (parent ? s.view.issues[parent]?.title : undefined))
  if (!parent || title === undefined) return null
  return (
    <span className="parent-crumb" data-tip={`Sub-issue of ${parent} ${title}`}>
      <span className="sep">›</span>
      <span className="pc-t">{title}</span>
    </span>
  )
}

/**
 * The small marks on a card or a row: sub-issue progress "2/5", a quiet blocked mark, and the
 * pull request count. Renders nothing for an issue without any. Drop it into the chips line.
 */
export function RelationMarks({ issueKey }: { issueKey: string }) {
  const { prog, blockers, any } = useMarks(issueKey)
  if (!any) return null
  return (
    <>
      {prog && (
        <span className="rl-mark" data-tip={`${prog.done} of ${prog.total} sub-issues finished`}>
          <ProgressRing done={prog.done} total={prog.total} />
          {prog.done}/{prog.total}
        </span>
      )}
      {blockers.length > 0 && (
        <span className="rl-mark" data-tip={`Blocked by ${blockers.join(', ')}`} aria-label={`Blocked by ${blockers.join(', ')}`}>
          <RIcon name="ban" />
        </span>
      )}
      <PrMark issueKey={issueKey} />
    </>
  )
}
