import type { FacetsStatus } from 'src/data/queries/searchDoiFacetsQuery'
import { ConnectionTypeManager, getValidConnectionType, EMPTY_WORKS, EMPTY_CONNECTION_TYPE_COUNTS, ExternalConnectionCounts, DEFAULT_CONNECTION_TYPE } from './ConnectionTypeManager'
import { PaginationManager, EMPTY_PAGINATION } from './PaginationManager'
import { useDoiRelatedContentQuery } from 'src/data/queries/doiRelatedContentQuery'
import { useConnectionCounts } from './ConnectionCountManager'
import { ConnectionTypeCounts, Pagination, Works } from 'src/data/types'
import { QueryData } from 'src/data/queries/doiQuery'
import { QueryVar } from 'src/data/queries/searchDoiQuery'

export class RelatedContentManager {
  private readonly data: QueryData | undefined
  private readonly loading: boolean
  private readonly error: Error | undefined | null
  private readonly connectionManager: ConnectionTypeManager | null
  private readonly paginationManager: PaginationManager | null
  private readonly connectionType: string
  private readonly facetsLoading: boolean
  private readonly connectionCounts: ExternalConnectionCounts | undefined
  private readonly sankey: boolean
  private readonly facetsStat: FacetsStatus | undefined

  constructor(connectionType: string | undefined, data: QueryData | undefined, loading: boolean, error: Error | undefined | null, facetsLoading: boolean, connectionCounts?: ExternalConnectionCounts, showSankey = false, facetsStatus?: FacetsStatus) {
    this.data = data
    this.loading = loading
    this.facetsLoading = facetsLoading
    this.error = error
    this.connectionType = getValidConnectionType(connectionType)
    this.connectionCounts = connectionCounts
    this.sankey = showSankey
    this.facetsStat = facetsStatus

    if (data?.work) {
      this.connectionManager = new ConnectionTypeManager(data.work, connectionCounts)
      const { works } = this.connectionManager.getWorksAndTitle(connectionType)
      this.paginationManager = new PaginationManager(works)
    } else {
      this.connectionManager = null
      this.paginationManager = null
    }
  }

  get isLoading() : boolean {
    return this.loading
  }

  get facetsAreLoading() : boolean {
    return this.facetsLoading
  }

  get facetsStatus() : FacetsStatus | undefined {
    return this.facetsStat
  }

  get hasError() : boolean {
    return !!this.error
  }

  get errorMessage() : string | undefined {
    return this.error?.message
  }

  get hasData() : boolean {
    return !!this.data
  }

  // Whether the DOI has any related works (matching the current filters).
  private get relatedWorksState() : 'some' | 'none' | 'unknown' {
    // The listing itself is evidence, even while the per-type counts load.
    if ((this.selectedContent.works.totalCount ?? 0) > 0) return 'some'
    // allRelated covers every other connection type, so an empty allRelated
    // listing settles it.
    if (this.connectionType === DEFAULT_CONNECTION_TYPE && this.data) return 'none'

    switch (this.connectionCounts?.allRelatedStatus) {
      case 'success':
        return this.connectionCounts.counts.allRelated > 0 ? 'some' : 'none'
      case 'pending':
        // Any other type with works is enough; otherwise wait for allRelated.
        return this.connectionManager?.hasAnyRelatedWorks() ? 'some' : 'unknown'
      case 'error':
        // Can't tell; show the listing (with its connection types) rather than
        // claiming there are none.
        return 'some'
      default:
        return this.connectionManager?.hasAnyRelatedWorks() ? 'some' : 'none'
    }
  }

  get hasAnyRelatedWorks() : boolean {
    return this.relatedWorksState === 'some'
  }

  get relatedWorksUnknown() : boolean {
    return this.relatedWorksState === 'unknown'
  }

  get showSankey() : boolean {
    return this.sankey
  }

  get connectionTypeCounts(): ConnectionTypeCounts {
    // If we have connection counts from the dedicated hook, use them
    if (this.connectionCounts?.counts) {
      return this.connectionCounts.counts
    }
    // Otherwise fall back to the connection manager's counts
    return this.connectionManager?.getCounts() || EMPTY_CONNECTION_TYPE_COUNTS
  }

  get connectionCountsLoading() : boolean {
    return this.connectionCounts?.isLoading || false
  }

  get connectionCountsError() : boolean {
    return this.connectionCounts?.isError || false
  }

  get selectedContent() : {works: Works, title: string} {
    if (!this.connectionManager) return {works: EMPTY_WORKS, title: ''}
    return this.connectionManager.getWorksAndTitle(this.connectionType)
  }

  get pagination() : Pagination {
    if (!this.paginationManager) return EMPTY_PAGINATION
    return {
      hasPagination: this.paginationManager.hasPagination,
      hasNextPage: this.paginationManager.hasNextPage,
      endCursor: this.paginationManager.endCursor
    }
  }
}

/**
 * @param vars - listing/filter variables from the URL
 * @param relatedDois - DOIs from the primary work's relatedIdentifiers. The page
 *   resolves these on the server, so the related queries start right away and
 *   run once, instead of waiting on (and re-running after) a client lookup.
 * @param showSankey - whether the primary work is a DMP or project
 */
export function useRelatedContentManager(
  vars: QueryVar,
  relatedDois: string[],
  showSankey: boolean
) {
  const varsWithRelatedDois = {
    ...vars,
    uidList: relatedDois
  }

  // Fetch related content
  const { loading, data, error, facetsLoading, facetsStatus } = useDoiRelatedContentQuery(varsWithRelatedDois)
  const connectionCounts = useConnectionCounts(varsWithRelatedDois)

  return new RelatedContentManager(
    varsWithRelatedDois.connectionType,
    data,
    loading,
    error,
    facetsLoading,
    connectionCounts,
    showSankey,
    facetsStatus
  )
}
