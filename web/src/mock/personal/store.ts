import { create } from 'zustand'
import type { NewIssue } from '../../api'
import { applyEvents } from '../../replica/reducer'
import { setStanding, setStandingHandler, standingEvents } from '../../replica/standing'
import { useReplica } from '../../replica/store'
import { EMPTY_REPLICA, type LogEvent, type Member } from '../../replica/types'
import { claimsEvents, isPersonalId, newEpicEvent, newIssueEvent, seedEvents } from './logic'

/** The mock's whole state lives here, per member: the events of the project and the agents invited to it. */
const STORAGE_KEY = 'zk-mock:personal'

type Saved = { events: LogEvent[]; invited: string[] }

function readAll(): Record<string, Saved> {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, Saved>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeAll(all: Record<string, Saved>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    // Storage full or blocked: the mock lives on in memory until the page closes.
  }
}

type PersonalStore = {
  memberId: string | null
  invited: string[]
  inviting: boolean
}

/** Who is invited to the personal project, for the dialog. */
export const usePersonal = create<PersonalStore>(() => ({
  memberId: null,
  invited: [],
  inviting: false,
}))

const standingState = () => applyEvents(EMPTY_REPLICA, standingEvents())

function persist(memberId: string, events: LogEvent[]) {
  const all = readAll()
  all[memberId] = { invited: all[memberId]?.invited ?? [], events }
  writeAll(all)
}

/** The mock's events are replayed as local ones (seq 0) under the replica, so every view treats the project as a real one. */
const local = (e: LogEvent): LogEvent => ({ ...e, seq: 0 })

/** Turn the personal project on for this person, loading what they left of it. */
export function activatePersonal(member: Pick<Member, 'id' | 'short'>) {
  if (usePersonal.getState().memberId === member.id) return
  const saved = readAll()[member.id]
  const events = saved?.events?.length ? saved.events : seedEvents(member)
  usePersonal.setState({
    memberId: member.id,
    invited: saved?.invited ?? [],
    inviting: false,
  })
  setStandingHandler({
    claims: (evs) => claimsEvents(standingState(), evs),
    accept: (evs) => {
      const next = [...standingEvents(), ...evs.map(local)]
      setStanding(next, false)
      persist(member.id, next)
    },
    ownsProject: isPersonalId,
    createIssue: (input: NewIssue) => {
      const e = newIssueEvent(useReplica.getState().view, member.id, input, Date.now())
      const next = [...standingEvents(), local(e)]
      setStanding(next)
      persist(member.id, next)
      return e.issue_key!
    },
    createEpic: (projectId, name, description) => {
      const e = newEpicEvent(member.id, projectId, name, description, Date.now())
      const next = [...standingEvents(), local(e)]
      setStanding(next)
      persist(member.id, next)
      return (e.payload as { id: string }).id
    },
  })
  setStanding(events.map(local))
}

export function deactivatePersonal() {
  usePersonal.setState({ memberId: null, invited: [], inviting: false })
  setStandingHandler(null)
  setStanding([])
}

export function setInvited(invited: string[]) {
  const { memberId } = usePersonal.getState()
  if (!memberId) return
  usePersonal.setState({ invited })
  const all = readAll()
  all[memberId] = {
    events: all[memberId]?.events ?? standingEvents(),
    invited,
  }
  writeAll(all)
}

export const setInviting = (inviting: boolean) => usePersonal.setState({ inviting })
