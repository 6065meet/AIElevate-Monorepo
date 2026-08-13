import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching magic link settings
 * Retrieves configuration settings for magic link authentication
 */
export function useGetMagicLinkSettingsQuery(): UseQueryResult<LoginDomain.MagicLinkSettingsGetResponse> {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getMagicLinkSettingsQuery'],
    queryFn: async () => {
      try {
        const response = await environment.restService.getMagicLinkSettings()
        return response
      } catch (error) {
        console.error('Failed to fetch magic link settings:', error)
        throw error
      }
    }
  })
}
