import {
  type UseQueryOptions,
  type UseQueryResult,
  useQuery
} from '@tanstack/react-query'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { useEnvironment } from '@/src/hooks/useStores'

interface ErrorResponse {
  message: string
  status: number
}

/**
 * Custom hook for verifying magic link tokens
 * Validates authentication tokens and returns verification result
 */
export function useGetMagicLinkVerifyTokenQuery(
  token: string,
  options?: Partial<
    UseQueryOptions<LoginDomain.MagicLinkEmailVerifyResponse, ErrorResponse>
  >
): UseQueryResult<LoginDomain.MagicLinkEmailVerifyResponse, ErrorResponse> {
  const environment = useEnvironment()

  return useQuery({
    queryKey: ['getMagicLinkVerifyToken', token],
    queryFn: async () => {
      try {
        const response = await environment.restService.getMagicLinkVerify(token)
        return response
      } catch (error) {
        console.error('Failed to verify magic link token:', error)
        const errorResponse: ErrorResponse = {
          message: error instanceof Error ? error.message : String(error),
          status: 500
        }
        throw errorResponse
      }
    },
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    ...options,
    enabled: options?.enabled && !!token && token.length === 6
  })
}
