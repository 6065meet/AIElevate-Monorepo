import type { UseQueryOptions } from '@tanstack/react-query'
import { useQuery } from '@tanstack/react-query'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { UserEntity } from '@/src/entities/UserEntity'
import { useEnvironment, useStores } from '@/src/hooks/useStores'

type UserProfileResponse = UserDomain.UserProfileGetResponse | null

type UserProfileQueryOptions = Pick<
  UseQueryOptions<UserProfileResponse>,
  | 'enabled'
  | 'refetchOnMount'
  | 'refetchInterval'
  | 'refetchIntervalInBackground'
  | 'staleTime'
  | 'retry'
>

/**
 * Custom hook for fetching user profile data
 * Retrieves user profile information and maintains user state in the store
 */
export function useGetUserProfileQuery(
  request: UserDomain.UserProfileGetRequest,
  options?: UserProfileQueryOptions
) {
  const { userStore } = useStores()
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getUserProfile'],
    queryFn: async () => {
      return environment.restService.getUserProfile(request)
    },
    select: (response: UserDomain.UserProfileGetResponse | null) => {
      userStore.setHasValidatedAuthenticatedSession(Boolean(response?.user))

      // keep the user in the store, unless the user is currently logging out, so that we can access it in the UI
      if (!userStore.isLoggingOut && !userStore.isAutoLoginDisabled) {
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
    staleTime: environment.config.USER_PROFILE_PING_INTERVAL,
    refetchIntervalInBackground: false,
    ...options
  })
}
