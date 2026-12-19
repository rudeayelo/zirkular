import { archivedEpics } from '../replica/select'
import { useReplica } from '../replica/store'
import { Icon } from '../ui/icons'
import type { MenuItem } from '../ui/menu'
import { goTo } from './navigator'
import { path } from './routes'

export const ARCHIVED_EPICS = 'archived-epics'

/** "Archived epics (N)" for a project's `…` menu: the only way in, now that epics are not in the sidebar. Nothing when no epic is archived. */
export function archivedEpicsItem(projectId: string): MenuItem[] {
  const count = archivedEpics(useReplica.getState().view, projectId).length
  if (!count) return []
  return [{ id: ARCHIVED_EPICS, label: `Archived epics (${count})`, lead: <Icon name="archive" size="sm" /> }]
}

export const openArchivedEpics = (projectId: string) => goTo(path.archivedEpics(projectId))
