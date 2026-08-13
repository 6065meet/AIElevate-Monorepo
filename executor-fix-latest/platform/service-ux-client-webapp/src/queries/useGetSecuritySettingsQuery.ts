import { useQuery } from '@tanstack/react-query'
import type { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook to fetch security settings data using React Query
 */
export function useGetSecuritySettingsQuery(
  request: SecuritySettingsDomain.SecuritySettingsGetRequest
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getSecuritySettings', request],
    queryFn: async () => {
      return environment.securitySettingsRestService.getSecuritySettings(
        request
      )
    },
    enabled: true, // Allow query to run even when no organizations are selected (treats as all orgs selected)
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    gcTime: 30 * 60 * 1000 // Keep data in cache for 30 minutes after component unmounts
  })
}
