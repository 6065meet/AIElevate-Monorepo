import { useQuery } from '@tanstack/react-query'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { useEnvironment } from '@/src/hooks/useStores'
import {
  type ClaimSummaryEntitiesResponse,
  ClaimSummaryEntity
} from '../entities/ClaimSummaryEntity'

/**
 * Custom hook to fetch paginated claims data using React Query
 */
export function useGetClaimsQuery(request: ClaimDomain.ClaimListRequest) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getClaims', request],
    queryFn: async () => {
      const response = await environment.claimsRestService.getClaims(request)
      if (!response) {
        throw new Error('Failed to fetch claims')
      }
      return response
    },
    select: (response: ClaimDomain.ClaimListResponse) => {
      const { t } = environment.i18n.i18nHelpers
      const claimSummaryEntities = response.docs.map(doc =>
        ClaimSummaryEntity.createEntity(doc, t)
      )

      const claimsResponse: ClaimSummaryEntitiesResponse = {
        claims: claimSummaryEntities,
        totalCount: response.totals.count,
        searchAfter: response.searchAfter
      }

      return claimsResponse
    },
    enabled: true, // Allow query to run even when no organizations are selected (treats as all orgs selected)
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    gcTime: 30 * 60 * 1000 // Keep data in cache for 30 minutes after component unmounts
  })
}
