import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, matchPath, useLocation } from 'react-router'
import { renameProject } from '../../replica/actions'
import { activeMembers } from '../../replica/select'
import { useReplica } from '../../replica/store'
import type { Project } from '../../replica/types'
import { useSession } from '../../session'
import { path } from '../../shell/routes'
import { Icon } from '../../ui/icons'
import { IconMore } from '../../ui/icons-more'
import { openMenu } from '../../ui/menu'
import { AvById } from '../../ui/people'
import { useUi } from '../../ui/state'
import '../../styles/personal.css'
import { MockPill } from '../MockPill'
import { isPersonalId } from './logic'
import { activatePersonal, deactivatePersonal, setInvited, setInviting, usePersonal } from './store'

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
  return <InviteAgentDialog />
}

/** The row above the shared projects: the lock says who can see it, the menu renames it and invites agents. */
export function PersonalProjectRow() {
  const project = useReplica((s) => personalProject(s.view.projects))
  const renaming = useUi((s) => !!project && s.renaming === project.id)
  const { pathname } = useLocation()
  if (!project) return null
  if (renaming) return <PersonalRename project={project} />
  const active = !!matchPath({ path: path.project(project.id), end: true }, pathname)
  return (
    <div className="nav-row personal-row">
      <Link className={`nav-item${active ? ' on' : ''}`} to={path.project(project.id)} data-tip={TOOLTIP}>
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
      else setInviting(true)
    },
  })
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

/** Agents join the personal project by invite. Ticking one saves at once. */
function InviteAgentDialog() {
  const open = usePersonal((s) => s.inviting)
  const invited = usePersonal((s) => s.invited)
  const view = useReplica((s) => s.view)
  const agents = activeMembers(view, 'agent')
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      setInviting(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  if (!open) return null
  const toggle = (id: string) => setInvited(invited.includes(id) ? invited.filter((x) => x !== id) : [...invited, id])
  return (
    <>
      <div className="scrim" onClick={() => setInviting(false)} />
      <div className="modal modal-sm dialog-sheet" role="dialog" aria-modal="true" aria-label="Invite an agent">
        <div className="confirm-body">
          <h3>
            Invite an agent <MockPill issue={TICKET} />
          </h3>
          <p>Only you see this project. An agent you invite sees it too.</p>
        </div>
        <div className="invite-agents" role="group" aria-label="Agents">
          {agents.map((a) => {
            const on = invited.includes(a.id)
            return (
              <button
                key={a.id}
                className="invite-agent"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(a.id)}
              >
                <span className={'mcheck' + (on ? ' on' : '')}>{on && <Icon name="check" />}</span>
                <AvById id={a.id} />
                <span className="invite-agent-name">{a.name}</span>
              </button>
            )
          })}
          {!agents.length && <div className="menu-empty">No agents in this workspace yet.</div>}
        </div>
        <div className="modal-f">
          <span style={{ flex: 1 }} />
          <button className="btn primary" autoFocus onClick={() => setInviting(false)}>
            Done
          </button>
        </div>
      </div>
    </>
  )
}
