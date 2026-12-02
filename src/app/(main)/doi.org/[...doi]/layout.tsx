import React, { Suspense } from 'react'
import { redirect, notFound } from 'next/navigation'
import Script from 'next/script'
import { PropsWithChildren } from 'react'

import { rorFromUrl, extractRelatedDois, isDMP, isProject } from 'src/utils/helpers'
import { fetchCrossrefFunder } from 'src/data/queries/crossrefFunderQuery'
import { getDoi, DoiNotFoundError } from 'src/data/queries/doiQuery'
import Content from './Content'
import RelatedAggregateGraph from './RelatedAggregateGraph'
import RelatedContent from './RelatedContent'
import Loading from 'src/components/Loading/Loading'
import CommonsError from 'src/components/Error/Error'
import CommonsLayout from 'src/components/CommonsLayout/CommonsLayout'

interface Props extends PropsWithChildren {
  params: Promise<{
    doi: string[]
  }>
}

export default async function Layout(props: Props) {
  const params = await props.params
  const doi = decodeURIComponent(params.doi.join('/'))

  // Handle Crossref Funder redirect (moved from page.tsx)
  if (doi.startsWith('10.13039')) {
    const { data } = await fetchCrossrefFunder(doi)

    if (!data?.organization?.id) notFound()

    const rorPath = rorFromUrl(data.organization.id)
    if (!rorPath) notFound()

    redirect(`/ror.org/${rorPath}`)
  }

  // Fetch DOI data (moved from page.tsx)
  const { data, error } = await getDoi(doi)

  if (error instanceof DoiNotFoundError) notFound()
  // Render the failure in place: throwing would replace the whole page with the
  // global "Something went wrong" error.
  if (error || !data?.work)
    return (
      <CommonsLayout>
        <CommonsError
          title="An error occurred loading this DOI."
          message={
            error?.name === 'TimeoutError'
              ? 'The DataCite API took too long to respond. Please try again.'
              : error?.message
          }
        />
      </CommonsLayout>
    )

  const schemaOrg = data.work.schemaOrg

  return (
    <>
      <h1 className="visually-hidden">Works Page</h1>
      <h2 className="visually-hidden">Primary Work Details</h2>
      <Suspense fallback={<Loading />}>
        <Content doi={doi} />
      </Suspense>
      
      <Suspense>
        <RelatedAggregateGraph doi={doi} />
      </Suspense>
      
      {/* Script tag moved here since we have data.work here */}
      {schemaOrg && (
        <Script type="application/ld+json" id="schemaOrg">{schemaOrg}</Script>
      )}
      
      <RelatedContent
        relatedDois={extractRelatedDois(data.work)}
        showSankey={isDMP(data.work) || isProject(data.work)}
      />

      {/* page.tsx renders nothing; kept for the route */}
      {props.children}
    </>
  )
}
