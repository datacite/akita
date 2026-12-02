import { QueryData } from "src/data/queries/doiQuery";
import { QueryVar } from "src/data/queries/searchDoiQuery";
import { useSearchDoiFacetsQuery } from "./searchDoiFacetsQuery";
import { useSearchDoiQuery } from "./searchDoiQuery";
import { FACETS } from "../constants";

export function useDoiRelatedContentQuery(variables: QueryVar) {
  const content = useSearchDoiQuery( variables )
  const facets = useSearchDoiFacetsQuery(variables, [...FACETS.DEFAULT, ...FACETS.SANKEY])

  const loading = content.loading;
  // Only the listing is fatal; without facets the works still render.
  const error = content.error;
  const facetsStatus = facets.status;

  if (loading || error) return { loading, data: undefined, error, facetsLoading: facets.loading, facetsStatus }

  const work = {
    types: {
      resourceTypeGeneral: undefined,

    },
    // The listing wins for totalCount/nodes/pageInfo: the facets result may be
    // cached from another sort order or page.
    [variables.connectionType || "allRelated"]: {
      ...facets.data?.works,
      ...content.data?.works || {}
    }
  }
  return {
    ...content,
    data: { work } as QueryData,
    facetsLoading: facets.loading,
    facetsStatus,
  }
}

export function buildFilterQuery(variables: QueryVar) {
  const queryParts = [
    variables.filterQuery,
    variables.contributor ? `creators_and_contributors.nameIdentifiers.nameIdentifier:"https://orcid.org/${variables.contributor}"` : '',
  ].filter(Boolean);
  const query = queryParts.join(' AND ')

  return query
}

export type { QueryVar, QueryData }
