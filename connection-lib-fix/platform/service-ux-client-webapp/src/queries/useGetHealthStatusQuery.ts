import { type UseQueryOptions, useQuery } from '@tanstack/react-query'
import type { HeathCheckDomain } from '@/library-common-resources/validators/domains/HealthCheck'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching health status data
 * Retrieves system health metrics and status information
 */
export function useGetHealthStatusQuery(
  request: HeathCheckDomain.HeathCheckStatusGetRequest,
  options?: Partial<
    UseQueryOptions<HeathCheckDomain.HeathCheckStatusGetResponse>
  >
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getHealthStatusData'],
    queryFn: async () => {
      return environment.restService.getHealthStatusData(request)
    },
    select: (response: HeathCheckDomain.HeathCheckStatusGetResponse) => {
      return response
    },
    ...options
  })
}
