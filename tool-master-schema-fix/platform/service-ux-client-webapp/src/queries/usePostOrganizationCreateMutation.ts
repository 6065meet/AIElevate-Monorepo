import { useMutation } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for creating organizations with one or more connections.
 */
export function usePostOrganizationCreateMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postOrganizationCreate'],
    mutationFn: async (
      data: OrganizationDomain.OrganizationCreateRequestWithMultipleConnections
    ) => {
      try {
        return await environment.restService.createOrganization(data)
      } catch (error) {
        console.error('Failed to create organization:', error)
        throw error
      }
    }
  })
}
