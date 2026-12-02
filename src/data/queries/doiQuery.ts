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

function buildDoiUrl(id: string): string {
  const path = id.split('/').map(encodeURIComponent).join('/')
  return `${DATACITE_API_URL}/dois/${path}?${new URLSearchParams(DETAIL_PARAMS)}`
}

function convertToQueryData(work: any, included: any[]): QueryData {
  return {
    work: mapJsonToWork(work, included)
  }
}

interface FetchDoiOptions {
  timeoutMs?: number
}

export async function fetchDoi(
  id: string,
  { timeoutMs }: FetchDoiOptions = {}
): Promise<{ data?: QueryData; error?: Error }> {
  try {
    const options = {
      method: 'GET',
      headers: { ...DATACITE_API_HEADERS, accept: 'application/vnd.api+json' },
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined
    }

    // Look DataCite DOIs up directly: a key lookup is consistently fast, while
    // the uid search below intermittently takes 10-15s.
    const directRes = await fetchConditionalCache(buildDoiUrl(id), options)
    if (directRes.ok) {
      const json = await directRes.json()
      // The direct endpoint only serves DataCite DOIs and omits `agency`.
      const work = {
        ...json.data,
        attributes: { agency: 'datacite', ...json.data.attributes }
      }
      return { data: convertToQueryData(work, json.included) }
    }

    // Not found directly (e.g. a Crossref DOI): search all registration agencies.
    const res = await fetchConditionalCache(
      `${DATACITE_API_URL}/dois?${buildDoiSearchParams(id).toString()}`,
      options
    )
    if (!res.ok) throw new Error(`Request for DOI failed with status: ${res.status}`)
    const json = await res.json()

    if (json.meta.total === 0) throw new DoiNotFoundError(id)
    // Don't throw this error until https://github.com/datacite/datacite/issues/1836 gets resolved
    // if (json.meta.total > 1) throw new Error('Multiple works found')

    return { data: convertToQueryData(json.data[0], json.included) }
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
