import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { RailSection } from '../../views/issue/Rail'
import { AvLink, NameLink } from '../../ui/people'
import { Icon } from '../../ui/icons'
import { abs, rel } from '../../ui/time'
import { MockPill } from '../MockPill'
import { linkPullRequest, unlinkPullRequest } from './actions'
import { GithubMark, RIcon } from './icons'
import { parsePullRequest } from './pullRequests'
import { useRelations } from './store'
import './relations.css'

const MOCK_ISSUE = 'ZIR-22'
const NO_PRS: never[] = []

/** Which issue's paste row is open. The phone's More sheet opens it for a section that is hidden while empty. */
const usePasteRow = create<{ issue: string | null }>(() => ({ issue: null }))
export const openPasteRow = (issue: string) => usePasteRow.setState({ issue })

/** The rail section "Pull requests": paste a URL, it renders from the URL alone. On a phone it shows only with links or while pasting. */
export function PullRequestsRail({ issueKey, hideEmpty }: { issueKey: string; hideEmpty?: boolean }) {
  const prs = useRelations((s) => s.prs[issueKey] ?? NO_PRS)
  const adding = usePasteRow((s) => s.issue === issueKey)
  const setAdding = (open: boolean) => usePasteRow.setState((s) => (open ? { issue: issueKey } : s.issue === issueKey ? { issue: null } : s))
  if (hideEmpty && !prs.length && !adding) return null
  return (
    <RailSection
      title="Pull requests"
      aside={
        <>
          <MockPill issue={MOCK_ISSUE} />
          {prs.length > 0 && !adding && (
            <button className="rl-plus" aria-label="Link a pull request" title="Link a pull request" onClick={() => setAdding(true)}>
              <Icon name="plus" size="sm" />
            </button>
          )}
        </>
      }
    >
      {prs.map((p) => (
        <PrRow key={p.url} issueKey={issueKey} url={p.url} />
      ))}
      {adding ? (
        <PasteRow issueKey={issueKey} onClose={() => setAdding(false)} />
      ) : (
        !prs.length && (
          <button className="rl-add-row" onClick={() => setAdding(true)}>
            <Icon name="plus" size="sm" />
            Link a pull request
          </button>
        )
      )}
    </RailSection>
  )
}

function PrRow({ issueKey, url }: { issueKey: string; url: string }) {
  const pr = parsePullRequest(url)
  if (!pr) return null
  return (
    <div className="rl-rel-row">
      <a className="rl-rel-link rl-pr" href={pr.url} target="_blank" rel="noopener noreferrer" title={pr.url}>
        {pr.github ? <GithubMark /> : <RIcon name="git-pull-request" />}
        <span className="rl-title">{pr.label}</span>
        <RIcon name="external-link" className="rl-out" />
      </a>
      <button className="rl-x" onClick={() => unlinkPullRequest(issueKey, pr.url)} aria-label={`Remove ${pr.label}`} title="Remove">
        <Icon name="x" size="sm" />
      </button>
    </div>
  )
}

/** Enter adds the link; pasting a whole link adds it at once. */
function PasteRow({ issueKey, onClose }: { issueKey: string; onClose: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  useEffect(() => ref.current?.focus(), [])
  const submit = (raw: string) => {
    if (!raw.trim()) return onClose()
    const problem = linkPullRequest(issueKey, raw)
    if (problem) return setError(problem)
    setText('')
    setError(null)
    onClose()
  }
  return (
    <div className="rl-paste">
      <input
        ref={ref}
        value={text}
        placeholder="Paste a pull request link"
        aria-label="Pull request link"
        aria-invalid={!!error}
        inputMode="url"
        onChange={(e) => {
          setText(e.target.value)
          setError(null)
        }}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData('text')
          if (parsePullRequest(pasted)) {
            e.preventDefault()
            submit(pasted)
          }
        }}
        onBlur={() => !text.trim() && onClose()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            onClose()
          } else if (e.key === 'Enter') {
            e.preventDefault()
            submit(text)
          }
        }}
      />
      {error && (
        <div className="rl-error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}

/** "Unai linked PR uesteibar/zirkular #12" lines, in the activity of the issue. */
export function PrActivity({ issueKey, newest }: { issueKey: string; newest: boolean }) {
  const notes = useRelations((s) => s.notes)
  const mine = notes.filter((n) => n.issue === issueKey)
  return (
    <>
      {(newest ? [...mine].reverse() : mine).map((n) => (
          <div className="ev" key={n.id}>
            <AvLink id={n.actor} />
            <span className="ev-in">
              <NameLink id={n.actor} /> {n.verb} PR{' '}
              <a className="rl-ev-pr" href={n.url} target="_blank" rel="noopener noreferrer">
                {n.label}
              </a>{' '}
              <span className="t" data-tip={abs(n.at)}>
                · {rel(n.at)}
              </span>
            </span>
          </div>
        ))}
    </>
  )
}
