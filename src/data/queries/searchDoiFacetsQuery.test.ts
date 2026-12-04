import { describe, expect, it, vi } from 'vitest'
import { facetsUnavailable, toFacetsStatus } from './searchDoiFacetsQuery'

type Result = Parameters<typeof toFacetsStatus>[0]

function result(overrides: Partial<Result>): Result {
  return {
    data: undefined,
    error: null,
    fetchStatus: 'idle',
    errorUpdateCount: 0,
    refetch: vi.fn() as unknown as Result['refetch'],
    ...overrides
  }
}

const boom = new Error('boom')

describe('toFacetsStatus', () => {
  it('is available while loading for the first time and on success', () => {
    expect(facetsUnavailable(toFacetsStatus(result({ fetchStatus: 'fetching' })))).toBe(false)
    expect(facetsUnavailable(toFacetsStatus(result({ data: {} })))).toBe(false)
  })

  it('reports an error when the request failed with nothing to show', () => {
    const status = toFacetsStatus(result({ error: boom, errorUpdateCount: 1 }))
    expect(status.error).toBe(boom)
    expect(status.retrying).toBe(false)
    expect(facetsUnavailable(status)).toBe(true)
  })

  it('keeps showing the previous data after a failed background refetch', () => {
    const status = toFacetsStatus(result({ data: {}, error: boom, errorUpdateCount: 1 }))
    expect(status.error).toBeNull()
    expect(facetsUnavailable(status)).toBe(false)
  })

  // Refetching an errored query with no data clears `error` and goes back to
  // pending; the notice (and its focused button) must stay up meanwhile.
  it('is retrying while a refetch after a failure is in flight', () => {
    const status = toFacetsStatus(result({ fetchStatus: 'fetching', errorUpdateCount: 1 }))
    expect(status.retrying).toBe(true)
    expect(facetsUnavailable(status)).toBe(true)
  })

  it('retry() refetches', () => {
    const refetch = vi.fn()
    toFacetsStatus(result({ error: boom, refetch: refetch as unknown as Result['refetch'] })).retry()
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
