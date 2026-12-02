'use client'

import React from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import Container from 'react-bootstrap/Container'
import Row from 'react-bootstrap/Row'
import Col from 'react-bootstrap/Col'

import CommonsError from 'src/components/Error/Error'
import Loading from 'src/components/Loading/Loading'
import WorksListing, { SortBy } from 'src/components/WorksListing/WorksListing'
import SearchBox from 'src/components/SearchBox/SearchBox'
import mapSearchparams from './mapSearchParams'
import { useRelatedContentManager } from 'src/data/managers/RelatedContentManager'
import { getValidConnectionType } from 'src/data/managers/ConnectionTypeManager'
import CommonsLayout from 'src/components/CommonsLayout/CommonsLayout'

function getQueryVariables(doi: string, searchParams: URLSearchParams) {
  const { variables, connectionType } = mapSearchparams(
    Object.fromEntries(searchParams.entries()) as any
  )
  // Normalize before it reaches the query: an unknown type would otherwise
  // build a query without the DOI relationship clause.
  return { relatedDoi: doi, ...variables, connectionType: getValidConnectionType(connectionType) }
}

interface Props {
  relatedDois: string[]
  showSankey: boolean
}

export default function RelatedContent({ relatedDois, showSankey }: Props) {
  const doiParams = useParams().doi as string[]
  const doi = decodeURIComponent(doiParams.join('/'))
  const searchParams = useSearchParams()

  const vars = getQueryVariables(doi, searchParams)
  const manager = useRelatedContentManager(vars, relatedDois, showSankey)

  if (manager.isLoading)
    return (
      <Row>
        <Loading />
      </Row>
    )

  if (manager.hasError)
    return (
      <CommonsLayout mainClassName="panel panel-transparent">
        <CommonsError
          title="An error occurred loading related content."
          message={manager.errorMessage}
        />
      </CommonsLayout>
    )

  // An empty listing for one connection type doesn't mean there are no related
  // works; wait for the allRelated count to say.
  if (manager.relatedWorksUnknown)
    return (
      <Row>
        <Loading />
      </Row>
    )

  if (!manager.hasData || !manager.hasAnyRelatedWorks)
    return (
      <>
        <CommonsLayout>
          <h3 className="member-results" id="title">
            Related Works
          </h3>
        </CommonsLayout>
        <CommonsLayout mainClassName="panel panel-transparent">
          <p>No related works found for this DOI.</p>
        </CommonsLayout>
      </>
    )

  const { works, title: displayedConnectionTitle } = manager.selectedContent
  const { hasPagination, hasNextPage, endCursor } = manager.pagination
  const url = '/doi.org/' + doi + '/'
  return (
    <Container fluid>
      <CommonsLayout fluid={false}>
        <Row className="border-bottom ms-1 mb-3">
          <Col className="ps-0">
            <h3 className="member-results border-0 mb-0" id="title">
              Related Works
            </h3>
          </Col>
          <Col xs="auto">
            <SortBy />
          </Col>
        </Row>
      </CommonsLayout>
      <WorksListing
        works={works}
        loading={manager.isLoading}
        loadingFacets={manager.facetsAreLoading}
        connectionTypeCountsLoading={manager.connectionCountsLoading}
        facetsStatus={manager.facetsStatus}
        connectionTypesCounts={manager.connectionTypeCounts}
        showAnalytics={!manager.facetsAreLoading}
        showSankey={manager.showSankey}
        sankeyTitle={`Contributions to ${displayedConnectionTitle}`}
        showClaimStatus={true}
        hasPagination={hasPagination}
        hasNextPage={hasNextPage}
        model={'doi'}
        url={url + '?'}
        endCursor={endCursor}
        searchBox={
          <SearchBox path={url} placeholder="Search within these works..." />
        }
      />
    </Container>
  )
}
