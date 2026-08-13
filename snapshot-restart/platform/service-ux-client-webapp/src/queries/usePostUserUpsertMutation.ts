import { useMutation } from '@tanstack/react-query'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for upserting users
 * Provides mutation functionality for creating or updating user records
 */
export function usePostUserUpsertMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postUserUpsert'],
    mutationFn: async (data: UserDomain.UserUpsertRequest) => {
      try {
        const response = await environment.restService.postUserUpsert(data)
        return response as UserDomain.UserUpsertResponse
      } catch (error) {
        console.error('Failed to upsert user:', error)
        throw error
      }
    }
  })
}
