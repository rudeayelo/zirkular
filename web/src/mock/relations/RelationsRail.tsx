import { Link } from 'react-router'
import { useReplica } from '../../replica/store'
import type { Replica } from '../../replica/types'
import { path } from '../../shell/routes'
import { Icon, StatusIcon } from '../../ui/icons'
import { openMenu, type MenuItem } from '../../ui/menu'
import { MockPill } from '../MockPill'
import { RailSection } from '../../views/issue/Rail'
import { linkIssues, markDuplicate, unlink } from './actions'
import { linkProblemNote, relationsOf, type Link as IssueLink, type LinkKind } from './model'
import { useRelations } from './store'
import './relations.css'

const MOCK_ISSUE = 'ZIR-25'

type Kind = 'blocked_by' | 'blocks' | 'related' | 'duplicate'

/** What each choice means as a link: who is `from` and who is `to`. */
const KINDS: { id: Kind; label: string; menu: string }[] = [
  { id: 'blocked_by', label: 'Blocked by', menu: 'Blocked by…' },
  { id: 'blocks', label: 'Blocks', menu: 'Blocks…' },
  { id: 'related', label: 'Related to', menu: 'Related to…' },
  { id: 'duplicate', label: 'Duplicate of', menu: 'Duplicate of…' },
]

function asLink(kind: Kind, me: string, other: string): { kind: LinkKind; from: string; to: string } {
  switch (kind) {
    case 'blocked_by':
      return { kind: 'blocks', from: other, to: me }
    case 'blocks':
      return { kind: 'blocks', from: me, to: other }
    case 'related':
      return { kind: 'related', from: me, to: other }
    case 'duplicate':
      return { kind: 'duplicate', from: me, to: other }
  }
}

function issueItems(r: Replica, links: IssueLink[], kind: Kind, me: string): MenuItem[] {
  return Object.values(r.issues)
    .filter((i) => i.key !== me)
    .sort((a, b) => b.updated_at - a.updated_at)
    .map((i) => {
      const l = asLink(kind, me, i.key)
      const problem = linkProblemNote(links, r, l.kind, l.from, l.to)
      return {
        id: i.key,
        label: `${i.key} ${i.title}`,
        lead: <StatusIcon status={i.status} />,
        disabled: !!problem,
        reason: problem?.line,
        note: problem?.note,
      }
    })
}

/** Step one: which relation. Step two: which issue, searched by key or title. */
function openKindMenu(anchor: Element, me: string) {
  openMenu(anchor, {
    sig: `rel-kind:${me}`,
    kind: 'pick',
    title: 'Add relation',
    search: false,
    items: KINDS.map((k) => ({ id: k.id, label: k.menu })),
    selected: () => [],
    onPick: (id) => setTimeout(() => pickIssue(anchor, me, id as Kind)),
  })
}

function pickIssue(anchor: Element, me: string, kind: Kind) {
  const label = KINDS.find((k) => k.id === kind)!.label
  const live = () => ({ r: useReplica.getState().view, links: useRelations.getState().links })
  openMenu(anchor, {
    sig: `rel-issue:${me}:${kind}`,
    kind: 'pick',
    title: label,
    items: issueItems(live().r, live().links, kind, me),
    itemsNow: () => issueItems(live().r, live().links, kind, me),
    selected: () => [],
    placeholder: `${label}… key or title`,
    onPick: (other) => {
      if (kind === 'duplicate') void markDuplicate(me, other)
      else {
        const l = asLink(kind, me, other)
        linkIssues(l.kind, l.from, l.to)
      }
    },
  })
}

function RelRow({ issueKey, remove }: { issueKey: string; remove: () => void }) {
  const issue = useReplica((s) => s.view.issues[issueKey])
  if (!issue) return null
  return (
    <div className="rl-rel-row">
      <Link to={path.issue(issueKey)} className="rl-rel-link" title={issue.title}>
        <StatusIcon status={issue.status} />
        <span className="rl-key">{issueKey}</span>
        <span className="rl-title">{issue.title}</span>
      </Link>
      <button className="rl-x" onClick={remove} aria-label={`Remove ${issueKey}`} title="Remove">
        <Icon name="x" size="sm" />
      </button>
    </div>
  )
}

/** Opens the two steps (kind, then issue) of a new relation: the plus of the section, and "Add relation" in the phone's More sheet. */
export const addRelation = (anchor: Element, me: string) => openKindMenu(anchor, me)

/** The rail section after Project: the four relations, each with its issues. On a phone it shows only when it has some. */
export function RelationsRail({ issueKey, hideEmpty }: { issueKey: string; hideEmpty?: boolean }) {
  const links = useRelations((s) => s.links)
  const rel = relationsOf(links, issueKey)
  const groups: { label: string; keys: string[]; link: (other: string) => IssueLink }[] = [
    { label: 'Blocked by', keys: rel.blockedBy, link: (o) => ({ kind: 'blocks', from: o, to: issueKey }) },
    { label: 'Blocks', keys: rel.blocks, link: (o) => ({ kind: 'blocks', from: issueKey, to: o }) },
    { label: 'Related to', keys: rel.related, link: (o) => links.find((l) => l.kind === 'related' && (l.from === o || l.to === o) && (l.from === issueKey || l.to === issueKey))! },
    { label: 'Duplicate of', keys: rel.duplicateOf, link: (o) => ({ kind: 'duplicate', from: issueKey, to: o }) },
    { label: 'Duplicated by', keys: rel.duplicatedBy, link: (o) => ({ kind: 'duplicate', from: o, to: issueKey }) },
  ]
  const shown = groups.filter((g) => g.keys.length)
  if (hideEmpty && !shown.length) return null
  return (
    <RailSection
      title="Relations"
      aside={
        <>
          <MockPill issue={MOCK_ISSUE} />
          {shown.length > 0 && (
            <button className="rl-plus" aria-label="Add relation" title="Add relation" onClick={(e) => addRelation(e.currentTarget, issueKey)}>
              <Icon name="plus" size="sm" />
            </button>
          )}
        </>
      }
    >
      {shown.map((g) => (
        <div className="rl-group" key={g.label}>
          <div className="rl-group-l">{g.label}</div>
          {g.keys.map((k) => (
            <RelRow key={k} issueKey={k} remove={() => unlink(g.link(k))} />
          ))}
        </div>
      ))}
      {!shown.length && (
        <button className="rl-add-row" onClick={(e) => addRelation(e.currentTarget, issueKey)}>
          <Icon name="plus" size="sm" />
          Add relation
        </button>
      )}
    </RailSection>
  )
}
