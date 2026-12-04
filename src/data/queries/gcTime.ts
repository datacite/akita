import { isServer } from '@tanstack/react-query'

// An explicit gcTime starts a timer when the query is created, even on the
// server, and that timer keeps the whole per-request QueryClient alive until
// it fires. On the server use Infinity (TanStack's server default), which
// schedules no timer, so the client is freed when the render finishes.
export function browserGcTime(ms: number): number {
  return isServer ? Infinity : ms
}
