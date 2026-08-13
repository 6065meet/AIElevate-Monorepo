import { useQuery } from '@tanstack/react-query'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook to fetch claim EDI file data using React Query
 */
export function useGetClaimEdiFileQuery(
  request: ClaimDomain.ClaimEdiFileGetRequest,
  enabled = true
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getClaimEdiFile', request.id],
    queryFn: async () =>
      environment.claimsV1RestService.getClaimEdiFile(request),
    enabled,
    refetchOnWindowFocus: false,
    retry: false
  })
}
