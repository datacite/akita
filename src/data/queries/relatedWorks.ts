import {
  ForceDirectedGraphNode,
  ForceDirectedGraphLink
} from 'src/components/ForceDirectedGraph/ForceDirectedSpec'
import { VERCEL_URL, URLS, COMMONS_URL } from 'src/data/constants'

function getBaseUrl(): string {
  if (process.env.VERCEL_ENV === 'production')
    return COMMONS_URL

  if (VERCEL_URL && VERCEL_URL !== 'localhost:3000')
    return `https://${VERCEL_URL}`

  return URLS.localhost
}

export interface GraphData {
  nodes: ForceDirectedGraphNode[]
  links: ForceDirectedGraphLink[]
}

// Returns an empty graph on failure. Aborting via `signal` (e.g. a timeout)
// rejects instead, so callers can tell a timeout from an empty graph.
export async function getRelatedWorksGraph(doi: string, signal?: AbortSignal): Promise<GraphData> {
  const nullGraph = {
    nodes: [],
    links: []
  }
  const baseUrl = getBaseUrl()
  try {
    const response = await fetch(`${baseUrl}/api/doi/related-graph/${doi}`, { signal })
    if (!response.ok) {
      return nullGraph
    }
    return await response.json()
  } catch (error) {
    if (signal?.aborted) throw error
    // Non-critical data fetch.  If it fails, we return the nullGraph
    return nullGraph
  }
}
