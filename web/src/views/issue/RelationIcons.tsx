/** Icons the relations need that the shared set lacks: Lucide (ISC), inner markup only. */
const PATHS = {
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  'corner-down-right': '<polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',
} as const

export function RIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      className="i sm"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PATHS[name] }}
    />
  )
}

/** A ring that fills with the share done, for "2/5". */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 5
  const c = 2 * Math.PI * r
  return (
    <svg className="rl-ring" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r={r} fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth="1.8" />
      {done > 0 && (
        <circle
          cx="7"
          cy="7"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeDasharray={`${(done / total) * c} ${c}`}
          transform="rotate(-90 7 7)"
        />
      )}
    </svg>
  )
}
