import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useShallow } from 'zustand/react/shallow'
import { answeredFor, pendingFor } from '../replica/select'
import { useReplica } from '../replica/store'
import type { AgentRequest } from '../replica/types'
import { useSession } from '../session'
import { Topbar } from '../shell/Topbar'
import { path } from '../shell/routes'
import { Chevron, Icon, StatusIcon } from '../ui/icons'
import { Av, AvLink, NameLink, useMember } from '../ui/people'
import { Rich } from '../ui/rich'
import { isMobile, useUi } from '../ui/state'
import { abs, rel, relLong, useNow } from '../ui/time'
import { AnswerControls, AnswerText, ASKS, TYPE_LABEL } from './requests'

const LEAVE_MS = 240

function Item({ r, on, done, leaving }: { r: AgentRequest; on: boolean; done?: boolean; leaving?: boolean }) {
  const from = useMember(r.from)
  const issue = useReplica((s) => s.view.issues[r.issue_key])
  const at = done && r.answer ? r.answer.at : r.created_at
  return (
    <Link
      className={'ib-item' + (on ? ' on' : '') + (done ? ' done' : '')}
      to={path.inbox(r.id)}
      data-item={r.id}
      aria-hidden={leaving || undefined}
    >
      <Av member={from} size="s28" />
      <div style={{ minWidth: 0 }}>
        <div className="ib-l1">
          <b>{from?.short}</b>
          <span>{TYPE_LABEL[r.type]}</span>
          <span className="time" data-tip={abs(at)}>
            {rel(at)}
          </span>
        </div>
        <div className="ib-l2">{r.title}</div>
        {issue && (
          <div className="ib-l3">
            <StatusIcon status={issue.status} />
            <span className="key">{issue.key}</span>
            <span>{issue.title}</span>
          </div>
        )}
      </div>
    </Link>
  )
}

function Detail({ r, onSent, onUndo }: { r: AgentRequest; onSent: (r: AgentRequest) => void; onUndo: (r: AgentRequest) => void }) {
  const issue = useReplica((s) => s.view.issues[r.issue_key])
  const epic = useReplica((s) => (issue?.epic_id ? s.view.epics[issue.epic_id] : undefined))
  return (
    <div className="ib-detail">
      <div className="ib-inner">
        <div className="ib-from">
          <AvLink id={r.from} size="s28" />
          <span className="ev-in">
            <NameLink id={r.from} /> {ASKS[r.type]}
          </span>
          <span className="time" data-tip={abs(r.created_at)}>
            {relLong(r.created_at)}
          </span>
        </div>
        <h1>{r.title}</h1>
        <div className="ib-body">
          <Rich text={r.body} />
        </div>
        {issue && (
          <Link className="ib-issue" to={path.issue(issue.key)}>
            <StatusIcon status={issue.status} />
            <span className="key">{issue.key}</span>
            <span className="r-title">
              <span>{issue.title}</span>
            </span>
            {epic && (
              <span className="chip">
                <Icon name="layers" />
                {epic.name}
              </span>
            )}
            <Icon name="chevron-right" size="sm" />
          </Link>
        )}
        {r.state === 'pending' ? (
          <AnswerControls key={r.id} r={r} keys onSent={onSent} onUndo={onUndo} />
        ) : (
          r.answer && (
            <div className="ib-answered">
              <div>
                <AnswerText r={r} />{' '}
                <span style={{ color: 'var(--t3)' }} data-tip={abs(r.answer.at)}>
                  · {relLong(r.answer.at)}
                </span>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  )
}

export function Inbox() {
  const { id } = useParams()
  const navigate = useNavigate()
  const me = useSession((s) => s.member!.id)
  const pending = useReplica(useShallow((s) => pendingFor(s.view, me)))
  const answered = useReplica(useShallow((s) => answeredFor(s.view, me)))
  const requests = useReplica((s) => s.view.requests)
  const open = useUi((s) => s.answeredOpen)
  const toggleAnswered = useUi((s) => s.toggleAnswered)
  const [leaving, setLeaving] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  useNow()

  // An answer leaves the list with a short collapse; until then it stays where it was.
  const shown = leaving && !pending.some((r) => r.id === leaving) && requests[leaving] ? [...pending, requests[leaving]!].sort((a, b) => a.created_at - b.created_at) : pending
  const selected = id ? requests[id] : !isMobile() ? pending[0] : undefined
  const selId = selected?.id

  const sent = (r: AgentRequest) => {
    const next = pending.find((x) => x.id !== r.id)
    const finish = () => {
      setLeaving(null)
      void navigate(next && !isMobile() ? path.inbox(next.id) : path.inbox())
    }
    setLeaving(r.id)
    // The collapse runs on the item the list still shows.
    requestAnimationFrame(() => {
      const el = listRef.current?.querySelector<HTMLElement>(`[data-item="${r.id}"]`)
      if (!el || !el.offsetParent) return finish()
      el.style.overflow = 'hidden'
      const anim = el.animate(
        [
          { height: el.offsetHeight + 'px', opacity: 1 },
          { height: '0px', opacity: 0, paddingTop: '0px', paddingBottom: '0px' },
        ],
        { duration: LEAVE_MS, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
      )
      anim.onfinish = finish
    })
  }
  const undone = (r: AgentRequest) => void navigate(path.inbox(r.id))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(input|textarea|select)$/i.test(t.tagName)) return
      const k = e.key.toLowerCase()
      if (k !== 'j' && k !== 'k') return
      const all = [...pending, ...(open ? answered : [])]
      if (!all.length) return
      const at = all.findIndex((x) => x.id === selId)
      const next = all[Math.max(0, Math.min(all.length - 1, at + (k === 'j' ? 1 : -1)))]
      if (next) {
        e.preventDefault()
        void navigate(path.inbox(next.id))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pending, answered, open, selId, navigate])

  const crumbs =
    id && selected ? (
      <>
        <Link className="hide-m" to={path.inbox()}>
          Inbox
        </Link>
        <span className="sep hide-m">/</span>
        <b>{requests[selected.id] && <Short id={selected.from} />}</b>
      </>
    ) : (
      <b>Inbox</b>
    )

  return (
    <>
      <Topbar crumbs={crumbs} back={id ? path.inbox() : undefined} root={!id} />
      <div className="content">
        <div className={'inbox' + (id ? ' has-sel' : '')}>
          <div className="ib-list" id="list" ref={listRef}>
            {shown.length ? (
              shown.map((r) => <Item key={r.id} r={r} on={r.id === selId} leaving={r.id === leaving} />)
            ) : (
              <div className="empty" style={{ height: 'auto', padding: '56px 24px' }}>
                <div>
                  <Icon name="inbox" />
                  <h2>Nothing needs you</h2>
                  <p>Agent requests land here.</p>
                </div>
              </div>
            )}
            {answered.length > 0 && (
              <>
                <button className="ib-sec" onClick={toggleAnswered} aria-expanded={open}>
                  <Chevron open={open} small />
                  Answered <span className="num" style={{ fontWeight: 400 }}>{answered.length}</span>
                </button>
                {open && answered.map((r) => <Item key={r.id} r={r} on={r.id === selId} done />)}
              </>
            )}
          </div>
          {selected ? (
            <Detail r={selected} onSent={sent} onUndo={undone} />
          ) : (
            <div className="ib-detail">
              <div className="empty">
                <div>
                  <Icon name="inbox" />
                  <h2>{pending.length ? 'Pick a request' : 'All clear'}</h2>
                  <p>{pending.length ? 'Use J and K to move through the list.' : 'You answered everything.'}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function Short({ id }: { id: string }) {
  return <>{useMember(id)?.short}</>
}
