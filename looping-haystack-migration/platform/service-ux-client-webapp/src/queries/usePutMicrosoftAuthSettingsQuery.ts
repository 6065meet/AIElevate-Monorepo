import {
  type UseMutationResult,
  useMutation,
  useQueryClient
} from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for updating Microsoft authentication settings
 * Provides mutation functionality for modifying Microsoft OAuth configuration
 */
export function usePutMicrosoftAuthSettingsQuery(): UseMutationResult<
  LoginDomain.MicrosoftAuthSettingsGetResponse,
  Error,
  LoginDomain.MicrosoftAuthSettingsGetRequest
> {
  const environment = useEnvironment()
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: ['putMicrosoftAuthSettings'],
    mutationFn: async settings => {
      try {
        const response =
          await environment.restService.putMicrosoftAuthSettings(settings)
        return response
      } catch (error) {
        console.error(
          'Failed to update Microsoft auth settings with input:',
          settings,
          'Error:',
          error
        )

        if (error instanceof Error) {
          throw new Error(
            `Failed to update Microsoft auth settings. Input: ${JSON.stringify(settings)}. Original error: ${error.message}`
          )
        }

        throw new Error(
          `Failed to update Microsoft auth settings. Input: ${JSON.stringify(settings)}. Original error: ${String(error)}`
        )
      }
    },
    onSuccess: () => {
      // Invalidate and refetch the Microsoft auth settings query
      queryClient.invalidateQueries({ queryKey: ['getMicrosoftAuthSettings'] })
    }
  })
}
