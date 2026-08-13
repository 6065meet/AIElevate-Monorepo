import { useMutation } from '@tanstack/react-query'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for testing connections
 * Provides mutation functionality for validating connection settings
 */
export function usePostTestConnectionMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postTestConnection'],
    mutationFn: async (data: ConnectionDomain.ConnectionTestRequest) => {
      try {
        const response = await environment.restService.postTestConnection(data)
        return response as ConnectionDomain.ConnectionTestResponse
      } catch (error) {
        console.error('Failed to test connection:', error)
        throw error
      }
    },
    retry: false
  })
}
