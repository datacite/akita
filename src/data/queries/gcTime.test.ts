import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { browserGcTime } from 'src/data/queries/gcTime'

describe('browserGcTime on the server', () => {
  afterEach(() => vi.useRealTimers())

  it('leaves no pending gc timer holding the request QueryClient', () => {
    vi.useFakeTimers()
    const client = new QueryClient()
    new QueryObserver(client, {
      queryKey: ['ror', 'providers'],
      queryFn: () => Promise.resolve({}),
      enabled: false,
      gcTime: browserGcTime(60 * 60 * 1000),
    })
    expect(vi.getTimerCount()).toBe(0)
  })

  it('an explicit gcTime would leave one (the regression this guards)', () => {
    vi.useFakeTimers()
    const client = new QueryClient()
    new QueryObserver(client, {
      queryKey: ['ror', 'providers'],
      queryFn: () => Promise.resolve({}),
      enabled: false,
      gcTime: 60 * 60 * 1000,
    })
    expect(vi.getTimerCount()).toBe(1)
  })
})
