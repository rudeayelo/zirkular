import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../api'
import { forgetDemoUrls, demoUrl } from './demoUrl'

afterEach(() => {
  vi.restoreAllMocks()
  forgetDemoUrls()
})

describe('demoUrl', () => {
  it('asks for one ticket per demo, however many frames show it', async () => {
    const ticket = vi.spyOn(api, 'demoTicket').mockResolvedValue({ url: '/demo/t1', expires_at: 600_000 })
    const [a, b] = await Promise.all([demoUrl('att', 0), demoUrl('att', 0)])
    expect([a, b]).toEqual(['/demo/t1', '/demo/t1'])
    expect(await demoUrl('att', 1000)).toBe('/demo/t1')
    expect(ticket).toHaveBeenCalledTimes(1)
  })

  it('asks for a fresh ticket when the one held is about to expire', async () => {
    const ticket = vi
      .spyOn(api, 'demoTicket')
      .mockResolvedValueOnce({ url: '/demo/t1', expires_at: 600_000 })
      .mockResolvedValueOnce({ url: '/demo/t2', expires_at: 1_200_000 })
    await demoUrl('att', 0)
    expect(await demoUrl('att', 590_000)).toBe('/demo/t2')
    expect(ticket).toHaveBeenCalledTimes(2)
  })

  it('tries again after a failed ticket', async () => {
    vi.spyOn(api, 'demoTicket').mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ url: '/demo/t1', expires_at: 600_000 })
    await expect(demoUrl('att', 0)).rejects.toThrow('offline')
    expect(await demoUrl('att', 0)).toBe('/demo/t1')
  })
})
