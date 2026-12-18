import { isPersonalId } from '../mock/personal/logic'
import { MockPill } from '../mock/MockPill'
import { ProjectIcon } from '../mock/personal/ProjectIcon'
import { Fragment } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Link } from 'react-router'
import { issuesOf, projectEpics, projectIssues, sortedProjects } from '../replica/select'
import { useReplica } from '../replica/store'
import { useSession } from '../session'
import { NewIssueButton, Topbar } from '../shell/Topbar'
import { path } from '../shell/routes'
import { Icon } from '../ui/icons'
import { useUi } from '../ui/state'
import type { Project } from '../replica/types'
import { openProjectMenu, useRowMenu } from '../shell/projectMenu'
import { GroupedIssues } from './IssueRow'
import { useFlash } from './flash'

const MY_SCOPE = 'my'

export function MyIssues() {
  const me = useSession((s) => s.member!.id)
  const issues = useReplica(useShallow((s) => issuesOf(s.view).filter((i) => i.assignee_id === me)))
  useFlash()
  return (
    <>
      <Topbar crumbs={<b>My issues</b>} right={<NewIssueButton />} root />
      <div className="content" id="list">
        <GroupedIssues issues={issues} scope={MY_SCOPE} />
      </div>
    </>
  )
}

export function Projects() {
  const view = useReplica((s) => s.view)
  return (
    <>
      <Topbar
        root
        crumbs={<b>Projects</b>}
        right={
          <>
            <button className="btn" onClick={() => useUi.getState().setNewProject(true)}>
              <Icon name="plus" size="sm" />
              <span className="lbl">New project</span>
            </button>
          </>
        }
      />
      <div className="content">
        <div className="page">
          <div className="m-list">
            {sortedProjects(view).map((p, k, all) => (
              <Fragment key={p.id}>
                <ProjectItem project={p} />
                {/* The personal project is its own group at the top, set apart from the shared ones. */}
                {isPersonalId(p.id) && k < all.length - 1 && <div className="m-div" role="separator" />}
              </Fragment>
            ))}
            {!sortedProjects(view).length && <div className="m-role">No projects yet.</div>}
          </div>
        </div>
      </div>
    </>
  )
}

/** On a phone the sidebar is gone: a long press on the row opens the same menu. */
function ProjectItem({ project: p }: { project: Project }) {
  const view = useReplica((s) => s.view)
  const menu = useRowMenu(p.id)
  const open = projectIssues(view, p.id).filter((i) => i.status !== 'done' && i.status !== 'canceled').length
  return (
    <Link className="m-row proj" to={path.project(p.id)} {...menu}>
      <span className="proj-icon"><ProjectIcon id={p.id} /></span>
      <span>
        <span className="m-name">
          {p.name} {isPersonalId(p.id) && <MockPill issue="ZIR-20" />}
        </span>
        <div className="m-role">{projectEpics(view, p.id).length} epics</div>
      </span>
      <span className="m-stat">{open} open</span>
      <button
        className="icon-btn row-menu"
        aria-label={`${p.name} menu`}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          openProjectMenu(p.id, e.currentTarget)
        }}
      >
        <Icon name="ellipsis" />
      </button>
    </Link>
  )
}
