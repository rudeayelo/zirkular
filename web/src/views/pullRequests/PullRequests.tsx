import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { useReplica } from '../../replica/store'
import { Icon } from '../../ui/icons'
import { RailSection } from '../issue/Rail'
import { linkPullRequest, unlinkPullRequest } from './actions'
import { GithubMark, PrIcon } from './icons'
import { describePullRequest, normalizePullRequest } from './links'
import '../../styles/pullRequests.css'

const NO_PRS: string[] = []

const PHONE_QUERY = '(max-width: 760px)'
const phone = () => window.matchMedia(PHONE_QUERY)
const onPhoneChange = (notify: () => void) => {
  const q = phone()
  q.addEventListener('change', notify)
  return () => q.removeEventListener('change', notify)
}
const useIsPhone = () => useSyncExternalStore(onPhoneChange, () => phone().matches)

export type PullRequestsPlace = 'rail' | 'phone'

/** Which issue's paste row is open. The phone's More sheet opens it for a section that is hidden while empty. */
const usePasteRow = create<{ issue: string | null }>(() => ({ issue: null }))
export const openPasteRow = (issue: string) => usePasteRow.setState({ issue })

/**
 * The section "Pull requests": paste a URL, it shows from the URL alone. It renders in one place only:
 * the `rail` on a wide screen, under the description (`phone`) on a phone, where it shows only with links or while pasting.
 */
export function PullRequestsRail({ issueKey, place }: { issueKey: string; place: PullRequestsPlace }) {
  const onPhone = useIsPhone()
  if (onPhone !== (place === 'phone')) return null
  return <Section issueKey={issueKey} hideEmpty={place === 'phone'} />
}

function Section({ issueKey, hideEmpty }: { issueKey: string; hideEmpty: boolean }) {
  const urls = useReplica((s) => s.view.issues[issueKey]?.pull_requests ?? NO_PRS)
  const adding = usePasteRow((s) => s.issue === issueKey)
  const setAdding = (open: boolean) => usePasteRow.setState((s) => (open ? { issue: issueKey } : s.issue === issueKey ? { issue: null } : s))
  if (hideEmpty && !urls.length && !adding) return null
  return (
    <RailSection
      title="Pull requests"
      className={hideEmpty ? 'pr-phone' : undefined}
      aside={
        urls.length > 0 &&
        !adding && (
          <button className="pr-plus" aria-label="Link a pull request" title="Link a pull request" onClick={() => setAdding(true)}>
            <Icon name="plus" size="sm" />
          </button>
        )
      }
    >
      {urls.map((url) => (
        <PrRow key={url} issueKey={issueKey} url={url} />
      ))}
      {adding ? (
        <PasteRow issueKey={issueKey} onClose={() => setAdding(false)} />
      ) : (
        !urls.length && (
          <button className="pr-add" onClick={() => setAdding(true)}>
            <Icon name="plus" size="sm" />
            Link a pull request
          </button>
        )
      )}
    </RailSection>
  )
}

function PrRow({ issueKey, url }: { issueKey: string; url: string }) {
  const pr = describePullRequest(url)
  return (
    <div className="pr-row">
      <a className="pr-link" href={pr.url} target="_blank" rel="noopener noreferrer" title={pr.url}>
        {pr.github ? <GithubMark /> : <PrIcon name="git-pull-request" />}
        <span className="pr-title">{pr.label}</span>
        <PrIcon name="external-link" className="pr-out" />
      </a>
      <button className="pr-x" onClick={() => void unlinkPullRequest(issueKey, pr.url)} aria-label={`Remove ${pr.label}`} title="Remove">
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
    onClose()
  }
  return (
    <div className="pr-paste">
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
          if (normalizePullRequest(pasted)) {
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
        <div className="pr-error" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
