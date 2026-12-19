import { useEffect, useState } from 'react'
import { api } from '../../api'

/** A ticket this close to expiry is not handed out: a frame loading it could be refused. */
const REFRESH_BEFORE_MS = 60_000

type Ticket = { url: string; expires_at: number }
const held = new Map<string, Promise<Ticket>>()

/**
 * The URL that shows one HTML demo, through a short-lived ticket: the demo runs on its own
 * page, sandboxed, never with the session. One ticket per demo while it lasts.
 */
export async function demoUrl(attachment: string, now = Date.now()): Promise<string> {
  const cached = held.get(attachment)
  if (cached) {
    const t = await cached.catch(() => null)
    if (t && t.expires_at - now > REFRESH_BEFORE_MS) return t.url
    if (held.get(attachment) !== cached) return demoUrl(attachment, now)
  }
  const fresh = api.demoTicket(attachment)
  held.set(attachment, fresh)
  fresh.catch(() => held.get(attachment) === fresh && held.delete(attachment))
  return (await fresh).url
}

export const forgetDemoUrls = () => held.clear()

/** The demo's URL once its ticket is in; null until then, or when it could not be had. */
export function useDemoUrl(attachment: string): string | null {
  const [url, setUrl] = useState<{ for: string; url: string } | null>(null)
  useEffect(() => {
    let live = true
    demoUrl(attachment).then(
      (u) => live && setUrl({ for: attachment, url: u }),
      () => {},
    )
    return () => {
      live = false
    }
  }, [attachment])
  return url?.for === attachment ? url.url : null
}
