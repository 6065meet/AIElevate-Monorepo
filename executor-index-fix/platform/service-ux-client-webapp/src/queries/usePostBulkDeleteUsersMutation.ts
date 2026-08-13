import { useMutation, useQueryClient } from '@tanstack/react-query'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for bulk deleting users
 * Provides mutation functionality for removing multiple users at once
 */
export function usePostBulkDeleteUsersMutation() {
  const environment = useEnvironment()
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: ['postBulkDeleteUsers'],
    mutationFn: async (data: UserDomain.UsersBulkDeleteRequest) => {
      try {
        const response = await environment.restService.postBulkDeleteUsers(data)
        return UserDomain.validators.UsersBulkDeleteResponseSchema.parse(
          response
        )
      } catch (error) {
        console.error('Failed to bulk delete users:', error)
        throw error
      }
    }
  })
}
