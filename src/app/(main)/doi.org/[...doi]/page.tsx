import React from 'react'
import { Metadata } from 'next'
import { truncate } from 'src/utils/helpers'

import { getDoi } from 'src/data/queries/doiQuery'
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

export default function Page() {
  // Everything renders from layout.tsx: redirects, Content, the related-works
  // graph and listing, and the schema.org script. The layout is not re-run on
  // search-param navigation (sorting, paging), so RelatedContent gets the
  // primary work's related DOIs from the layout's single DOI lookup.
  return null
}
