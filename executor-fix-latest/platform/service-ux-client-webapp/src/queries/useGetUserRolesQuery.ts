import { useQuery } from '@tanstack/react-query'
import { UserDomain } from '@/library-common-resources/validators/domains/User'
import { useEnvironment } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export interface UserRoleNormalized {
  id: UserDomain.UserRoleEnum
  name: string
  description: string
  usersAssigned: number
}

/**
 * Custom hook for fetching user roles
 * Retrieves and normalizes user role data with localized names and descriptions
 */
export function useGetUserRolesQuery(request: UserDomain.UserRolesGetRequest) {
  const { t } = useTypedI18n()
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getRoles', request],
    queryFn: async () => {
      return environment.restService.getUserRoles(request)
    },
    select: (response: UserDomain.UserRolesGetResponse) => {
      const normalizedData: UserRoleNormalized[] = response
        .filter(role =>
          UserDomain.validators.UserRoleEnumSchema.options
            .map(role => role.toString())
            .includes(role.roleId)
        )
        .map(role => ({
          id: role.roleId,
          name: t(`userRoles.${role.roleId}`),
          description: t(`userRoleDescriptions.${role.roleId}`),
          usersAssigned: role.userCount
        }))

      return normalizedData
    }
  })
}
