import { create } from 'zustand'
import type { Link } from './model'

/** Mock data lives in the browser only: it survives a reload and is shared by tabs, nothing more. */
export const STORAGE_KEY = 'zk-mock:relations'

export type LinkedPr = { url: string; at: number }

/** What someone did with a pull request link, for the activity of the issue. */
export type PrNote = { id: string; issue: string; at: number; actor: string; verb: 'linked' | 'unlinked'; label: string; url: string }

type Data = { links: Link[]; prs: Record<string, LinkedPr[]>; notes: PrNote[] }

type RelationsStore = Data & {
  addLink: (link: Link) => void
  removeLink: (link: Link) => void
  addPr: (issue: string, pr: LinkedPr, note: PrNote) => void
  removePr: (issue: string, url: string, note: PrNote) => void
}

const EMPTY: Data = { links: [], prs: {}, notes: [] }

function load(): Data {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (raw && Array.isArray(raw.links) && raw.prs && Array.isArray(raw.notes)) return raw as Data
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
  addPr: (issue, pr, note) =>
    set((s) => ({ prs: { ...s.prs, [issue]: [...(s.prs[issue] ?? []), pr] }, notes: [...s.notes, note] })),
  removePr: (issue, url, note) =>
    set((s) => ({ prs: { ...s.prs, [issue]: (s.prs[issue] ?? []).filter((p) => p.url !== url) }, notes: [...s.notes, note] })),
}))

const persist = () => {
  const { links, prs, notes } = useRelations.getState()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ links, prs, notes }))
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

let noteSeq = 0
export const newNoteId = () => `${Date.now()}-${++noteSeq}`

/** Start over: clears every link and pull request of the mock. */
export function resetRelationsMock() {
  useRelations.setState({ ...EMPTY })
}
