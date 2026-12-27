import { useState } from 'react'
import { reopenRequest } from '../../replica/actions'
import { settledRequest, useReplica } from '../../replica/store'
import type { AgentRequest, Answer, AnswerBlock, BlockValue } from '../../replica/types'
import { useSession } from '../../session'
import { Icon } from '../../ui/icons'
import { AvById, useMember } from '../../ui/people'
import { abs, relLong, useNow } from '../../ui/time'
import { showToast } from '../../ui/toast'
import { answerBlocks } from './blocks'
import { DiffView, DRAFT_ICON, DRAFT_LABEL } from './controls'
import { changeCount } from './diff'
import { blockSummary, mayReopen, summarize } from './draft'
import { Rich } from '../../ui/rich'
import { Img } from './media'

const HISTORY_SUMMARY_MAX = 90
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** Words the human wrote, read as the Markdown they are. */
function Note({ text }: { text: string }) {
  return (
    <blockquote className="rq-note">
      <Rich text={text} />
    </blockquote>
  )
}

function Decided({ approved, children }: { approved: boolean; children: React.ReactNode }) {
  return (
    <div className="rq-ans-line">
      <Icon name={approved ? 'check' : 'x'} size="sm" />
      <b>{children}</b>
    </div>
  )
}

/** What was decided about a draft, with its changes when it was approved with some. */
function DraftAnswer({ b, v }: { b: Extract<AnswerBlock, { type: 'draft' }>; v: Extract<BlockValue, { type: 'draft' }> }) {
  const after = v.text ?? b.text
  const n = changeCount(b.text, after)
  return (
    <div className="rq-ans-block">
      <Decided approved={v.approved}>{!v.approved ? 'Rejected' : n ? `Approved with ${plural(n, 'change')}` : 'Approved as written'}</Decided>
      {v.approved && n > 0 && (
        <div className="rq-doc diff">
          <div className="rq-doc-head">
            <Icon name={DRAFT_ICON(b)} size="sm" />
            <span className="rq-doc-label">{DRAFT_LABEL(b)}</span>
            <span className="sp" />
            <span className="rq-legend">
              <ins>added</ins> <del>removed</del>
            </span>
          </div>
          <DiffView before={b.text} after={after} />
        </div>
      )}
      {v.note && <Note text={v.note} />}
    </div>
  )
}

/** One block's answer, shown in full: the design picked, the draft with its changes. */
function BlockAnswer({ b, v }: { b: AnswerBlock; v: BlockValue }) {
  if (v.type === 'draft' && b.type === 'draft') return <DraftAnswer b={b} v={v} />
  if (v.type === 'approval')
    return (
      <div className="rq-ans-block">
        <Decided approved={v.approved}>{v.approved ? 'Approved' : 'Rejected'}</Decided>
        {v.note && <Note text={v.note} />}
      </div>
    )
  if (v.type === 'variants' && b.type === 'variants') {
    const o = b.options.find((x) => x.id === v.option)
    return (
      <div className="rq-ans-block">
        <Decided approved>{o?.label ?? v.label}</Decided>
        {o?.image && <Img className="rq-ans-pic" attachment={o.image} alt={o.label} />}
      </div>
    )
  }
  if (v.type === 'free_text')
    return (
      <div className="rq-ans-block">
        <div className="rq-ans-line">
          <Icon name="check" size="sm" />
          {b.label && <span className="rq-ans-k">{b.label}</span>}
        </div>
        <Note text={v.text} />
      </div>
    )
  return (
    <div className="rq-ans-block">
      <div className="rq-ans-line">
        <Icon name="check" size="sm" />
        {b.label && <span className="rq-ans-k">{b.label}</span>}
        <b>{blockSummary(b, v)}</b>
      </div>
    </div>
  )
}

/** What the agent gets back, as the line in the issue's activity reads it. */
function HistoryLine({ r, a }: { r: AgentRequest; a: Answer }) {
  const by = useMember(a.by)
  const from = useMember(r.from)
  return (
    <div className="rq-history">
      <div className="rq-history-k">In {r.issue_key}’s activity</div>
      <div className="rq-history-line">
        <AvById id={a.by} size="s16" />
        <span>
          <b>{by?.short}</b> answered <b>{from?.short}</b>: <span className="q">{r.title}</span>
          <span className="arrow"> → </span>
          <span className="a">{clip(summarize(r, a), HISTORY_SUMMARY_MAX)}</span>
        </span>
        <span className="time" data-tip={abs(a.at)}>
          {relLong(a.at)}
        </span>
      </div>
    </div>
  )
}

/** The answer as sent: what was decided, in full, the history line, and the JSON the agent reads. */
export function AnsweredView({ r, a }: { r: AgentRequest; a: Answer }) {
  const me = useSession((s) => s.member?.id)
  const from = useMember(r.from)
  const by = useMember(a.by)
  const now = useNow()
  const [json, setJson] = useState(false)
  const settled = useReplica((s) => settledRequest(s, r.id))
  const reopen = async () => {
    if (!(await reopenRequest(r.id))) showToast('The answer could not be taken back', 'x')
  }
  const mine = a.by === me
  return (
    <div className="rq-answered">
      <div className="rq-answered-head">
        <AvById id={a.by} size="s16" />
        <span>
          {a.via === 'elsewhere' ? (
            <>
              {by?.short} recorded an answer given elsewhere
              {a.where && <span className="rq-via"> · {a.where}</span>}{' '}
            </>
          ) : (
            <>{mine ? 'You' : by?.short} answered </>
          )}
          <span className="time" data-tip={abs(a.at)}>
            {relLong(a.at)}
          </span>
          {a.words && <span className="rq-via"> · in {mine ? 'your' : 'their'} own words</span>}
        </span>
        <span className="sp" />
        {mayReopen(a, me, now) && (
          <button className="rq-link" onClick={() => void reopen()} title="Take the answer back: the request is open again">
            <Icon name="undo-2" size="sm" />
            Reopen
          </button>
        )}
      </div>
      {a.words ? (
        <div className="rq-ans-block">
          <Note text={a.words} />
        </div>
      ) : (
        answerBlocks(r).map((b) => {
          const v = a.values?.[b.id]
          return v ? <BlockAnswer key={b.id} b={b} v={v} /> : null
        })
      )}
      <HistoryLine r={r} a={a} />
      <button className="rq-json-toggle" onClick={() => setJson((j) => !j)} aria-expanded={json}>
        <Icon name={json ? 'chevron-down' : 'chevron-right'} size="sm" />
        What {from?.short ?? 'the agent'} receives
      </button>
      {json &&
        (settled?.answer ? (
          <pre className="rq-json">{JSON.stringify({ id: settled.id, state: settled.state, answer: settled.answer }, null, 2)}</pre>
        ) : (
          <div className="rq-json-wait">On its way…</div>
        ))}
    </div>
  )
}
