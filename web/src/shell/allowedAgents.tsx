import { useShallow } from 'zustand/react/shallow'
import { pickAllowedAgent } from '../replica/actions'
import { ALL_AGENTS_ROW, isOpenToAllAgents, listedAgents, pickerSelection } from '../replica/agentAccess'
import { isPersonal } from '../replica/personal'
import { activeMembers } from '../replica/select'
import { useReplica } from '../replica/store'
import type { Member, Project } from '../replica/types'
import { useSession } from '../session'
import { Icon } from '../ui/icons'
import { openMenu } from '../ui/menu'
import { AvById } from '../ui/people'
import '../styles/personal.css'

export const ALLOWED_AGENTS = 'Allowed agents'
const ALL_AGENTS_LABEL = 'All agents'
const AGENTS_GROUP = 'Agents'
const MAX_HEADER_AVATARS = 4
const PERSONAL_TIP = 'Only you can see this'
const PERSONAL_OWNER_TIP = `${PERSONAL_TIP}. Click to choose the agents that see it`
const PERSONAL_OPEN_TIP = 'You and every agent see this'
const NO_AGENTS_TIP = 'No agents can use this'

/** "Tenex", "Tenex and Moss", "Tenex, Moss and Scout". */
const names = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`)

/** Who may change which agents use a project: any human for a shared one, only the owner for a personal one. */
export const choosesAgents = (project: Project, me: Member | null | undefined): boolean =>
  !!me && (isPersonal(project) ? project.owner_id === me.id : me.kind === 'human')

/**
 * The multi-select of agents, with All agents first. While a project is open to all, every row is ticked, and
 * unticking one agent leaves the project to all the others. Each pick is written at once.
 */
export function openAgentsMenu(projectId: string, anchor: Element) {
  const rows = () => [
    { id: ALL_AGENTS_ROW, label: ALL_AGENTS_LABEL, lead: <Icon name="plug" size="sm" /> },
    ...activeMembers(useReplica.getState().view, 'agent').map((a) => ({
      id: a.id,
      label: a.name,
      lead: <AvById id={a.id} />,
      group: AGENTS_GROUP,
    })),
  ]
  const project = () => useReplica.getState().view.projects[projectId]
  openMenu(anchor, {
    sig: 'agents-' + projectId,
    kind: 'pick',
    title: ALLOWED_AGENTS,
    multi: true,
    items: rows(),
    itemsNow: rows,
    selected: () => {
      const p = project()
      return p ? pickerSelection(useReplica.getState().view, p) : []
    },
    placeholder: 'Find an agent…',
    onPick: (id) => void pickAllowedAgent(projectId, id),
  })
}

/**
 * In the project header: the agents a restricted project is left to, and for whoever may change them a way to.
 * A shared project open to every agent shows nothing.
 */
export function AllowedAgentsHeader({ project: given }: { project: Project }) {
  const project = useReplica((s) => s.view.projects[given.id]) ?? given
  const agents = useReplica(useShallow((s) => listedAgents(s.view, s.view.projects[given.id] ?? given)))
  const me = useSession((s) => s.member)
  const personal = isPersonal(project)
  const open = isOpenToAllAgents(project)
  if (open && !personal) return null
  const canChange = choosesAgents(project, me)
  const shown = open ? [] : agents
  const label = personal
    ? open
      ? PERSONAL_OPEN_TIP
      : shown.length
        ? `Only you and ${names(shown.map((m) => m.short))} see this`
        : canChange
          ? PERSONAL_OWNER_TIP
          : PERSONAL_TIP
    : shown.length
      ? `Only ${names(shown.map((m) => m.short))} can use this`
      : NO_AGENTS_TIP
  const avatars = shown.slice(0, MAX_HEADER_AVATARS).map((m) => <AvById key={m.id} id={m.id} size="s16" />)
  const plug = !shown.length && <Icon name="plug" size="sm" />
  if (!canChange)
    return (
      <span className="personal-people" data-tip={label} aria-label={label}>
        {avatars}
        {!personal && plug}
      </span>
    )
  return (
    <button
      className="personal-people"
      data-tip={label}
      aria-label={label === PERSONAL_OWNER_TIP ? label : `${label}. Change the allowed agents`}
      aria-haspopup="menu"
      onClick={(e) => openAgentsMenu(project.id, e.currentTarget)}
    >
      {avatars}
      {plug}
    </button>
  )
}
