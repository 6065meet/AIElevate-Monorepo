import { type UseQueryResult, useQuery } from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for fetching available login methods
 * Retrieves the list of authentication methods supported by the system
 */
export function useGetLoginMethodsQuery(): UseQueryResult<
  LoginDomain.LoginMethod[]
> {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getLoginMethods'],
    queryFn: async () => {
      return environment.restService.getLoginMethods({})
    },
    select: (response: LoginDomain.LoginMethodsGetResponse) => {
      return response.login_methods
    }
  })
}
