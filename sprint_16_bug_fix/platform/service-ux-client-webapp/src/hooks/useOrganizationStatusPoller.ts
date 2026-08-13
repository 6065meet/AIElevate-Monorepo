import { useQuery } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

// Shared constant to ensure cache key consistency across components
export const DEFAULT_REQUEST: OrganizationDomain.OrganizationStatusCheckRequest =
  {}

export interface UseOrganizationStatusPollerOptions {
  request?: OrganizationDomain.OrganizationStatusCheckRequest
  intervalMs?: number
  enabled?: boolean
}

/**
 * Custom hook that polls organization status at a specified interval
 * Provides real-time organization status updates with configurable polling
 */
export function useOrganizationStatusPoller(
  options: UseOrganizationStatusPollerOptions = {}
) {
  const environment = useEnvironment()

  const {
    request = DEFAULT_REQUEST,
    intervalMs = 3600000, // 1 hour default
    enabled = true
  } = options

  return useQuery({
    queryKey: ['organizationStatusPoller', request],
    queryFn: async () => {
      return environment.restService.getOrganizationStatusCheck(request)
    },
    select: (
      response: OrganizationDomain.OrganizationStatusCheckResponse | null
    ) => {
      return response
    },
    enabled,
    refetchInterval: intervalMs,
    refetchIntervalInBackground: true, // We want it to continue polling even if the tab is not active, since we only fetch once per hour
    refetchOnWindowFocus: false, // Do not refetch when the window gains focus to avoid unnecessary requests
    staleTime: 1000, // set to 1 second so that multiple fetches during one page load should not cause multiple requests
    gcTime: 5000 // 5 seconds to balance quick cleanup with caching efficiency
  })
}
