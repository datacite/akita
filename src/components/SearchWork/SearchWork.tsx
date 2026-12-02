'use client'

import React, { Suspense } from 'react'
import Loading from '../Loading/Loading'
import Row from 'react-bootstrap/Row'
import Col from 'react-bootstrap/Col'

import type { Works } from 'src/data/types'
import { QueryVar, useSearchDoiQuery } from 'src/data/queries/searchDoiQuery'
import { useSearchDoiFacetsQuery } from 'src/data/queries/searchDoiFacetsQuery'

import NoResults from 'src/components/NoResults/NoResults'
import WorksListing, { SortBy } from 'src/components/WorksListing/WorksListing'
import { pluralize } from 'src/utils/helpers'
import CommonsLayout from 'src/components/CommonsLayout/CommonsLayout'

interface Props {
  variables: QueryVar
}

export default function SearchWork(props: Props) {
  const { loading, data, error } = useSearchDoiQuery(props.variables)
  const facets = useSearchDoiFacetsQuery(props.variables)

  if (loading) return <Row><Loading /></Row>

  if (error) return (
    <CommonsLayout>
      <NoResults />
    </CommonsLayout>
  )

  // The listing wins for totalCount/nodes/pageInfo: facets may be stale.
  const works = { ...facets.data?.works, ...data?.works } as Works

  return (<>
    <CommonsLayout>
      <h2 className="visually-hidden">Works Results</h2>
      {works.totalCount > 0 && (
        <Row className="border-bottom ms-1 mb-3">
          <Col className="ps-0"><h3 className="member-results border-0 mb-0">{pluralize(works.totalCount, 'Work')}</h3></Col>
          <Col xs="auto"><Suspense><SortBy /></Suspense></Col>
        </Row>
      )}
    </CommonsLayout>
    <WorksListing
      works={works}
      loading={false}
      loadingFacets={facets.loading}
      facetsStatus={facets.status}
      showAnalytics={false}
      sankeyTitle='test'
      showClaimStatus={true}
      model={'doi'}
      url={'doi.org/?'}
      hasPagination={works.totalCount > 25}
      hasNextPage={works.pageInfo.hasNextPage}
      endCursor={works.pageInfo.endCursor}
    />
  </>
  )
}
