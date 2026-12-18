import { useSession } from '../../session'
import { parsePullRequest } from './pullRequests'
import { newNoteId, useRelations } from './store'

const me = () => useSession.getState().member!.id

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
