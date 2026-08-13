import { useMutation } from '@tanstack/react-query'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for updating organization connections (Legacy)
 * @deprecated For legacy modal only - new code should use stores directly
 * Provides mutation functionality for modifying organization connection settings
 */
export function usePutOrganizationConnectionMutationLegacy() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['putOrganizationConnection'],
    mutationFn: async (data: {
      connectionId: string
      request: ConnectionDomain.ConnectionUpdateRequest
    }) => {
      try {
        const response = await environment.restService.updateConnection(
          data.connectionId,
          data.request
        )

        return ConnectionDomain.validators.ConnectionUpdateResponseSchema.parse(
          response
        )
      } catch (error) {
        console.error('Failed to update organization connection:', error)
        throw error
      }
    }
  })
}
