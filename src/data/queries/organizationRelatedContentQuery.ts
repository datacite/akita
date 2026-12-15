import { Works } from "src/data/types";
import { useSearchDoiQuery, QueryVar } from "./searchDoiQuery";
import { useSearchDoiFacetsQuery } from "./searchDoiFacetsQuery";


export function useOrganizationRelatedContentQuery(variables: QueryVar) {
  const results = useSearchDoiQuery(variables)
  const facets = useSearchDoiFacetsQuery(variables)

  // Wait for facets on the first load, but not while retrying them after a
  // failure: the works stay on screen.
  const loading = results.loading || (facets.loading && !facets.status.retrying);
  // Only the listing is fatal; without facets the works still render.
  const error = results.error;
  const facetsStatus = facets.status;

  if (loading || error) return { loading, data: undefined, error, facetsLoading: facets.loading, facetsStatus }


  const organization = {
    // The listing wins for totalCount/nodes/pageInfo: facets may be stale.
    works: {
      ...facets.data?.works,
      ...results.data?.works || {}
    }
  }

  return {
    ...results,
    data: { organization } as QueryData,
    facetsLoading: facets.loading,
    facetsStatus,
  }
}


export interface QueryData {
  organization: {
    works: Works
  }
}

export type { QueryVar }
