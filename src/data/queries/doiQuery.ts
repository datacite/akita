import { cache } from 'react'
import { WorkMetadata, Work } from 'src/data/types'
import { mapJsonToWork } from 'src/utils/helpers'
import fetchConditionalCache from 'src/utils/fetchConditionalCache'
import { DATACITE_API_URL, DATACITE_API_HEADERS } from 'src/data/constants'

// Upper bound for the server-rendered DOI page's blocking DOI lookup. The page
// runs under the Vercel function maxDuration (16s, see vercel.json) and the
// related-works graph is rendered after this lookup, so both must fit inside it.
export const DOI_SERVER_TIMEOUT_MS = 7000

export class DoiNotFoundError extends Error {
  constructor(id: string) {
    super(`No works found for ${id}`)
    this.name = 'DoiNotFoundError'
  }
}

const DETAIL_PARAMS = {
  include: 'client',
  affiliation: 'true',
  publisher: 'true',
  detail: 'true'
}

function buildDoiSearchParams(id: string): URLSearchParams {
  return new URLSearchParams({
    ...DETAIL_PARAMS,
    query: `uid:"${id}"`,
    'disable-facets': 'true',
    include_other_registration_agencies: 'true'
  })
}

// URL for the direct lookup, percent-encoded as the DOI Handbook specifies
// (2025, section 4.7): prefix and suffix are encoded separately, so a "/"
// inside the suffix becomes %2F and can't form a path segment that URL parsing
// would rewrite (e.g. "10.1234/a/../b" would otherwise request "10.1234/b").
// Returns null when the URL would still be rewritten (a suffix of "." or "..")
// or the input isn't DOI-shaped; those go straight to the exact uid search.
function buildDoiUrl(id: string): string | null {
  const slash = id.indexOf('/')
  if (slash === -1) return null

  const prefix = id.slice(0, slash)
  const suffix = id.slice(slash + 1)
  if (!/^\d+(\.\d+)*$/.test(prefix)) return null
  if (suffix === '' || suffix === '.' || suffix === '..') return null

  return `${DATACITE_API_URL}/dois/${prefix}/${encodeURIComponent(suffix)}?${new URLSearchParams(DETAIL_PARAMS)}`
}

function convertToQueryData(work: any, included: any[]): QueryData {
  return {
    work: mapJsonToWork(work, included)
  }
}

interface FetchDoiOptions {
  timeoutMs?: number
}

async function lookupDoi(id: string, signal?: AbortSignal): Promise<QueryData> {
  const options = {
    method: 'GET',
    headers: { ...DATACITE_API_HEADERS, accept: 'application/vnd.api+json' },
    signal
  }

  // Look DataCite DOIs up directly: a key lookup is consistently fast, while
  // the uid search below intermittently takes 10-15s.
  const directUrl = buildDoiUrl(id)
  if (directUrl) {
    const directRes = await fetchConditionalCache(directUrl, options)
    if (directRes.ok) {
      const json = await directRes.json()
      // The direct endpoint only serves DataCite DOIs and omits `agency`.
      const work = {
        ...json.data,
        attributes: { agency: 'datacite', ...json.data.attributes }
      }
      return convertToQueryData(work, json.included)
    }
  }

  // Not found directly (e.g. a Crossref DOI), or not looked up directly:
  // search all registration agencies.
  const res = await fetchConditionalCache(
    `${DATACITE_API_URL}/dois?${buildDoiSearchParams(id).toString()}`,
    options
  )
  if (!res.ok) throw new Error(`Request for DOI failed with status: ${res.status}`)
  const json = await res.json()

  if (json.meta.total === 0) throw new DoiNotFoundError(id)
  // Don't throw this error until https://github.com/datacite/datacite/issues/1836 gets resolved
  // if (json.meta.total > 1) throw new Error('Multiple works found')

  return convertToQueryData(json.data[0], json.included)
}

// Rejects with the signal's TimeoutError once timeoutMs passes, whatever the
// lookup is waiting on. The signal alone is not enough: Next.js's patched fetch
// awaits its data-cache lock and read before the network request without
// observing the signal, and drops the signal when revalidating stale entries.
function withDeadline<T>(
  timeoutMs: number | undefined,
  run: (signal?: AbortSignal) => Promise<T>
): Promise<T> {
  if (!timeoutMs) return run()

  const signal = AbortSignal.timeout(timeoutMs)
  const deadline = new Promise<never>((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })
  return Promise.race([run(signal), deadline])
}

export async function fetchDoi(
  id: string,
  { timeoutMs }: FetchDoiOptions = {}
): Promise<{ data?: QueryData; error?: Error }> {
  try {
    const data = await withDeadline(timeoutMs, (signal) => lookupDoi(id, signal))
    return { data }
  } catch (error) {
    return { error: error as Error }
  }
}

// For server components: bounded by DOI_SERVER_TIMEOUT_MS, and deduplicated
// per request with React cache (Next.js does not memoize fetches that pass an
// AbortSignal, and generateMetadata, the layout and Content all need the DOI).
export const getDoi = cache((id: string) =>
  fetchDoi(id, { timeoutMs: DOI_SERVER_TIMEOUT_MS })
)

export interface MetadataQueryData {
  work: WorkMetadata
}

export interface QueryData {
  work: Work
}

export interface QueryVar {
  id: string
}
