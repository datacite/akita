const ONE_HOUR = 60 * 60;
interface FetchConditionalCacheOptions extends RequestInit {
  revalidate?: number;
}

// Fetches through the Next.js data cache (default: revalidate hourly). Next.js
// only stores 200 responses, so error responses are never cached.
async function fetchConditionalCache(
  url: string,
  options?: FetchConditionalCacheOptions
) {
  const { revalidate = ONE_HOUR, ...fetchOptions } = options || {};

  return fetch(url, {
    ...fetchOptions,
    next: { revalidate }
  });
}
export default fetchConditionalCache
