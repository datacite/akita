import { afterEach, describe, expect, it, vi } from 'vitest'
import { DoiNotFoundError, fetchDoi } from './doiQuery'

const DOI = '10.5072/akita-doi-query-test'

function work(attributes: Record<string, unknown> = {}) {
  return {
    id: DOI,
    type: 'dois',
    attributes: {
      doi: DOI,
      titles: [{ title: 'A title' }],
      creators: [],
      contributors: [],
      subjects: [],
      ...attributes
    },
    relationships: { client: { data: { id: 'datacite.test', type: 'clients' } } }
  }
}

const included = [
  { id: 'datacite.test', type: 'clients', attributes: { name: 'A repository' } }
]

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

function mockFetch(...responses: Response[]) {
  const fetchMock = vi.fn()
  responses.forEach((r) => fetchMock.mockResolvedValueOnce(r))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('fetchDoi', () => {
  it('looks DataCite DOIs up directly, without searching', async () => {
    const fetchMock = mockFetch(jsonResponse({ data: work(), included }))

    const { data, error } = await fetchDoi(DOI)

    expect(error).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe(`/dois/${DOI}`)
    expect(url.searchParams.get('detail')).toBe('true')
    expect(data?.work.doi).toBe(DOI)
    // the direct endpoint omits `agency`; it only serves DataCite DOIs
    expect(data?.work.registrationAgency).toEqual({ id: 'datacite', name: 'DataCite' })
    expect(data?.work.repository).toEqual({ id: 'datacite.test', name: 'A repository' })
  })

  it('encodes reserved URL characters in the direct lookup path', async () => {
    const fetchMock = mockFetch(jsonResponse({ data: work(), included }))

    await fetchDoi('10.5072/akita#1')

    const url = new URL(fetchMock.mock.calls[0][0])
    // without encoding, `#1` would become a URL fragment and be dropped
    expect(url.pathname).toBe('/dois/10.5072/akita%231')
    expect(url.hash).toBe('')
  })

  // DOI Handbook 2025, 4.7: prefix and suffix are percent-encoded separately,
  // so "/" inside the suffix is encoded.
  it('percent-encodes slashes inside the suffix', async () => {
    const fetchMock = mockFetch(jsonResponse({ data: work(), included }))

    await fetchDoi('10.5072/akita/part/1')

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe('/dois/10.5072/akita%2Fpart%2F1')
  })

  it('keeps dot segments inside the suffix from being resolved away', async () => {
    const fetchMock = mockFetch(jsonResponse({ data: work(), included }))

    await fetchDoi('10.5072/x/../akita')

    // a literal "x/../akita" path would be normalized to "/dois/10.5072/akita",
    // a different DOI
    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe('/dois/10.5072/x%2F..%2Fakita')
  })

  it.each(['10.5072/..', '10.5072/.', '10.5072/', '../dois', 'not-a-doi'])(
    'skips the direct lookup for %j and searches for it exactly',
    async (id) => {
      const fetchMock = mockFetch(
        jsonResponse({ data: [], included: [], meta: { total: 0 } })
      )

      const { error } = await fetchDoi(id)

      expect(fetchMock).toHaveBeenCalledTimes(1)
      const url = new URL(fetchMock.mock.calls[0][0])
      expect(url.pathname).toBe('/dois')
      expect(url.searchParams.get('query')).toBe(`uid:"${id}"`)
      expect(error).toBeInstanceOf(DoiNotFoundError)
    }
  )

  it('falls back to the uid search when the direct lookup misses', async () => {
    const fetchMock = mockFetch(
      jsonResponse({ errors: [{ status: '404' }] }, 404),
      jsonResponse({
        data: [work({ agency: 'crossref' })],
        included,
        meta: { total: 1 }
      })
    )

    const { data, error } = await fetchDoi(DOI)

    expect(error).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const url = new URL(fetchMock.mock.calls[1][0])
    expect(url.pathname).toBe('/dois')
    expect(url.searchParams.get('query')).toBe(`uid:"${DOI}"`)
    expect(url.searchParams.get('include_other_registration_agencies')).toBe('true')
    expect(data?.work.registrationAgency.id).toBe('crossref')
  })

  it('returns a DoiNotFoundError when neither lookup finds the DOI', async () => {
    mockFetch(
      jsonResponse({}, 404),
      jsonResponse({ data: [], included: [], meta: { total: 0 } })
    )

    const { data, error } = await fetchDoi(DOI)

    expect(data).toBeUndefined()
    expect(error).toBeInstanceOf(DoiNotFoundError)
  })

  it('returns a plain error when the search fails', async () => {
    mockFetch(jsonResponse({}, 404), jsonResponse({}, 503))

    const { error } = await fetchDoi(DOI)

    expect(error).not.toBeInstanceOf(DoiNotFoundError)
    expect(error?.message).toContain('503')
  })

  it('aborts with a TimeoutError when the API is too slow', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
        })
      )
    )

    const { error } = await fetchDoi(DOI, { timeoutMs: 20 })

    expect(error?.name).toBe('TimeoutError')
  })

  it('times out even when the wait does not observe the signal', async () => {
    // Next.js's patched fetch awaits its data-cache lock and read before the
    // network request, without watching the signal.
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        new Promise((resolve) =>
          setTimeout(() => resolve(jsonResponse({ data: work(), included })), 500)
        )
      )
    )

    const started = Date.now()
    const { data, error } = await fetchDoi(DOI, { timeoutMs: 20 })

    expect(error?.name).toBe('TimeoutError')
    expect(data).toBeUndefined()
    expect(Date.now() - started).toBeLessThan(400)
  })
})
