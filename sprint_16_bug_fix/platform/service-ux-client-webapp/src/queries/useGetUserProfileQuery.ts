import { useQuery } from '@tanstack/react-query'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { UserEntity } from '@/src/entities/UserEntity'
import { useEnvironment, useStores } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching user profile data
 * Retrieves user profile information and maintains user state in the store
 */
export function useGetUserProfileQuery(
  request: UserDomain.UserProfileGetRequest
) {
  const { userStore } = useStores()
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getUserProfile'],
    queryFn: async () => {
      return environment.restService.getUserProfile(request)
    },
    select: (response: UserDomain.UserProfileGetResponse | null) => {
      // Clear connection lost state when profile query succeeds
      // But don't clear it if we're in development and testing connection lost functionality
      if (response) {
        const currentConnectionLostState = userStore.isConnectionLost
        if (currentConnectionLostState) {
          // Don't auto-clear in development when testing
          const isTestingConnectionLost =
            process.env.NODE_ENV !== 'production' &&
            (window as any).testConnectionLost?.isTestingMode

          if (!isTestingConnectionLost) {
            // Use setTimeout to avoid updating state during render
            setTimeout(() => {
              userStore.setIsConnectionLost(false)
            }, 0)
          }
        }
      }

      // keep the user in the store, unless the user is currently logging out, so that we can access it in the UI
      if (
        !userStore.isLoggingOut &&
        localStorage.getItem('disableAutoLogin') !== 'true'
      ) {
        if (response?.user) {
          if (!UserEntity.areUsersEqual(userStore.user, response.user)) {
            userStore.setUser(response.user)
          }
        } else {
          if (userStore.user) {
            userStore.setUser(null)
          }
        }
      }
      return response
    },
    // retry: false,
    refetchInterval: environment.config.USER_PROFILE_PING_INTERVAL,
    staleTime: environment.config.USER_PROFILE_PING_INTERVAL
  })
}
