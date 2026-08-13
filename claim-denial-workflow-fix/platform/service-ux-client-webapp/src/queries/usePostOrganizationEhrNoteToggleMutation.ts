import { useMutation } from '@tanstack/react-query'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for toggling organization EHR note functionality
 * Provides mutation functionality for enabling or disabling EHR note uploads
 */
export function usePostOrganizationEhrNoteToggleMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postOrganizationEhrNoteToggle'],
    mutationFn: async (
      request: OrganizationDomain.OrganizationEhrNotesToggleRequest
    ) => {
      try {
        const response =
          await environment.restService.postOrganizationEhrNoteToggle(request)
        return response as OrganizationDomain.OrganizationEhrNotesToggleResponse
      } catch (error) {
        console.error('Failed to enable or disable EHR note uploads:', error)
        throw error
      }
    }
  })
}
