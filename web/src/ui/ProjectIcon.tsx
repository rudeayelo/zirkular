import { isPersonal } from '../replica/personal'
import { useReplica } from '../replica/store'
import { Icon } from './icons'
import { ICONS } from './icon-paths'
import { IconMore } from './icons-more'
import { DEFAULT_PROJECT_ICON } from './projectIcons'

/** The icon a shared project wears: its own, or the box. A personal one always shows its lock. */
export function ProjectIcon({ id, size }: { id: string; size?: 'sm' }) {
  const project = useReplica((s) => s.view.projects[id])
  if (isPersonal(project)) return <IconMore name="lock" size={size} />
  // A name this build does not draw (an icon added by a newer server) falls back to the box.
  const name = project?.icon && ICONS[project.icon] ? project.icon : DEFAULT_PROJECT_ICON
  return <Icon name={name} size={size} />
}
