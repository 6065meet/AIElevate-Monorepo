import { useQuery } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for testing organization connection
 * Tests connectivity and validates connection settings for an organization
 */
export function useGetOrganizationTestConnectionQuery(
  request: OrganizationDomain.OrganizationTestConnectionRequest,
  options?: { enabled?: boolean }
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getOrganizationTestConnection', request],
    queryFn: async () => {
      return environment.restService.getOrganizationTestConnection(request)
    },
    select: (
      response: OrganizationDomain.OrganizationTestConnectionResponse | null
    ) => {
      return response
    },
    refetchOnWindowFocus: false,
    retry: false,
    enabled: options?.enabled ?? true
  })
}
