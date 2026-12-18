import { useEffect, useMemo } from 'react'
import { loadHistory, useReplica } from '../../replica/store'
import { backlinksTo, type Backlink } from './backlinks'

/** How many of the most recently changed issues get their comments loaded to look for mentions. */
const SCAN_ISSUES = 30
const scanned = new Set<string>()

/** ZIR-30 mock: who wrote this issue's key somewhere. Only descriptions and the comments loaded so far can say. */
export function useBacklinks(key: string): Backlink[] {
  useEffect(() => {
    const recent = Object.values(useReplica.getState().view.issues)
      .filter((i) => i.key !== key && !scanned.has(i.key))
      .sort((a, b) => b.updated_at - a.updated_at)
      .slice(0, SCAN_ISSUES)
    recent.forEach((i) => scanned.add(i.key))
    void Promise.all(recent.map((i) => loadHistory(i.key)))
  }, [key])
  const issues = useReplica((s) => s.view.issues)
  const history = useReplica((s) => s.view.history)
  return useMemo(() => backlinksTo({ issues, history }, key), [issues, history, key])
}
