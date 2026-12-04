import { cache } from 'react'
import { Person } from 'src/data/types'
import type { QueryData as Facets } from 'src/data/queries/searchDoiFacetsQuery'
import { buildPersonName, getCountryName, getDateFromParts, normalizeRorUrl } from 'src/utils/helpers'
import { fetchDoisFacets } from './searchDoiFacetsQuery'
import { FACETS, ORCID_API_URL } from 'src/data/constants'

function convertToQueryData(id: string, jsonPerson: any, jsonEmployments: any, facets: Facets | undefined): QueryData {
  const givenName = jsonPerson.name['given-names']?.value || ''
  const familyName = jsonPerson.name['family-name']?.value || ''
  const alternateName = jsonPerson['other-names']['other-name'].map(n => n.content)

  const name = buildPersonName({
    'orcid-id': id,
    'given-names': givenName,
    'family-names': familyName,
    'credit-name': jsonPerson.name['credit-name']?.value || undefined,
  })

  const identifiers = jsonPerson['external-identifiers']['external-identifier'].map(i => ({
    identifierType: i["external-id-type"],
    identifierUrl: i["external-id-url"].value,
    identifier: i["external-id-value"],
  }))

  const links = jsonPerson['researcher-urls']['researcher-url'].map(r => ({
    name: r["url-name"],
    url: r.url.value
  }))

  const countryCode = jsonPerson["addresses"]["address"].length > 0 ? jsonPerson["addresses"]["address"][0]["country"]["value"] : ''
  const countryName = getCountryName(countryCode) || countryCode
  const country = countryCode ? { id: countryCode, name: countryName } : undefined as any

  const employment = jsonEmployments['affiliation-group'].map(a => {
    const org = a.summaries[0]['employment-summary']['organization']['disambiguated-organization'] || {}
    const start = a['summaries'][0]['employment-summary']['start-date'] || {}
    const end = a['summaries'][0]['employment-summary']['end-date'] || {}

    const rorIdentifier =
      org['disambiguation-source'] === 'ROR'
        ? org['disambiguated-organization-identifier']
        : undefined

    return {
      organizationId: rorIdentifier ? normalizeRorUrl(rorIdentifier) : undefined,
      organizationName: a['summaries'][0]['employment-summary']['organization']['name'],
      roleTitle: a['summaries'][0]['employment-summary']['role-title'],
      startDate: getDateFromParts(start?.year?.value, start?.month?.value, start?.day?.value),
      endDate: getDateFromParts(end?.year?.value, end?.month?.value, end?.day?.value),
    }
  })

  return {
    person: {
      id: 'https://orcid.org/' + id,
      name,
      description: jsonPerson.biography?.content || '',
      links,
      identifiers,
      country,
      givenName,
      familyName,
      alternateName,
      citationCount: facets?.works.citationCount || 0,
      viewCount: facets?.works.viewCount || 0,
      downloadCount: facets?.works.downloadCount || 0,
      metricsUnavailable: !facets,
      employment,
      totalWorks: {
        totalCount: facets?.works.totalCount || 0,
        totalContentUrl: facets?.works.totalContentUrl || 0,
        totalOpenLicenses: facets?.works.totalOpenLicenses || 0,
        openLicenseResourceTypes: facets?.works.openLicenseResourceTypes || []
      }
    } as any
  }
}

// The profile's DataCite metrics are optional, so a slow DataCite response
// shouldn't hold up the ORCID profile for long.
export const PERSON_METRICS_TIMEOUT_MS = 5000

// Resolves to undefined if the metrics fail or take longer than timeoutMs.
// Races a deadline as well as aborting: Next.js's patched fetch can wait on its
// data cache before it observes the signal.
function fetchOptionalMetrics(id: string, timeoutMs: number) {
  const signal = AbortSignal.timeout(timeoutMs)
  const deadline = new Promise<undefined>((resolve) => {
    signal.addEventListener('abort', () => resolve(undefined), { once: true })
  })
  const metrics = fetchDoisFacets({ userId: id }, FACETS.METRICS, signal).catch(() => undefined)
  return Promise.race([metrics, deadline])
}

export async function fetchPerson(id: string, { metricsTimeoutMs = PERSON_METRICS_TIMEOUT_MS } = {}) {
  try {
    const options = {
      method: 'GET',
      headers: { 'Content-type': 'application/json' }
    }

    const [person, employments, facets] = await Promise.all([
      fetch(`${ORCID_API_URL}/${id}/person`, options),
      fetch(`${ORCID_API_URL}/${id}/employments`, options),
      // Optional: a failed or slow DataCite metrics request must not turn a
      // valid ORCID profile into an error or a 404.
      fetchOptionalMetrics(id, metricsTimeoutMs)
    ])


    const jsonPerson = await person.json()
    const jsonEmployments = await employments.json()


    const data = convertToQueryData(id, jsonPerson, jsonEmployments, facets?.data)

    return { data }
  } catch (error) {
    return { error }
  }
}

// For server components: generateMetadata and the profile share one lookup
// per request (the abort signal opts the metrics fetch out of Next.js's own
// request memoization).
export const getPerson = cache((id: string) => fetchPerson(id))

export interface QueryData {
  person: Person
}

export interface QueryVar {
  id: string
}
