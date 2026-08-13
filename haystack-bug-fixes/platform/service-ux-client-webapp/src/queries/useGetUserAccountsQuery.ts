import { useQuery } from '@tanstack/react-query'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching user accounts
 * Retrieves and normalizes user account data with roles and authentication information
 */
export function useGetUserAccountsQuery(
  request: UserDomain.UserAccountsGetRequestSchema
) {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getUsers', request],
    queryFn: async () => {
      return environment.restService.getUserAccounts(request)
    },
    select: (response: UserDomain.UserAccountsGetResponse) => {
      // Normalize the data
      const normalizedData: UserDomain.UserAccount[] = response.accounts.map(
        user =>
          ({
            name: user.name,
            email: user.email,
            roles: user.roles,
            active: user.active,
            authTypes: user.authTypes,
            lastSignIn: user.lastSignIn
              ? new Date(user.lastSignIn).toISOString()
              : undefined
          }) satisfies UserDomain.UserAccount
      )
      return normalizedData
    },
    refetchOnWindowFocus: false
  })
}
