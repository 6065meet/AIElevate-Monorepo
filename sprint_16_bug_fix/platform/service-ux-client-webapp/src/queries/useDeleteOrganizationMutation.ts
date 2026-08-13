import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * React Query mutation hook for deleting an organization
 */
export function useDeleteOrganizationMutation(): UseMutationResult<
  OrganizationDomain.OrganizationDeleteResponse,
  Error,
  OrganizationDomain.OrganizationDeleteRequest,
  unknown
> {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['deleteOrganization'],
    mutationFn: async (data: OrganizationDomain.OrganizationDeleteRequest) => {
      try {
        const response = await environment.restService.deleteOrganization(data)
        return response
      } catch (error) {
        console.error('Failed to delete organization:', error)
        throw error
      }
    }
  })
}
