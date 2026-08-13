import { useMutation } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for creating organizations
 * Provides mutation functionality for creating new organization entities
 */
export function usePostOrganizationCreateMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postOrganizationCreate'],
    mutationFn: async (data: OrganizationDomain.OrganizationCreateRequest) => {
      try {
        const response =
          await environment.restService.postOrganizationCreate(data)
        return response as OrganizationDomain.OrganizationCreateResponse
      } catch (error) {
        console.error('Failed to create organization:', error)
        throw error
      }
    }
  })
}
