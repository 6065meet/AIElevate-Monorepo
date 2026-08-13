import { useQuery } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching organization list
 * Retrieves a list of organizations based on request criteria
 */
export function useGetOrganizationListQuery(
  request: OrganizationDomain.OrganizationSummaryGetRequest,
  options?: { enabled?: boolean }
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getOrganizationList', request],
    queryFn: async () => {
      return environment.restService.getOrganizationList(request)
    },
    select: (
      response: OrganizationDomain.OrganizationsSummaryGetResponse | null
    ) => {
      return response
    },
    refetchOnWindowFocus: false,
    enabled: options?.enabled !== false
  })
}
