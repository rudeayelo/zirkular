import type { Member, Replica } from '../../replica/types'
import { isPersonalId, personalPeople } from './logic'
import { usePersonal } from './store'

/** The people an issue of this project can go to: only for the personal project, else null (everyone). */
export function assignablePeople(r: Replica, projectId: string): Member[] | null {
  const { memberId, invited } = usePersonal.getState()
  if (!memberId || !isPersonalId(projectId)) return null
  return personalPeople(Object.values(r.members), memberId, invited)
}
