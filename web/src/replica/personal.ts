import { sortedProjects } from './select'
import type { Member, Project, Replica } from './types'

/** A personal project has an owner; a shared one has none. */
export const isPersonal = (project: Project | undefined): project is Project & { owner_id: string } => !!project?.owner_id

/** The project that is the person's own. One who was let into someone else's does not get a second one. */
export const personalProject = (projects: Record<string, Project>, memberId: string) =>
  Object.values(projects).find((p) => p.owner_id === memberId)

/** The agents invited to a personal project that are still members, in the order they came. */
export const invitedAgents = (r: Replica, project: Project): Member[] =>
  (project.agents ?? []).map((id) => r.members[id]).filter((m): m is Member => !!m && !m.revoked_at)

/** Who an issue of this project can go to: its owner and the agents invited to a personal one, `null` (everyone) for a shared one. */
export function assignablePeople(r: Replica, projectId: string): Member[] | null {
  const project = r.projects[projectId]
  if (!isPersonal(project)) return null
  const owner = r.members[project.owner_id]
  return [...(owner && !owner.revoked_at ? [owner] : []), ...invitedAgents(r, project)]
}

/** Every project, the person's own first: it is a group of its own, ahead of the shared ones. */
export function projectsPersonalFirst(r: Replica, memberId: string): Project[] {
  const own = personalProject(r.projects, memberId)
  return [...(own ? [own] : []), ...sortedProjects(r).filter((p) => p.id !== own?.id)]
}
