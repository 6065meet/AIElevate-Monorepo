import { useMutation, useQueryClient } from '@tanstack/react-query'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for bulk editing users
 * Provides mutation functionality for updating multiple users at once
 */
export function usePostBulkEditUsersMutation() {
  const environment = useEnvironment()
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: ['postBulkEditUsers'],
    mutationFn: async (data: UserDomain.UsersBulkUpdateRequest) => {
      try {
        const response = await environment.restService.postBulkEditUsers(data)
        return UserDomain.validators.UsersBulkUpdateResponseSchema.parse(
          response
        )
      } catch (error) {
        console.error('Failed to bulk update users:', error)
        throw error
      }
    },
    onSuccess: () => {
      // before invalidating queries to refetch the data
      // Invalidate getUsers query
      //queryClient.invalidateQueries({ queryKey: ['getUsers'] })

      // Invalidate getRoles query - specifically targeting the root query key
      queryClient.invalidateQueries({ queryKey: ['getRoles'] })

      // Invalidate all postRoleUsers queries regardless of parameters
      queryClient.invalidateQueries({
        queryKey: ['postRoleUsers'],
        refetchType: 'all'
      })

      // Additionally invalidate any other related queries
      queryClient.invalidateQueries({ queryKey: ['getUserRoles'] })
    }
  })
}
