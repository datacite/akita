'use client'

import React from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import type { FacetsStatus } from 'src/data/queries/searchDoiFacetsQuery'

type Props = {
  status: FacetsStatus
}

// Shown when the facets request failed but the works loaded. The retry button
// stays mounted while retrying (aria-disabled rather than disabled) so keyboard
// focus isn't lost.
export default function FacetsUnavailable({ status }: Props) {
  const { retrying, retry } = status

  return (
    <Alert variant="warning" className="small py-2" role="status">
      Some filters and the charts for these works couldn&apos;t be loaded.{' '}
      <Button
        variant="link"
        size="sm"
        className="p-0 align-baseline"
        aria-disabled={retrying}
        onClick={() => { if (!retrying) retry() }}
      >
        {retrying ? 'Retrying…' : 'Try again'}
      </Button>
    </Alert>
  )
}
