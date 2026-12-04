import { describe, expect, it } from 'vitest'
import { RelatedContentManager } from './RelatedContentManager'
import { EMPTY_CONNECTION_TYPE_COUNTS, type ExternalConnectionCounts } from './ConnectionTypeManager'
import type { QueryData } from 'src/data/queries/doiQuery'
import type { ConnectionTypeCounts } from 'src/data/types'

// The shape useDoiRelatedContentQuery returns: the listing for one connection type.
function listing(connectionType: string, totalCount: number): QueryData {
  return {
    work: {
      types: {},
      [connectionType]: {
        totalCount,
        nodes: [],
        pageInfo: { hasNextPage: false, endCursor: '' }
      }
    }
  } as unknown as QueryData
}

function counts(
  allRelatedStatus: ExternalConnectionCounts['allRelatedStatus'],
  values: Partial<ConnectionTypeCounts> = {}
): ExternalConnectionCounts {
  return {
    counts: { ...EMPTY_CONNECTION_TYPE_COUNTS, ...values },
    allRelatedStatus,
    isLoading: allRelatedStatus === 'pending',
    isError: allRelatedStatus === 'error',
    errors: []
  }
}

function manager(connectionType: string, data: QueryData, connectionCounts: ExternalConnectionCounts) {
  return new RelatedContentManager(connectionType, data, false, null, false, connectionCounts)
}

describe('RelatedContentManager related-works state', () => {
  it('trusts a non-empty listing even while counts are pending', () => {
    const m = manager('citations', listing('citations', 3), counts('pending'))
    expect(m.hasAnyRelatedWorks).toBe(true)
    expect(m.relatedWorksUnknown).toBe(false)
  })

  it('treats an empty allRelated listing as no related works without waiting on counts', () => {
    const m = manager('allRelated', listing('allRelated', 0), counts('pending'))
    expect(m.hasAnyRelatedWorks).toBe(false)
    expect(m.relatedWorksUnknown).toBe(false)
  })

  it('waits for the allRelated count when a subtype listing is empty', () => {
    const m = manager('citations', listing('citations', 0), counts('pending'))
    expect(m.relatedWorksUnknown).toBe(true)
    expect(m.hasAnyRelatedWorks).toBe(false)
  })

  it('does not wait on allRelated when another type already has works', () => {
    const m = manager('citations', listing('citations', 0), counts('pending', { references: 2 }))
    expect(m.hasAnyRelatedWorks).toBe(true)
    expect(m.relatedWorksUnknown).toBe(false)
  })

  it('uses a loaded allRelated count for an empty subtype listing', () => {
    expect(manager('citations', listing('citations', 0), counts('success', { allRelated: 1 })).hasAnyRelatedWorks).toBe(true)

    const none = manager('citations', listing('citations', 0), counts('success'))
    expect(none.hasAnyRelatedWorks).toBe(false)
    expect(none.relatedWorksUnknown).toBe(false)
  })

  it('shows the listing rather than claiming none when the allRelated count failed', () => {
    const m = manager('citations', listing('citations', 0), counts('error'))
    expect(m.hasAnyRelatedWorks).toBe(true)
  })

  it('falls back to allRelated for an unknown connection type', () => {
    const m = manager('bogus', listing('allRelated', 0), counts('pending'))
    expect(m.hasAnyRelatedWorks).toBe(false)
    expect(m.relatedWorksUnknown).toBe(false)
  })
})
