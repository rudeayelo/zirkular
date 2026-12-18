import { useRelations } from './store'
import { RIcon } from './icons'
import './relations.css'

const NO_PRS: never[] = []

const usePrCount = (issueKey: string) => useRelations((s) => (s.prs[issueKey] ?? NO_PRS).length)

/** Whether an issue has a pull request mark, so a card knows whether it has a chips line. */
export const useHasPrMark = (issueKey: string) => usePrCount(issueKey) > 0

/** The pull request count on a card or a row. Mock · ZIR-22: goes when pull requests are real. */
export function PrMarks({ issueKey }: { issueKey: string }) {
  const prs = usePrCount(issueKey)
  if (!prs) return null
  return (
    <span className="rl-mark" data-tip={prs === 1 ? '1 pull request' : `${prs} pull requests`}>
      <RIcon name="git-pull-request" />
      {prs}
    </span>
  )
}
