import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useReplica } from '../replica/store'
import type { AgentRequest } from '../replica/types'
import { useSession } from '../session'
import { Topbar } from '../shell/Topbar'
import { path } from '../shell/routes'
import { Chevron, Icon } from '../ui/icons'
import { useMember } from '../ui/people'
import { isMobile, usePhone, useUi } from '../ui/state'
import { useNow } from '../ui/time'
import { Detail, Row } from './decision/Detail'
import { AgendaDetail } from './inboxGroup/Agenda'
import { GroupRow } from './inboxGroup/shared'
import { answeredCount, entryFor, groupInbox, splitAnswered, type InboxEntry } from './requestGroups'

const LEAVE_MS = 240
const PAGE_SIZE = 25

/** The request an entry opens on: itself, or the first of a group still waiting. */
const firstOf = (e: InboxEntry): AgentRequest => (e.kind === 'one' ? e.request : (e.requests.find((r) => r.state === 'pending') ?? e.requests[0]!))

const viewerOpen = () => !!document.querySelector('.rq-viewer')

export function Inbox() {
  const { id } = useParams()
  const navigate = useNavigate()
  const me = useSession((s) => s.member!.id)
  const requests = useReplica((s) => s.view.requests)
  const { pending, answered } = useMemo(() => groupInbox(Object.values(requests), me), [requests, me])
  const open = useUi((s) => s.answeredOpen)
  const toggleAnswered = useUi((s) => s.toggleAnswered)
  const [leaving, setLeaving] = useState<string | null>(null)
  // The request just answered stays on screen; Next (J) goes on to the one that followed it.
  const [justSent, setJustSent] = useState<{ id: string; at: number } | null>(null)
  const [pages, setPages] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const phone = usePhone()
  const now = useNow()
  const { recent, older } = useMemo(() => splitAnswered(answered, now), [answered, now])
  const visibleAnswered = useMemo(() => [...recent, ...older.slice(0, PAGE_SIZE * pages)], [recent, older, pages])
  const moreAnswered = older.length > PAGE_SIZE * pages

  // An answer leaves the list with a short collapse; until then it stays where it was.
  const gone = leaving && !pending.some((e) => e.id === leaving) ? answered.find((e) => e.id === leaving) : undefined
  const shown = gone ? [...pending, gone] : pending
  const selected = id ? entryFor(id, [...pending, ...answered], requests, me) : !isMobile() ? pending[0] : undefined
  const selId = selected?.id
  const to = (target?: string) => path.inbox(target)
  const collapse = (entryId: string, then: () => void) => {
    setLeaving(entryId)
    // The collapse runs on the item the list still shows.
    requestAnimationFrame(() => {
      const finish = () => {
        setLeaving(null)
        then()
      }
      const el = listRef.current?.querySelector<HTMLElement>(`[data-item="${entryId}"]`)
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

  const entryTarget = (e: InboxEntry) => e.id

  const sent = (r: AgentRequest) => {
    setJustSent({ id: r.id, at: Math.max(0, pending.findIndex((e) => e.id === r.id)) })
    void navigate(to(r.id), { replace: true })
    collapse(r.id, () => {})
  }
  const after = justSent && justSent.id === selId && !pending.some((e) => e.id === selId) ? pending[Math.min(justSent.at, pending.length - 1)] : undefined
  // The last answer of a group: the agenda stays, with what was answered, while the row moves to Answered.
  const groupSent = (groupId: string) => {
    void navigate(to(groupId), { replace: true })
    collapse(groupId, () => {})
  }

  const all = [...pending, ...(open ? visibleAnswered : [])]
  const step = useCallback(
    (dir: 1 | -1) => {
      if (dir === 1 && after) return void navigate(to(after.id))
      if (!all.length) return
      const at = all.findIndex((x) => x.id === selId)
      const next = all[Math.max(0, Math.min(all.length - 1, at + dir))]
      if (next && next.id !== selId) void navigate(to(entryTarget(next)))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pending, visibleAnswered, open, selId, after, navigate],
  )

  useEffect(() => {
    if (selected?.kind === 'group') return // its detail takes the keys between requests
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(input|textarea|select)$/i.test(t.tagName) || viewerOpen()) return
      const k = e.key.toLowerCase()
      const dir = k === 'j' || k === 'arrowdown' ? 1 : k === 'k' || k === 'arrowup' ? -1 : 0
      if (!dir || (!all.length && !after) || e.repeat) return
      e.preventDefault()
      step(dir)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, selected?.kind]) // eslint-disable-line react-hooks/exhaustive-deps

  const asker = selected ? (selected.kind === 'one' ? selected.request.from : selected.requests[0]!.from) : null
  const crumbs =
    id && selected ? (
      <>
        <Link className="hide-m" to={to()}>
          Inbox
        </Link>
        <span className="sep hide-m">/</span>
        <b>{asker && <Short id={asker} />}</b>
      </>
    ) : (
      <b>Inbox</b>
    )
  const counter =
    selected?.kind === 'group' ? (
      <span className="top-count num show-m" role="status">
        {answeredCount(selected.requests)} of {selected.requests.length} answered
      </span>
    ) : undefined
  const row = (e: InboxEntry, done?: boolean) =>
    e.kind === 'one' ? (
      <Row key={e.id} r={e.request} on={e.id === selId} to={to(e.id)} leaving={e.id === leaving} />
    ) : (
      <GroupRow key={e.id} g={e} on={e.id === selId} done={done} leaving={e.id === leaving} />
    )

  return (
    <>
      <Topbar
        crumbs={crumbs}
        right={counter}
        back={id ? to() : undefined}
        root={!id}
      />
      <div className="content">
        <div className={'inbox rq-inbox' + (id ? ' has-sel' : '')}>
          <div className="ib-list rq-list" id="list" ref={listRef}>
            {shown.length ? (
              shown.map((e) => row(e))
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
                {open && visibleAnswered.map((e) => row(e, true))}
                {open && moreAnswered && (
                  <button className="ib-more" onClick={() => setPages((p) => p + 1)}>
                    Load more
                  </button>
                )}
              </>
            )}
          </div>
          {selected?.kind === 'one' ? (
            <Detail
              key={selected.id}
              r={selected.request}
              phone={phone}
              onSent={sent}
              next={after && firstOf(after)}
              onNext={after && (() => void navigate(to(after.id)))}
            />
          ) : selected ? (
            <AgendaDetail key={selected.id} g={selected} onAllSent={() => groupSent(selected.id)} onEdge={step} />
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
