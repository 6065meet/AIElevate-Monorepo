import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching Microsoft grant access URL
 * Retrieves the URL for Microsoft OAuth authorization flow
 */
export function useGetMicrosoftGrantAccessQuery(): UseQueryResult<LoginDomain.MicrosoftGrantAccessResponse> {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getMicrosoftGrantAccessUrl'],
    queryFn: async () => {
      try {
        const response =
          await environment.restService.getMicrosoftGrantAccessUrl({})
        return response
      } catch (error) {
        console.error('Failed to fetch Microsoft grant access url:', error)
        throw error
      }
    }
  })
}
