import { useMutation } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for creating organizations (Legacy - single connection)
 * @deprecated Use useCreateOrganizationMutation for new code
 */
export function usePostOrganizationCreateMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postOrganizationCreate'],
    mutationFn: async (data: OrganizationDomain.OrganizationCreateRequest) => {
      try {
        const response =
          await environment.restService.createOrganizationLegacy(data)
        return response as OrganizationDomain.OrganizationCreateResponse
      } catch (error) {
        console.error('Failed to create organization:', error)
        throw error
      }
    }
  })
}
