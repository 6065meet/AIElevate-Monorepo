import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Hook for deleting a user account
 * @returns A mutation function for deleting a user
 */
export function useDeleteUserMutation(): UseMutationResult<
  UserDomain.UserDeleteResponse,
  Error,
  UserDomain.UserDeleteRequest,
  unknown
> {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['deleteUser'],
    mutationFn: async (data: UserDomain.UserDeleteRequest) => {
      try {
        const response = await environment.restService.deleteUser(data)
        return response
      } catch (error) {
        console.error('Failed to delete user:', error)
        throw error
      }
    }
  })
}
