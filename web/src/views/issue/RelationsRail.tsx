import { Link } from 'react-router'
import { linkIssues, markDuplicate, unlinkIssues } from '../../replica/linkActions'
import { LINK, linkProblem, relationsOf } from '../../replica/relations'
import { useReplica } from '../../replica/store'
import type { IssueLink, LinkKind, Replica } from '../../replica/types'
import { path } from '../../shell/routes'
import { Icon, StatusIcon } from '../../ui/icons'
import { openMenu, type MenuItem } from '../../ui/menu'
import { RailSection } from './Rail'

type Kind = 'blocked_by' | 'blocks' | 'related' | 'duplicate'

/** What each choice means as a link: who is `from` and who is `to`. */
const KINDS: { id: Kind; label: string; menu: string }[] = [
  { id: 'blocked_by', label: 'Blocked by', menu: 'Blocked by…' },
  { id: 'blocks', label: 'Blocks', menu: 'Blocks…' },
  { id: 'related', label: 'Related to', menu: 'Related to…' },
  { id: 'duplicate', label: 'Duplicate of', menu: 'Duplicate of…' },
]

function asLink(kind: Kind, me: string, other: string): IssueLink {
  switch (kind) {
    case 'blocked_by':
      return { kind: LINK.blocks, from: other, to: me }
    case 'blocks':
      return { kind: LINK.blocks, from: me, to: other }
    case 'related':
      return { kind: LINK.relates, from: me, to: other }
    case 'duplicate':
      return { kind: LINK.duplicateOf, from: me, to: other }
  }
}

function issueItems(r: Replica, kind: Kind, me: string): MenuItem[] {
  const project = r.issues[me]?.project_id
  return Object.values(r.issues)
    .filter((i) => i.key !== me && i.project_id === project)
    .sort((a, b) => b.updated_at - a.updated_at)
    .map((i) => {
      const l = asLink(kind, me, i.key)
      const problem = linkProblem(r, l.kind, l.from, l.to)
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
    // The picker closes itself after this returns, so the second one waits a beat.
    onPick: (id) => setTimeout(() => pickIssue(anchor, me, id as Kind)),
  })
}

function pickIssue(anchor: Element, me: string, kind: Kind) {
  const label = KINDS.find((k) => k.id === kind)!.label
  const items = () => issueItems(useReplica.getState().view, kind, me)
  openMenu(anchor, {
    sig: `rel-issue:${me}:${kind}`,
    kind: 'pick',
    title: label,
    items: items(),
    itemsNow: items,
    selected: () => [],
    placeholder: `${label}… key or title`,
    onPick: (other) => {
      if (kind === 'duplicate') void markDuplicate(me, other)
      else {
        const l = asLink(kind, me, other)
        void linkIssues(l.kind, l.from, l.to)
      }
    },
  })
}

/** Opens the two steps (kind, then issue) of a new relation: the plus of the section, and "Add relation" in the phone's More sheet. */
export const addRelation = (anchor: Element, me: string) => openKindMenu(anchor, me)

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

/** The link between `me` and `other` of this kind, as stored: a related link can be written from either side. */
const findLink = (r: Replica, kind: LinkKind, a: string, b: string): IssueLink =>
  r.links.find((l) => l.kind === kind && ((l.from === a && l.to === b) || (l.from === b && l.to === a))) ?? { kind, from: a, to: b }

/** The rail section after Project: the four relations, each with its issues. On a phone it shows only when it has some. */
export function RelationsRail({ issueKey, hideEmpty }: { issueKey: string; hideEmpty?: boolean }) {
  const view = useReplica((s) => s.view)
  const rel = relationsOf(view, issueKey)
  const groups: { label: string; keys: string[]; link: (other: string) => IssueLink }[] = [
    { label: 'Blocked by', keys: rel.blockedBy, link: (o) => asLink('blocked_by', issueKey, o) },
    { label: 'Blocks', keys: rel.blocks, link: (o) => asLink('blocks', issueKey, o) },
    { label: 'Related to', keys: rel.related, link: (o) => findLink(view, LINK.relates, issueKey, o) },
    { label: 'Duplicate of', keys: rel.duplicateOf, link: (o) => asLink('duplicate', issueKey, o) },
    { label: 'Duplicated by', keys: rel.duplicatedBy, link: (o) => ({ kind: LINK.duplicateOf, from: o, to: issueKey }) },
  ]
  const shown = groups.filter((g) => g.keys.length)
  if (hideEmpty && !shown.length) return null
  return (
    <RailSection
      title="Relations"
      className={hideEmpty ? 'rl-phone' : undefined}
      aside={
        shown.length > 0 ? (
          <button className="rl-plus" aria-label="Add relation" title="Add relation" onClick={(e) => addRelation(e.currentTarget, issueKey)}>
            <Icon name="plus" size="sm" />
          </button>
        ) : undefined
      }
    >
      {shown.map((g) => (
        <div className="rl-group" key={g.label}>
          <div className="rl-group-l">{g.label}</div>
          {g.keys.map((k) => (
            <RelRow key={k} issueKey={k} remove={() => void unlinkIssues(g.link(k))} />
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
