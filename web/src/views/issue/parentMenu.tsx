import { linkIssues } from '../../replica/linkActions'
import { LINK, linkProblem, parentOf } from '../../replica/relations'
import { useReplica } from '../../replica/store'
import type { Replica } from '../../replica/types'
import { StatusIcon } from '../../ui/icons'
import type { MenuConfig, MenuItem } from '../../ui/menu'

function parentItems(r: Replica, child: string): MenuItem[] {
  return Object.values(r.issues)
    .filter((i) => i.key !== child)
    .sort((a, b) => b.updated_at - a.updated_at)
    .map((i) => {
      const problem = linkProblem(r, LINK.parent, child, i.key)
      return { id: i.key, label: `${i.key} ${i.title}`, lead: <StatusIcon status={i.status} />, disabled: !!problem, reason: problem?.line, note: problem?.note }
    })
}

/** "Make sub-issue of…": the standard issue picker, with the reason an issue cannot be the parent at its right. */
export function parentMenuConfig(key: string): MenuConfig {
  const items = () => parentItems(useReplica.getState().view, key)
  return {
    sig: `parent:${key}`,
    kind: 'pick',
    title: 'Make sub-issue of',
    items: items(),
    itemsNow: items,
    selected: () => {
      const parent = parentOf(useReplica.getState().view, key)
      return parent ? [parent] : []
    },
    placeholder: 'Make sub-issue of… key or title',
    onPick: (parent) => void linkIssues(LINK.parent, key, parent),
  }
}
