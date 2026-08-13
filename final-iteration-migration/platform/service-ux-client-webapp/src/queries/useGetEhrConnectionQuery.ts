import { type UseQueryOptions, useQuery } from '@tanstack/react-query'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching EHR connection data
 * Retrieves connection details and status for a specific EHR connection
 */
export function useGetEhrConnectionQuery(
  request: ConnectionDomain.ConnectionGetOneRequest,
  options?: Partial<
    UseQueryOptions<ConnectionDomain.ConnectionGetResponse, Error>
  >
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getEhrConnection', request.connectionId],
    queryFn: async () => {
      return environment.restService.getEhrConnection(request)
    },
    refetchOnWindowFocus: false,
    retry: false,
    ...options
  })
}
