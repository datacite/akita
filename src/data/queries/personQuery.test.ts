import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPerson } from './personQuery'

const ORCID = '0000-0001-2345-6789'

const orcidPerson = {
  name: { 'given-names': { value: 'Ada' }, 'family-name': { value: 'Lovelace' } },
  'other-names': { 'other-name': [] },
  'external-identifiers': { 'external-identifier': [] },
  'researcher-urls': { 'researcher-url': [] },
  addresses: { address: [] },
  biography: { content: 'Mathematician' }
}
const orcidEmployments = { 'affiliation-group': [] }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status })

// Routes by URL: the ORCID person/employments requests and the DataCite
// metrics (facets) request run in parallel.
function mockFetch(metrics: () => Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('/person')) return Promise.resolve(json(orcidPerson))
    if (url.endsWith('/employments')) return Promise.resolve(json(orcidEmployments))
    return metrics()
  }))
}

describe('fetchPerson', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('includes the DataCite metrics when they load', async () => {
    mockFetch(async () => json({ meta: { total: 12, citationCount: 3, viewCount: 4, downloadCount: 5 } }))

    const { data, error } = await fetchPerson(ORCID)

    expect(error).toBeUndefined()
    expect(data?.person.metricsUnavailable).toBe(false)
    expect(data?.person.totalWorks.totalCount).toBe(12)
    expect(data?.person.citationCount).toBe(3)
  })

  it('still returns the profile when the metrics request fails', async () => {
    mockFetch(async () => json({ errors: { title: 'boom' } }, 500))

    const { data, error } = await fetchPerson(ORCID)

    expect(error).toBeUndefined()
    expect(data?.person.name).toContain('Lovelace')
    expect(data?.person.description).toBe('Mathematician')
    expect(data?.person.metricsUnavailable).toBe(true)
    expect(data?.person.totalWorks.totalCount).toBe(0)
  })

  it('does not wait for a stalled metrics request', async () => {
    mockFetch(() => new Promise<Response>(() => {})) // never settles

    const { data, error } = await fetchPerson(ORCID, { metricsTimeoutMs: 20 })

    expect(error).toBeUndefined()
    expect(data?.person.name).toContain('Lovelace')
    expect(data?.person.metricsUnavailable).toBe(true)
  })
})
