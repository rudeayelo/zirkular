import { create } from 'zustand'
import type { Link } from './model'

/** Mock data lives in the browser only: it survives a reload and is shared by tabs, nothing more. */
export const STORAGE_KEY = 'zk-mock:relations'

type Data = { links: Link[] }

type RelationsStore = Data & {
  addLink: (link: Link) => void
  removeLink: (link: Link) => void
}

const EMPTY: Data = { links: [] }

function load(): Data {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (raw && Array.isArray(raw.links)) return raw as Data
  } catch {
    // Unreadable: start empty.
  }
  return EMPTY
}

const same = (a: Link, b: Link) => a.kind === b.kind && a.from === b.from && a.to === b.to

export const useRelations = create<RelationsStore>((set) => ({
  ...load(),
  addLink: (link) => set((s) => (s.links.some((l) => same(l, link)) ? s : { links: [...s.links, link] })),
  removeLink: (link) => set((s) => ({ links: s.links.filter((l) => !same(l, link)) })),
}))

const persist = () => {
  const { links } = useRelations.getState()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ links }))
  } catch {
    // Private mode: the mock lasts for this visit only.
  }
}
useRelations.subscribe(persist)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) useRelations.setState(load())
  })
}

/** Start over: clears every link of the mock. */
export function resetRelationsMock() {
  useRelations.setState({ ...EMPTY })
}
