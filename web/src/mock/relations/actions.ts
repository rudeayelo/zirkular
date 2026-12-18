import { create } from 'zustand'
import { createIssue, statusGate, updateIssue } from '../../replica/actions'
import { lockOwner } from '../../replica/ownership'
import { useReplica } from '../../replica/store'
import type { Status } from '../../replica/types'
import { useSession } from '../../session'
import { showToast } from '../../ui/toast'
import { closePlan, isFinished, linkProblem, type Link, type LinkKind } from './model'
import { parsePullRequest } from './pullRequests'
import { newNoteId, useRelations } from './store'

/** A sub-issue is planned work, not parked work: it starts in Todo. */
export const NEW_SUB_STATUS: Status = 'todo'

const view = () => useReplica.getState().view
const me = () => useSession.getState().member!.id
const links = () => useRelations.getState().links

export function linkIssues(kind: LinkKind, from: string, to: string): boolean {
  const problem = linkProblem(links(), view(), kind, from, to)
  if (problem) {
    showToast(problem, 'x')
    return false
  }
  useRelations.getState().addLink({ kind, from, to })
  return true
}

export const unlink = (link: Link) => useRelations.getState().removeLink(link)

/** A new issue in the parent's project and epic, linked under it. Resolves to its key, or null after a toast. */
export async function addSubIssue(parentKey: string, title: string): Promise<string | null> {
  const parent = view().issues[parentKey]
  if (!parent) return null
  const key = await createIssue({ project_id: parent.project_id, title, epic_id: parent.epic_id, status: NEW_SUB_STATUS })
  if (key) useRelations.getState().addLink({ kind: 'sub', from: parentKey, to: key })
  return key
}

/**
 * "Duplicate of": the link, and the duplicate goes to Canceled with an Undo. An agent's issue
 * only gets the link (a human cannot move it), and the toast says so.
 */
export async function markDuplicate(dup: string, canonical: string) {
  if (!linkIssues('duplicate', dup, canonical)) return
  const link: Link = { kind: 'duplicate', from: dup, to: canonical }
  const issue = view().issues[dup]
  if (!issue) return
  const owner = lockOwner(view(), issue, me())
  if (owner) {
    showToast(`${dup} is assigned to ${owner.short}, so it stays open. Linked as a duplicate of ${canonical}.`, 'link', () => unlink(link))
    return
  }
  if (isFinished(issue.status)) {
    showToast(`${dup} linked as a duplicate of ${canonical}`, 'link', () => unlink(link))
    return
  }
  const was = issue.status
  const ok = await updateIssueBypassingGate(dup, 'canceled')
  if (!ok) return
  showToast(`${dup} is a duplicate of ${canonical} and was canceled`, 'check', () => {
    unlink(link)
    void updateIssueBypassingGate(dup, was)
  })
}

// --- closing a parent --------------------------------------------------------------------

/** Set while a change the person already confirmed goes through the seam. */
let passing = false

function updateIssueBypassingGate(key: string, status: Status) {
  passing = true
  try {
    return updateIssue(key, { status })
  } finally {
    passing = false
  }
}

export type CloseAsk = { key: string; status: Status; close: string[]; stay: { key: string; agent: string }[] }

type CloseStore = { ask: CloseAsk | null }
export const useCloseAsk = create<CloseStore>(() => ({ ask: null }))
export const dismissCloseAsk = () => useCloseAsk.setState({ ask: null })

/** The seam: closing a parent with open sub-issues asks first. */
function gate(key: string, status: Status): boolean {
  if (passing || !isFinished(status)) return false
  const plan = closePlan(view(), links(), key, me())
  if (!plan.close.length && !plan.stay.length) return false
  useCloseAsk.setState({
    ask: {
      key,
      status,
      close: plan.close.map((i) => i.key),
      stay: plan.stay.map((i) => ({ key: i.key, agent: view().members[i.assignee_id!]?.short ?? 'an agent' })),
    },
  })
  return true
}

/** Takes over status changes while the app is mounted. Returns what puts it back. */
export function installCloseGate() {
  statusGate.current = gate
  return () => {
    if (statusGate.current === gate) statusGate.current = null
  }
}

/** The parent and its closable sub-issues move; Undo puts each back where it was. */
export async function confirmClose(ask: CloseAsk) {
  dismissCloseAsk()
  const r = view()
  const before = new Map([ask.key, ...ask.close].map((k) => [k, r.issues[k]?.status] as const))
  const ok = await updateIssueBypassingGate(ask.key, ask.status)
  if (!ok) return
  await Promise.all(ask.close.map((k) => updateIssueBypassingGate(k, ask.status)))
  const parts = [
    ask.close.length ? `${count(ask.close.length)} closed too` : '',
    ask.stay.length ? stayClause(ask.stay) : '',
  ].filter(Boolean)
  const outcome = ask.status === 'canceled' ? 'canceled' : 'marked Done'
  showToast([`${ask.key} ${outcome}`, ...parts].join('. ') + '.', 'check', () => {
    for (const [k, status] of before) if (status) void updateIssueBypassingGate(k, status)
  })
}

/** "2 assigned to Tenex and Scout stay open": agents keep what they own. */
export function stayClause(stay: CloseAsk['stay']) {
  const agents = [...new Set(stay.map((s) => s.agent))].join(' and ')
  return `${stay.length} assigned to ${agents} stay${stay.length === 1 ? 's' : ''} open`
}

export const count = (n: number) => `${n} sub-issue${n === 1 ? '' : 's'}`

// --- pull requests -----------------------------------------------------------------------

/** Add the link behind `raw`. Resolves to an error line to show, or null when it went in. */
export function linkPullRequest(issue: string, raw: string): string | null {
  const pr = parsePullRequest(raw)
  if (!pr) return 'That is not a web link'
  const store = useRelations.getState()
  if ((store.prs[issue] ?? []).some((p) => p.url === pr.url)) return 'Already linked'
  const at = Date.now()
  store.addPr(issue, { url: pr.url, at }, { id: newNoteId(), issue, at, actor: me(), verb: 'linked', label: pr.label, url: pr.url })
  return null
}

export function unlinkPullRequest(issue: string, url: string) {
  const pr = parsePullRequest(url)
  useRelations
    .getState()
    .removePr(issue, url, { id: newNoteId(), issue, at: Date.now(), actor: me(), verb: 'unlinked', label: pr?.label ?? url, url })
}
