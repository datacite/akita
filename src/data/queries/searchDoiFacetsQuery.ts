import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { Works } from 'src/data/types'
import { appendFacets, buildQuery, type QueryVar } from './searchDoiQuery'
import { DATACITE_API_URL, DATACITE_API_HEADERS, FACETS } from 'src/data/constants'


function buildDoiSearchParams(variables: QueryVar, facets: string[]): URLSearchParams {
  const searchParams = new URLSearchParams({
    query: buildQuery(variables),
    facets: facets.join(','),
    affiliation: 'true',
    publisher: 'false',
    'disable-facets': 'false',
    include_other_registration_agencies: 'true',
    'page[size]': '0'
  })

  appendFacets(variables, searchParams)

  return searchParams
}


function convertToQueryData(json: any): QueryData {
  const { meta } = json

  // Missing repositories,
  return {
    works: {
      totalCount: meta.total,
      published: meta.published,
      resourceTypes: meta.resourceTypes?.slice(0, 10),
      languages: meta.languages?.slice(0, 10),
      licenses: meta.licensesWithMissing?.slice(0, 10),
      fieldsOfScience: meta.fieldsOfScience?.slice(0, 10),
      affiliations: meta.affiliations,
      repositories: [],
      registrationAgencies: meta.registrationAgencies,
      funders: meta.funders,
      authors: meta.authors?.slice(0, 10),
      creatorsAndContributors: meta.creatorsAndContributors?.slice(0, 10),
      clientTypes: meta.clientTypes?.slice(0, 10),
      clients: meta.clients?.slice(0, 10),
      personToWorkTypesMultilevel: meta.personToWorkTypesMultilevel ?? [],
      citations: meta.citations,
      views: meta.views,
      downloads: meta.downloads,
      citationCount: meta.citationCount,
      viewCount: meta.viewCount,
      downloadCount: meta.downloadCount,
      totalContentUrl: meta.contentUrlCount,
      totalOpenLicenses: meta.openLicensesCount,
      openLicenseResourceTypes: meta.openLicenses,
    }
  }
}

export async function fetchDoisFacets(variables: QueryVar, facets = FACETS.DEFAULT, signal?: AbortSignal) {
  const options = {
    method: 'GET',
    headers: { ...DATACITE_API_HEADERS, accept: 'application/vnd.api+json' },
    signal
  }
  const searchParams = buildDoiSearchParams(variables, facets)

  const res = await fetch(
    `${DATACITE_API_URL}/dois?${searchParams.toString()}`,
    options
  )
  const json = await res.json()
  if (!res.ok) {
    const errorMessage = json?.errors?.title || `Request for facets failed with status: ${res.status}`;
    throw new Error(errorMessage);
  }

  const data = convertToQueryData(json)
  return { data }
}

export function useSearchDoiFacetsQuery(variables: QueryVar, facets = FACETS.DEFAULT) {
  // eslint-disable-next-line no-unused-vars
  const { cursor, ...vars } = variables
  const result = useQuery({
    queryKey: ['doiSearch', vars, 'facets', facets],
    queryFn: async () => fetchDoisFacets(variables, facets),
  })
  const status = toFacetsStatus(result)

  return { loading: result.isPending, data: result.data?.data, error: status.error, status }
}

export interface FacetsStatus {
  // Set when the request failed and there is no data to show.
  error: Error | null
  // A retry after a failure is in flight.
  retrying: boolean
  retry: () => void
}

export function toFacetsStatus(result: Pick<UseQueryResult<unknown, Error>, 'data' | 'error' | 'fetchStatus' | 'errorUpdateCount' | 'refetch'>): FacetsStatus {
  const { data, error, fetchStatus, errorUpdateCount, refetch } = result
  return {
    // A failed background refetch keeps the previous (still valid) data for
    // this key, so only report an error when there is nothing to show.
    error: data === undefined ? error : null,
    // Refetching an errored query with no data clears the error and goes back
    // to pending; errorUpdateCount remembers that it had failed.
    retrying: data === undefined && !error && fetchStatus !== 'idle' && errorUpdateCount > 0,
    retry: () => { void refetch() },
  }
}

// The facet data is missing because the request failed (or is being retried
// after failing); the rest of the page can still render.
export function facetsUnavailable(status: FacetsStatus | undefined): boolean {
  return !!status && (!!status.error || status.retrying)
}


export interface QueryData {
  works: Omit<Works, 'nodes' | 'pageInfo'>
}
