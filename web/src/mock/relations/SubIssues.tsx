import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { Link, useNavigate } from 'react-router'
import { useReplica } from '../../replica/store'
import { path } from '../../shell/routes'
import { Icon, StatusIcon } from '../../ui/icons'
import { AvById } from '../../ui/people'
import { MenuButton } from '../../views/IssueRow'
import { MockPill } from '../MockPill'
import { showToast } from '../../ui/toast'
import { addSubIssue, NEW_SUB_STATUS, unlink } from './actions'
import { RIcon } from './icons'
import { openBlockers, parentOf, progress, subIssues } from './model'
import { useRelations } from './store'
import './relations.css'

const MOCK_ISSUE = 'ZIR-26'

/** Which issue page has its "new sub-issue" row open, so the palette can open it too. */
const useSubAdd = create<{ issue: string | null; set: (issue: string | null) => void }>((set) => ({ issue: null, set: (issue) => set({ issue }) }))

/** The palette's "Add sub-issue": opens the title row on the issue page, unless this is itself a sub-issue. */
export function startSubIssue(issueKey: string) {
  const parent = parentOf(useRelations.getState().links, issueKey)
  if (parent) return showToast(`${issueKey} is a sub-issue of ${parent}. Sub-issues go one level deep.`, 'x')
  useSubAdd.getState().set(issueKey)
}

/** "Sub-issue of ZIR-26 › title" above the title, and the quiet "Blocked by" line. */
export function RelationsTop({ issueKey }: { issueKey: string }) {
  const links = useRelations((s) => s.links)
  const view = useReplica((s) => s.view)
  const parentKey = parentOf(links, issueKey)
  const parent = parentKey ? view.issues[parentKey] : undefined
  const blockers = openBlockers(links, view, issueKey)
  if (!parent && !blockers.length) return null
  return (
    <div className="rl-top">
      {parent && (
        <div className="rl-parent">
          <RIcon name="corner-down-right" />
          <span>Sub-issue of</span>
          <Link to={path.issue(parent.key)} className="rl-parent-link">
            <span className="rl-key">{parent.key}</span>
            <span className="rl-sep">›</span>
            <span className="rl-title">{parent.title}</span>
          </Link>
          <button
            className="rl-x"
            aria-label={`Remove from ${parent.key}`}
            title="Remove from parent"
            onClick={() => unlink({ kind: 'sub', from: parent.key, to: issueKey })}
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
            <Link key={k} to={path.issue(k)} className="rl-blocker" title={view.issues[k]?.title}>
              {k}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

/** The sub-issues under the description, with "+ Add sub-issues". A sub-issue has none: one level only. */
export function SubIssues({ issueKey }: { issueKey: string }) {
  const links = useRelations((s) => s.links)
  const view = useReplica((s) => s.view)
  const adding = useSubAdd((s) => s.issue === issueKey)
  const setAdding = (on: boolean) => useSubAdd.getState().set(on ? issueKey : null)
  const [pending, setPending] = useState<string[]>([])
  if (parentOf(links, issueKey)) return null
  const keys = subIssues(links, issueKey).filter((k) => view.issues[k])
  const prog = progress(links, view, issueKey)

  const add = async (title: string) => {
    setPending((p) => [...p, title])
    await addSubIssue(issueKey, title)
    setPending((p) => {
      const i = p.indexOf(title)
      return i < 0 ? p : [...p.slice(0, i), ...p.slice(i + 1)]
    })
  }

  return (
    <section className="rl-subs" aria-label="Sub-issues">
      {(keys.length > 0 || pending.length > 0) && (
        <div className="rl-subs-h">
          <h2>Sub-issues</h2>
          {prog && (
            <>
              <span className="rl-progress">
                {prog.done} of {prog.total}
              </span>
              <span className="rl-bar" aria-hidden="true">
                <span style={{ width: `${(prog.done / prog.total) * 100}%` }} />
              </span>
            </>
          )}
          <MockPill issue={MOCK_ISSUE} />
        </div>
      )}
      <div className="rl-sub-list">
        {keys.map((k) => (
          <SubRow key={k} parentKey={issueKey} issueKey={k} />
        ))}
        {pending.map((t, i) => (
          <div className="rl-sub-row pending" key={`p${i}`}>
            <span />
            <StatusIcon status={NEW_SUB_STATUS} />
            <span className="rl-title">{t}</span>
          </div>
        ))}
        {adding && <NewSubRow onAdd={add} onClose={() => setAdding(false)} />}
      </div>
      {!adding && (
        <div className="rl-add-line">
          <button className="rl-add" onClick={() => setAdding(true)}>
            <Icon name="plus" size="sm" />
            Add sub-issues
          </button>
          {!keys.length && !pending.length && <MockPill issue={MOCK_ISSUE} />}
        </div>
      )}
    </section>
  )
}

function SubRow({ parentKey, issueKey }: { parentKey: string; issueKey: string }) {
  const navigate = useNavigate()
  const issue = useReplica((s) => s.view.issues[issueKey])
  if (!issue) return null
  return (
    <div
      className="rl-sub-row"
      role="link"
      tabIndex={-1}
      onClick={(e) => {
        if (!(e.target as Element).closest('a,button')) void navigate(path.issue(issueKey))
      }}
    >
      <Link to={path.issue(issueKey)} className="rl-key">
        {issueKey}
      </Link>
      <MenuButton kind="status" issueKey={issueKey} className="rl-hit" title="Change status" label={`Status of ${issueKey}. Change`}>
        <StatusIcon status={issue.status} />
      </MenuButton>
      <Link to={path.issue(issueKey)} className="rl-title">
        {issue.title}
      </Link>
      <MenuButton kind="assignee" issueKey={issueKey} className="rl-hit av-hit" title="Change assignee" label={`Assignee of ${issueKey}. Change`}>
        <AvById id={issue.assignee_id} size="s16" />
      </MenuButton>
      <button
        className="rl-x"
        aria-label={`Remove ${issueKey} from ${parentKey}`}
        title="Remove from this issue"
        onClick={() => unlink({ kind: 'sub', from: parentKey, to: issueKey })}
      >
        <Icon name="x" size="sm" />
      </button>
    </div>
  )
}

/** Title only. Enter adds it and opens the next row; Esc or leaving an empty row closes it. */
function NewSubRow({ onAdd, onClose }: { onAdd: (title: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  useEffect(() => ref.current?.focus(), [])
  return (
    <div className="rl-sub-row new">
      <span />
      <StatusIcon status={NEW_SUB_STATUS} />
      <input
        ref={ref}
        value={title}
        placeholder="Sub-issue title"
        aria-label="Sub-issue title"
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => !title.trim() && onClose()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            onClose()
          } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            const t = title.trim()
            if (!t) return onClose()
            setTitle('')
            onAdd(t)
          }
        }}
      />
    </div>
  )
}
