import { useReplica } from '../../replica/store'
import { RIcon, ProgressRing } from './icons'
import { openBlockers, progress } from './model'
import { useRelations } from './store'
import './relations.css'

const NO_PRS: never[] = []

/**
 * The small marks on a card or a row: sub-issue progress "2/5", a quiet blocked mark, and the
 * pull request count. Renders nothing for an issue without any. Drop it into the chips line.
 */
export function RelationMarks({ issueKey }: { issueKey: string }) {
  const links = useRelations((s) => s.links)
  const prs = useRelations((s) => (s.prs[issueKey] ?? NO_PRS).length)
  const view = useReplica((s) => s.view)
  const prog = progress(links, view, issueKey)
  const blockers = openBlockers(links, view, issueKey)
  if (!prog && !blockers.length && !prs) return null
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
      {prs > 0 && (
        <span className="rl-mark" data-tip={prs === 1 ? '1 pull request' : `${prs} pull requests`}>
          <RIcon name="git-pull-request" />
          {prs}
        </span>
      )}
    </>
  )
}
