import { useMutation } from '@tanstack/react-query'
import { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

/**
 * Custom hook for sending magic link emails
 * Provides mutation functionality for requesting magic link authentication emails
 */
export function usePostMagicLinkEmailMutation() {
  const environment = useEnvironment()

  return useMutation({
    mutationKey: ['postMagicLinkEmail'],
    mutationFn: async (data: LoginDomain.MagicLinkEmailCreateRequest) => {
      try {
        const response = await environment.restService.postMagicLinkEmail(data)
        return LoginDomain.validators.MagicLinkEmailCreateResponseSchema.parse(
          response
        )
      } catch (error) {
        console.error('Failed to send magic link email:', error)
        throw error
      }
    }
  })
}
