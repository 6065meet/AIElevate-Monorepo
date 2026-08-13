import { useQuery } from '@tanstack/react-query'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching dashboard overview data
 * Provides dashboard metrics and summary information
 */
export function useGetDashboardOverviewQuery(
  request: DashboardDomain.DashboardOverviewGetRequest
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getDashboardOverview', request],
    queryFn: async () => {
      return environment.restService.getDashboardOverview(request)
    },
    select: (response: DashboardDomain.DashboardOverviewGetResponse) => {
      return response
    }
  })
}
