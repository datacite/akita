'use client'

import React, { PropsWithChildren, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { FlagsProvider } from 'flagged'
import { QueryClient, QueryClientProvider, isServer } from '@tanstack/react-query'
import SSRProvider from 'react-bootstrap/SSRProvider'
import { FEATURE_FLAGS } from 'src/data/constants'


// One client per server render, so queries created while rendering (which
// never expire on the server) can't pile up across requests or leak between
// users; one shared client in the browser.
let browserQueryClient: QueryClient | undefined

function getQueryClient() {
  if (isServer) return new QueryClient()
  if (!browserQueryClient) browserQueryClient = new QueryClient()
  return browserQueryClient
}

function FeatureFlagsProvider({ children }: PropsWithChildren) {
  const searchParams = useSearchParams()
  const paramFeatures = searchParams?.getAll('features') || []
  const features = FEATURE_FLAGS.concat(paramFeatures)

  return <FlagsProvider features={features}>{children}</FlagsProvider>
}

export default function Providers({ children }: PropsWithChildren) {
  const queryClient = getQueryClient()

  return (
    <QueryClientProvider client={queryClient}>
      <SSRProvider>
        <Suspense fallback={null}>
          <FeatureFlagsProvider>{children}</FeatureFlagsProvider>
        </Suspense>
      </SSRProvider>
    </QueryClientProvider>
  )
}
