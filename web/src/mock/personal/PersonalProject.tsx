import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, matchPath, useLocation } from 'react-router'
import { renameProject } from '../../replica/actions'
import { activeMembers } from '../../replica/select'
import { useReplica } from '../../replica/store'
import type { Project } from '../../replica/types'
import { useSession } from '../../session'
import { path } from '../../shell/routes'
import { Chevron, Icon } from '../../ui/icons'
import { IconMore } from '../../ui/icons-more'
import { openMenu } from '../../ui/menu'
import { AvById } from '../../ui/people'
import { useUi } from '../../ui/state'
import '../../styles/personal.css'
import { MockPill } from '../MockPill'
import { isPersonalId } from './logic'
import { activatePersonal, deactivatePersonal, setInvited, usePersonal } from './store'

const TICKET = 'ZIR-20'
const TOOLTIP = 'Only you can see this'
const MENU_RENAME = 'rename'
const MENU_INVITE = 'invite'

/** The project only its owner sees, if there is one in the replica. */
export const personalProject = (projects: Record<string, Project>) =>
  Object.values(projects).find((p) => isPersonalId(p.id))

/** Mounted once in the shell: switches the personal project on for whoever is signed in, before the first paint. */
export function PersonalProjectHost() {
  const me = useSession((s) => s.member)
  useLayoutEffect(() => {
    if (!me) return
    activatePersonal(me)
    return deactivatePersonal
  }, [me?.id])
  return null
}

/** The row above the shared projects: the lock says who can see it, the menu renames it and invites agents. */
export function PersonalProjectRow({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const project = useReplica((s) => personalProject(s.view.projects))
  const renaming = useUi((s) => !!project && s.renaming === project.id)
  const { pathname } = useLocation()
  if (!project) return null
  if (renaming) return <PersonalRename project={project} />
  const active = !!matchPath({ path: path.project(project.id), end: true }, pathname)
  return (
    <div className="nav-row personal-row">
      <Link className={`nav-item${active ? ' on' : ''}`} to={path.project(project.id)} data-tip={TOOLTIP}>
        <span
          style={{ display: 'contents' }}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            onToggle()
          }}
        >
          <Chevron open={open} />
        </span>
        <IconMore name="lock" />
        <span className="nav-name">{project.name}</span>
        <MockPill issue={TICKET} />
      </Link>
      <button
        className="row-more"
        aria-label={`${project.name} menu`}
        aria-haspopup="menu"
        onClick={(e) => openPersonalMenu(project, e.currentTarget)}
      >
        <Icon name="ellipsis" size="sm" />
      </button>
    </div>
  )
}

export function openPersonalMenu(project: Project, anchor: Element) {
  openMenu(anchor, {
    sig: 'personal-' + project.id,
    kind: 'pick',
    title: project.name,
    search: false,
    items: [
      {
        id: MENU_RENAME,
        label: 'Rename',
        lead: <Icon name="pencil" size="sm" />,
      },
      {
        id: MENU_INVITE,
        label: 'Invite an agent',
        lead: <Icon name="plug" size="sm" />,
      },
    ],
    selected: () => [],
    onPick: (id) => {
      if (id === MENU_RENAME) useUi.getState().setRenaming(project.id)
      else openInviteMenu(anchor)
    },
  })
}

const AGENTS_GROUP = 'Agents'
const MAX_HEADER_AVATARS = 4

/** The standard multi-select picker: ticking an agent invites it at once, ticking it again takes it out. */
export function openInviteMenu(anchor: Element) {
  const agents = () =>
    activeMembers(useReplica.getState().view, 'agent').map((a) => ({
      id: a.id,
      label: a.name,
      lead: <AvById id={a.id} />,
      group: AGENTS_GROUP,
    }))
  openMenu(anchor, {
    sig: 'personal-invite',
    kind: 'pick',
    title: 'Invite agents',
    multi: true,
    items: agents(),
    itemsNow: agents,
    selected: () => usePersonal.getState().invited,
    placeholder: 'Invite agents…',
    onPick: (id) => {
      const { invited } = usePersonal.getState()
      setInvited(invited.includes(id) ? invited.filter((x) => x !== id) : [...invited, id])
    },
  })
}

/** In the project header: the agents that see this project, and a way to change who. */
export function PersonalHeaderPeople({ projectId }: { projectId: string }) {
  const invited = usePersonal((s) => s.invited)
  const members = useReplica((s) => s.view.members)
  if (!isPersonalId(projectId)) return null
  const agents = invited.filter((id) => members[id] && !members[id].revoked_at)
  const label = agents.length
    ? `Only you and ${agents.map((id) => members[id]!.short).join(', ')} see this`
    : TOOLTIP
  return (
    <button
      className="personal-people"
      data-tip={label}
      aria-label={`${label}. Invite agents`}
      aria-haspopup="menu"
      onClick={(e) => openInviteMenu(e.currentTarget)}
    >
      {agents.slice(0, MAX_HEADER_AVATARS).map((id) => (
        <AvById key={id} id={id} size="s16" />
      ))}
      {!agents.length && <Icon name="plug" size="sm" />}
    </button>
  )
}

/** The name becomes an input in place: Enter saves, Escape or leaving cancels. */
function PersonalRename({ project }: { project: Project }) {
  const input = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    input.current?.focus()
    input.current?.select()
  }, [])
  const finish = (save: boolean) => {
    if (done.current) return
    done.current = true
    useUi.getState().setRenaming(null)
    if (save) void renameProject(project.id, input.current?.value ?? '')
  }
  return (
    <div className="nav-item renaming">
      <span style={{ width: 14 }} />
      <IconMore name="lock" />
      <input
        ref={input}
        className="rename-in"
        defaultValue={project.name}
        aria-label="Project name"
        autoComplete="off"
        onKeyDown={(e) => {
          if (e.key === 'Enter') finish(true)
          else if (e.key === 'Escape') finish(false)
        }}
        onBlur={() => finish(false)}
      />
    </div>
  )
}

