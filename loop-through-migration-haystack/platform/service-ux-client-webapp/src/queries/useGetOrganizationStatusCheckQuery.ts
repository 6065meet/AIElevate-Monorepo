import { useQuery } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching organization status check
 * Retrieves current status and health information for an organization
 */
export function useGetOrganizationStatusCheckQuery(
  request: OrganizationDomain.OrganizationStatusCheckRequest
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getOrganizationStatusCheck', request],
    queryFn: async () => {
      return environment.restService.getOrganizationStatusCheck(request)
    },
    select: (
      response: OrganizationDomain.OrganizationStatusCheckResponse | null
    ) => {
      return response
    }
  })
}
