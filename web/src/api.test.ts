import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'

const draft = { values: { free_text: { type: 'free_text' as const, text: 'Because' } } }

function sent() {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ events: [] }), { status: 200 }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('api.answer', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks the server to hold the answer with ?hold=1, the body the same as a direct answer', async () => {
    const fetch = sent()
    await api.answer('r 1', draft, { hold: true })
    const [path, init] = fetch.mock.calls[0]!
    expect(path).toBe('/api/requests/r%201/answer?hold=1')
    expect(JSON.parse(init.body)).toEqual(draft)
  })

  it('without hold, the answer is the direct one, with no query', async () => {
    const fetch = sent()
    await api.answer('r1', draft)
    const [path, init] = fetch.mock.calls[0]!
    expect(path).toBe('/api/requests/r1/answer')
    expect(JSON.parse(init.body)).toEqual(draft)
  })
})
