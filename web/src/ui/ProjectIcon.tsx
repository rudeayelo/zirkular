import { isPersonal } from '../replica/personal'
import { useReplica } from '../replica/store'
import { Icon } from './icons'
import { IconMore } from './icons-more'

/** The box of a shared project, the lock of a personal one: the same everywhere a project is named. */
export function ProjectIcon({ id, size }: { id: string; size?: 'sm' }) {
  const personal = useReplica((s) => isPersonal(s.view.projects[id]))
  return personal ? <IconMore name="lock" size={size} /> : <Icon name="box" size={size} />
}
