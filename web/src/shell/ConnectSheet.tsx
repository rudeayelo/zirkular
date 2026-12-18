import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { useReplica } from '../replica/store'
import { copyText } from '../ui/clipboard'
import { Icon } from '../ui/icons'
import { Av } from '../ui/people'
import { useUi } from '../ui/state'
import { showToast } from '../ui/toast'
import { path } from './routes'

const TICK_MS = 1000

type Code = { code: string; expires_at: number }

function useCountdown(until: number | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), TICK_MS)
    return () => clearInterval(t)
  }, [])
  if (until === null) return null
  const left = Math.max(0, until - now)
  const ss = String(Math.floor(left / 1000) % 60).padStart(2, '0')
  return { left, text: `${Math.floor(left / 60000)}:${ss}` }
}

function Copy({ text }: { text: string }) {
  return (
    <button
      className="btn"
      onClick={() => void copyText(text).then((ok) => showToast(ok ? 'Copied' : 'Copy failed', ok ? 'copy' : 'x'))}
    >
      <Icon name="copy" size="sm" />
      Copy
    </button>
  )
}

/** The agent that appears after the sheet opened. */
function useNewAgent() {
  const known = useRef(new Set(Object.keys(useReplica.getState().view.members)))
  return useReplica((s) => Object.values(s.view.members).find((m) => m.kind === 'agent' && !m.revoked_at && !known.current.has(m.id)))
}

export function ConnectSheet() {
  const close = () => useUi.getState().setConnect(false)
  const [code, setCode] = useState<Code | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const joined = useNewAgent()
  const timer = useCountdown(code?.expires_at ?? null)
  const address = window.location.origin

  useEffect(() => {
    let live = true
    api
      .createConnectCode()
      .then((c) => live && setCode(c))
      .catch((e) => live && setProblem(e instanceof Error ? e.message : 'Could not create a code'))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  let body
  if (joined) {
    body = (
      <div className="connected">
        <Av member={joined} size="s72" />
        <h3>{joined.name} is connected</h3>
        <p>It reads its feed from now on.</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <Link className="btn" to={path.member(joined.id)} onClick={close}>
            Open profile
          </Link>
          <button className="btn primary" onClick={close}>
            Done
          </button>
        </div>
      </div>
    )
  } else if (problem) {
    body = <p role="alert">{problem}</p>
  } else {
    const c = code?.code ?? '········'
    body = (
      <>
        <p>Give your agent this address and code. It sends its name and avatar with the code, and gets its own token back.</p>
        <div className="field-l">Address</div>
        <div className="codebox">
          <div style={{ minWidth: 0 }}>
            <div className="url">{address}</div>
          </div>
          <Copy text={address} />
        </div>
        <div className="field-l">One-time code</div>
        <div className="codebox">
          <div>
            <div className="big">{c}</div>
            <div className="sub" id="expiry">
              {timer ? (timer.left > 0 ? `Expires in ${timer.text}` : 'Expired. Close this and open it again for a new code.') : ' '}
            </div>
          </div>
          {code && <Copy text={code.code} />}
        </div>
        <div className="field-l">Or paste this to the agent</div>
        <pre className="snippet">
          <span className="c"># REST</span>
          {`\ncurl -X POST ${address}/api/connect \\\n  -d '{"code":"${c}","name":"…","avatar":"…"}'\n\n`}
          <span className="c"># MCP</span>
          {`\nzirkular.connect_agent(code: "${c}", name: "…", avatar: "…")`}
        </pre>
        <div className="wait">
          <span className="pulse" />
          Waiting for the agent
        </div>
      </>
    )
  }

  return (
    <>
      <div className="scrim" onClick={close} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Connect an agent">
        <div className="sheet-h">
          <h2>Connect an agent</h2>
          <button className="icon-btn" style={{ marginLeft: 'auto' }} onClick={close} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="sheet-b">{body}</div>
      </div>
    </>
  )
}
