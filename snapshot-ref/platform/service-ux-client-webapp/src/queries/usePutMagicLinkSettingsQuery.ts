import { type UseMutationResult, useMutation } from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for updating magic link settings
 * Provides mutation functionality for modifying magic link authentication configuration
 */
export function usePutMagicLinkSettingsQuery(): UseMutationResult<
  LoginDomain.MagicLinkSettingsGetResponse,
  Error,
  LoginDomain.MagicLinkSettingsGetRequest
> {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['putMagicLinkSettings'],
    mutationFn: async settings => {
      try {
        const response =
          await environment.restService.putMagicLinkSettings(settings)
        return response
      } catch (error) {
        console.error(
          'Failed to update magic link settings with input:',
          settings,
          'Error:',
          error
        )

        if (error instanceof Error) {
          throw new Error(
            `Failed to update magic link settings. Input: ${JSON.stringify(settings)}. Original error: ${error.message}`
          )
        }

        throw new Error(
          `Failed to update magic link settings. Input: ${JSON.stringify(settings)}. Original error: ${String(error)}`
        )
      }
    }
  })
}
