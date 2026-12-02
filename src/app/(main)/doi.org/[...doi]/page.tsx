import React from 'react'
import { Metadata } from 'next'
import { truncate, extractRelatedDois, isDMP, isProject } from 'src/utils/helpers'

import { getDoi } from 'src/data/queries/doiQuery'
import RelatedContent from './RelatedContent'
import { COMMONS_URL, LOGO_URL } from 'src/data/constants'


interface Props {
  params: Promise<{
    doi: string[]
  }>
}



export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const doi = decodeURIComponent(params.doi.join('/'))

  const { data } = await getDoi(doi)

  if (!data) return {
    title: '',
    description: '',
    openGraph: {
      title: '',
      description: '',
      url: '',
      // type: type,
      images: [{ url: '' }]
    }
  }

  const title = `DataCite Commons: ${data.work.titles[0]?.title || 'No Title'}`
  const description = !data.work.descriptions[0]
    ? undefined
    : truncate(data.work.descriptions[0].description, {
      length: 2500,
      separator: '… '
    })

  // TODO: Refer here for type https://nextjs.org/docs/app/api-reference/functions/generate-metadata#generatemetadata-function:~:text=image.png%22%20/%3E-,Good%20to%20know,-%3A
  // https://nextjs.org/docs/app/api-reference/functions/generate-metadata#generatemetadata-function:~:text=image.png%22%20/%3E-,Good%20to%20know,-%3A
  // const type = metadata.work.registrationAgency.id !== 'datacite' && metadata.work.types.resourceType
  //   ? metadata.work.types.resourceType.toLowerCase()
  //   : metadata.work.types.resourceTypeGeneral?.toLowerCase() || undefined


  return {
    title,
    description,

    openGraph: {
      title,
      description,
      url: `${COMMONS_URL}/doi.org/${data.work.doi}`,
      // type: type,
      images: [{ url: LOGO_URL }]
    }
  }
}

export default async function Page(props: Props) {
  // Redirect handling, Content, RelatedAggregateGraph and the schema.org
  // script live in layout.tsx.
  const params = await props.params
  const doi = decodeURIComponent(params.doi.join('/'))

  // Deduplicated with the layout's lookup by React cache. The layout renders
  // the error state when this fails, so there is nothing to show here.
  const { data } = await getDoi(doi)
  const work = data?.work
  if (!work) return null

  return (
    <RelatedContent
      relatedDois={extractRelatedDois(work)}
      showSankey={isDMP(work) || isProject(work)}
    />
  )
}
