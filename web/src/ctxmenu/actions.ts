import { deleteIssue } from '../replica/actions'
import { useReplica } from '../replica/store'
import { path } from '../shell/routes'
import { copyText } from '../ui/clipboard'
import { showToast } from '../ui/toast'
import { branchName } from '../views/issue/branch'

async function copy(text: string, done: string, icon = 'check') {
  const ok = await copyText(text)
  showToast(ok ? done : 'Copy failed', ok ? icon : 'x')
}

export const copyLink = (key: string) => copy(window.location.origin + path.issue(key), 'Link copied', 'link')

export const copyKey = (key: string) => copy(key, 'Key copied')

export function copyBranchName(key: string) {
  const issue = useReplica.getState().view.issues[key]
  return issue ? copy(branchName(key, issue.title), 'Branch name copied', 'copy') : undefined
}

/** Delete from a list or a board: the issue leaves at once, with Undo; the DELETE goes out after the Undo window. */
export function deleteFromList(key: string) {
  const pending = deleteIssue(key)
  if (pending) showToast(`${key} deleted`, 'trash-2', pending.cancel)
}
