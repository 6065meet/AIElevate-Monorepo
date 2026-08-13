import { useMutation } from '@tanstack/react-query'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for posting role users
 * Provides mutation functionality for managing user role assignments
 */
export function usePostRoleUsersMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postRoleUsers'],
    mutationFn: async (data: UserDomain.UserRolesPostRequest) => {
      try {
        const response = await environment.restService.postRoleUsers(data)
        return response as UserDomain.UserRolesPostResponse
      } catch (error) {
        console.error('Failed to fetch user roles:', error)
        throw error
      }
    }
  })
}
