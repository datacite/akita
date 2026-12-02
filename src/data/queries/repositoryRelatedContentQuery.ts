import { FACETS } from '../constants'
import { useSearchDoiQuery, QueryVar } from "./searchDoiQuery";
import { useSearchDoiFacetsQuery } from './searchDoiFacetsQuery'
import type { Works } from 'src/data/types';


export function useRepositoryRelatedContentQuery(variables: QueryVar) {
  const results = useSearchDoiQuery(variables)
  const facets = useSearchDoiFacetsQuery(variables, [...FACETS.DEFAULT, ...FACETS.METRICS])

  const loading = results.loading;
  // Only the listing is fatal; without facets the works still render.
  const error = results.error;

  // if (loading || error) return { loading, data: undefined, error }


  // The listing wins for totalCount/nodes/pageInfo: facets may be stale.
  const works = {
    ...facets.data?.works,
    ...results.data?.works || {}
  }

  return {
    ...results,
    loading,
    error,
    data: { works } as QueryData,
    facetsLoading: facets.loading,
    facetsStatus: facets.status,
  }
}

export interface QueryData {
  works: Works
}
