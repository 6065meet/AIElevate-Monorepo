import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching Microsoft authentication settings
 * Retrieves configuration settings for Microsoft OAuth integration
 */
export function useGetMicrosoftAuthSettingsQuery(): UseQueryResult<LoginDomain.MicrosoftAuthSettingsGetResponse> {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getMicrosoftAuthSettings'],
    queryFn: async () => {
      try {
        const response =
          await environment.restService.getMicrosoftAuthSettings()
        return response
      } catch (error) {
        environment.logger.error(
          'Failed to fetch Microsoft auth settings:',
          error
        )
        throw error
      }
    }
  })
}
