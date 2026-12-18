import { useReplica } from '../../replica/store'
import type { Replica } from '../../replica/types'
import { StatusIcon } from '../../ui/icons'
import type { MenuConfig, MenuItem } from '../../ui/menu'
import { linkIssues } from './actions'
import { linkProblem, parentOf, type Link } from './model'
import { useRelations } from './store'

function parentItems(r: Replica, links: Link[], child: string): MenuItem[] {
  return Object.values(r.issues)
    .filter((i) => i.key !== child)
    .sort((a, b) => b.updated_at - a.updated_at)
    .map((i) => {
      const problem = linkProblem(links, r, 'sub', i.key, child)
      return { id: i.key, label: `${i.key} ${i.title}`, lead: <StatusIcon status={i.status} />, disabled: !!problem, reason: problem ?? undefined }
    })
}

/** "Make sub-issue of…": the standard issue picker, with the reason an issue cannot be the parent. */
export function parentMenuConfig(key: string): MenuConfig {
  const live = () => ({ r: useReplica.getState().view, links: useRelations.getState().links })
  return {
    sig: `parent:${key}`,
    kind: 'pick',
    title: 'Make sub-issue of',
    items: parentItems(live().r, live().links, key),
    itemsNow: () => parentItems(live().r, live().links, key),
    selected: () => {
      const parent = parentOf(live().links, key)
      return parent ? [parent] : []
    },
    placeholder: 'Make sub-issue of… key or title',
    onPick: (parent) => void linkIssues('sub', parent, key),
  }
}
