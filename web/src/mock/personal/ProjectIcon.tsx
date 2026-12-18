import { Icon } from '../../ui/icons'
import { IconMore } from '../../ui/icons-more'
import { isPersonalId } from './logic'

/** The box of a shared project, the lock of the personal one: the same everywhere a project is named. */
export function ProjectIcon({ id, size }: { id: string; size?: 'sm' }) {
  return isPersonalId(id) ? <IconMore name="lock" size={size} /> : <Icon name="box" size={size} />
}
