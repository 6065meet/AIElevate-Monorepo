import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import type { SecuritySettingsDomain } from '@/library-common-resources/validators/domains/SecuritySettings'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook to update security settings using React Query mutation
 */
export function usePostSecuritySettingsQuery(): UseMutationResult<
  SecuritySettingsDomain.SecuritySettingsCreateResponse,
  Error,
  SecuritySettingsDomain.SecuritySettingsCreateRequest
> {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postSecuritySettings'],
    mutationFn: async request => {
      try {
        const response =
          await environment.securitySettingsRestService.postSecuritySettings(
            request
          )
        return response
      } catch (error) {
        console.error(
          'Failed to update security settings with input:',
          request,
          'Error:',
          error
        )

        if (error instanceof Error) {
          throw new Error(
            `Failed to update security settings. Input: ${JSON.stringify(request)}. Original error: ${error.message}`
          )
        }

        throw new Error(
          `Failed to update security settings. Input: ${JSON.stringify(request)}. Original error: ${String(error)}`
        )
      }
    },
    onSuccess: () => {
      // Invalidate and refetch the security settings query
      environment.queryClient.invalidateQueries({
        queryKey: ['getSecuritySettings']
      })
    }
  })
}
