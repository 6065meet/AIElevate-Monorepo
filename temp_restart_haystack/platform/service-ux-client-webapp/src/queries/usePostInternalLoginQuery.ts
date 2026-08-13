import { useMutation } from '@tanstack/react-query'
import { CommonDomain } from '@/library-common-resources/validators/domains/Common'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Logs in an existing internal user by email.
 */
export function usePostInternalLoginMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postInternalLogin'],
    mutationFn: async (data: { email: string }) => {
      const response = await environment.restService.postInternalLogin(data)

      return CommonDomain.validators.DefaultCreateOrUpdateCommonResponseSchema.parse(
        response
      )
    }
  })
}
