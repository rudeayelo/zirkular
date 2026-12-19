import { sortedProjects } from './select'
import type { Project, Replica } from './types'

/** A personal project has an owner; a shared one has none. */
export const isPersonal = (project: Project | undefined): project is Project & { owner_id: string } => !!project?.owner_id

/** The project that is the person's own. One who was let into someone else's does not get a second one. */
export const personalProject = (projects: Record<string, Project>, memberId: string) =>
  Object.values(projects).find((p) => p.owner_id === memberId)

/** Every project, the person's own first: it is a group of its own, ahead of the shared ones. */
export function projectsPersonalFirst(r: Replica, memberId: string): Project[] {
  const own = personalProject(r.projects, memberId)
  return [...(own ? [own] : []), ...sortedProjects(r).filter((p) => p.id !== own?.id)]
}
