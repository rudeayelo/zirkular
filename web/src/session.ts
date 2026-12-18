import { create } from 'zustand'
import { api, ApiError, setUnauthenticatedHandler, type Member } from './api'
import { startReplica, wipeReplica } from './replica/store'

type Session = {
  /** `loading` until the first `/api/me` answers. */
  status: 'loading' | 'signed-out' | 'signed-in'
  member: Member | null
  busy: boolean
  error: string | null
  boot: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  /** Take over a member the server just signed in (an accepted invite). */
  adopt: (member: Member) => void
  logout: () => Promise<void>
}

const SIGNED_OUT = { status: 'signed-out', member: null } as const

export const useSession = create<Session>((set, get) => ({
  status: 'loading',
  member: null,
  busy: false,
  error: null,

  async boot() {
    try {
      get().adopt(await api.me())
    } catch (e) {
      // 401 just means nobody is signed in; anything else is worth showing.
      const unauthenticated = e instanceof ApiError && e.status === 401
      set({ ...SIGNED_OUT, error: unauthenticated ? null : messageOf(e) })
    }
  },

  async login(email, password) {
    set({ busy: true, error: null })
    try {
      get().adopt(await api.login(email, password))
      set({ busy: false })
    } catch (e) {
      set({ busy: false, error: messageOf(e) })
    }
  },

  adopt(member) {
    set({ status: 'signed-in', member, error: null })
    void startReplica(member.id, sessionLost)
  },

  async logout() {
    await api.logout().catch(() => undefined)
    await wipeReplica()
    set({ ...SIGNED_OUT, error: null })
  },
}))

function sessionLost() {
  void wipeReplica()
  useSession.setState({ ...SIGNED_OUT, error: null })
}

setUnauthenticatedHandler(sessionLost)

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong'
}
