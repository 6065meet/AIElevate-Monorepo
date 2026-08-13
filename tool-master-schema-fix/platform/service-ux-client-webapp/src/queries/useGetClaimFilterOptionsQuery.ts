import { useQuery } from '@tanstack/react-query'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { useEnvironment } from '@/src/hooks/useStores'
import { ClaimFilterOptionsEntity } from '../entities/ClaimFilterOptionsEntity'

/**
 * Custom hook to fetch claim filter options using React Query
 * Provides autocomplete options for specific claim fields based on a search prefix
 */
export function useGetClaimFilterOptionsQuery(
  request: ClaimDomain.ClaimFilterOptionsRequest,
  enabled = true
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getClaimFilterOptions', request],
    queryFn: async (): Promise<ClaimDomain.ClaimFilterOptionsResponse> => {
      return environment.claimsV1RestService.getFilterOptions(request)
    },
    select: (
      response: ClaimDomain.ClaimFilterOptionsResponse
    ): ClaimFilterOptionsEntity => {
      return ClaimFilterOptionsEntity.createEntity(response)
    },
    enabled, // Allow fetching even without search term for initial options
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: 2 * 60 * 1000, // Consider data fresh for 2 minutes (shorter for autocomplete)
    gcTime: 5 * 60 * 1000 // Keep data in cache for 5 minutes
  })
}
