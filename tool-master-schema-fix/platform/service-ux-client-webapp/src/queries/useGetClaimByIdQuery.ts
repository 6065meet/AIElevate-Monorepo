import { useQuery } from '@tanstack/react-query'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { useEnvironment } from '@/src/hooks/useStores'
import { ClaimEntity } from '../entities/ClaimEntity'

/**
 * Custom hook to fetch claim data by ID using React Query
 */
export function useGetClaimByIdQuery(
  request: ClaimDomain.ClaimGetRequest,
  enabled = true
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getClaim', request.id],
    queryFn: async () => {
      return environment.claimsV1RestService.getClaim(request)
    },
    select: (response): ClaimEntity => {
      if (!response) {
        throw new Error('Claim not found')
      }
      return new ClaimEntity(response, request.id)
    },
    enabled,
    refetchOnWindowFocus: false,
    retry: false
  })
}
