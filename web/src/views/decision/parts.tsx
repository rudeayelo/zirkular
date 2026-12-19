import { useState } from 'react'
import { appIconUrl } from '../../api'
import type { AgentRequest, App } from '../../replica/types'
import { Icon } from '../../ui/icons'
import { AvById, useMember } from '../../ui/people'
import { abs, rel, relLong } from '../../ui/time'
import { appName, kindOf } from './kind'

type LogoSize = 16 | 18 | 20

/** The app's icon, fetched once by the server and cached; its first letter when the site had none. */
export function AppLogo({ app, size = 16 }: { app: App; size?: LogoSize }) {
  const [failed, setFailed] = useState<string | null>(null)
  const name = appName(app)
  if (failed !== app.domain)
    return <img className={'rq-logo s' + size} src={appIconUrl(app.domain)} alt="" width={size} height={size} onError={() => setFailed(app.domain)} />
  return (
    <span className={'rq-logo letter s' + size} aria-hidden="true">
      {name.charAt(0)}
    </span>
  )
}

export function AgentAv({ r, size = 's28' }: { r: AgentRequest; size?: 's16' | 's28' }) {
  return <AvById id={r.from} size={size} />
}

/** "Tenex · [logo] Gmail": who asks, and the app it is about. */
export function Byline({ r, logo = 16 }: { r: AgentRequest; logo?: LogoSize }) {
  const from = useMember(r.from)
  return (
    <span className="rq-byline">
      <b>{from?.short}</b>
      {r.app && (
        <>
          <span className="dot" aria-hidden="true">
            ·
          </span>
          <span className="rq-app" title={r.app.domain}>
            <AppLogo app={r.app} size={logo} />
            <span>{appName(r.app)}</span>
          </span>
        </>
      )}
    </span>
  )
}

export function When({ at, long }: { at: number; long?: boolean }) {
  return (
    <span className="time" data-tip={abs(at)}>
      {long ? relLong(at) : rel(at)}
    </span>
  )
}

export function KindTag({ r, className = 'rq-d-kind' }: { r: AgentRequest; className?: string }) {
  const k = kindOf(r)
  return (
    <span className={className}>
      <Icon name={k.icon} size="sm" />
      {k.label}
    </span>
  )
}
