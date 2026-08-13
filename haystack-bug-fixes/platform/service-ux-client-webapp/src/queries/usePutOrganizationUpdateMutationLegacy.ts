import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useEnvironment } from '@/src/hooks/useStores'

interface OrganizationUpdateParams {
  id: string
  data: OrganizationDomain.OrganizationUpdateRequest
}

/**
 * Custom hook for updating organization data (Legacy - single connection)
 * @deprecated This hook uses the legacy single-connection update endpoint
 */
export function usePutOrganizationUpdateMutationLegacy(): UseMutationResult<
  OrganizationDomain.OrganizationUpdateResponse,
  Error,
  OrganizationUpdateParams
> {
  const environment = useEnvironment()
  const { error: logError } = useDebugLog()

  return useMutation({
    mutationKey: ['updateOrganization'],
    mutationFn: async (params: OrganizationUpdateParams) => {
      try {
        const response = await environment.restService.updateOrganizationLegacy(
          params.id,
          params.data
        )
        return response
      } catch (error) {
        logError('Failed to update organization:', error)
        throw error
      }
    }
  })
}
