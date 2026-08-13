import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import { useEnvironment } from '@/src/hooks/useStores'

interface ValidateRequestBody {
  tenant_id: string
}

/**
 * Custom hook for validating Microsoft grant access
 * Provides mutation functionality for verifying Microsoft OAuth tenant access
 */
export function usePostMicrosoftGrantAccessValidateQuery(): UseMutationResult<
  void,
  Error,
  ValidateRequestBody
> {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postMicrosoftGrantAccessValidate'],
    mutationFn: async (data: ValidateRequestBody) => {
      try {
        const response =
          await environment.restService.postMicrosoftGrantAccessValidate(data)
        return response
      } catch (error) {
        console.error('Failed to validate Microsoft grant access:', error)
        throw error
      }
    }
  })
}
