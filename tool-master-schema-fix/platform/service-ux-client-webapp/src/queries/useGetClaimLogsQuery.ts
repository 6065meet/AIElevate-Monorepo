import { useQuery } from '@tanstack/react-query'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook to fetch claim logs data using React Query
 */
export function useGetClaimLogsQuery(
  request: ClaimDomain.ClaimLogsGetRequest,
  enabled = true
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getClaimLogs', request.id],
    queryFn: async () => environment.claimsV1RestService.getClaimLogs(request),
    select: (
      response: ClaimDomain.ClaimLogsGetResponse
    ): ClaimDomain.ClaimLogsGetResponse => response,
    enabled,
    refetchOnWindowFocus: false,
    retry: false
  })
}
