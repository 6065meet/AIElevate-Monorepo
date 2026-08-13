import { isFetchClientError } from '@/library-common-resources/http'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Extracts the `RouteError.meta` map from an error's response body, tolerating
 * both fetch-client errors (`error.response.data`) and already-normalized
 * shapes that carry the body inline. Mirrors getRouteErrorMeta in
 * isNotFoundError.ts.
 */
function getRouteErrorMeta(
  error: unknown
): Record<string, unknown> | undefined {
  const fromBody = (body: unknown): Record<string, unknown> | undefined =>
    isObject(body) && isObject(body.meta) ? body.meta : undefined

  if (isFetchClientError(error)) {
    return fromBody(error.response?.data)
  }

  if (isObject(error)) {
    const response = isObject(error.response) ? error.response : undefined
    return fromBody(response?.data) ?? fromBody(error)
  }

  return undefined
}

/**
 * Detects the duplicate-contract-name ValidationError thrown by the
 * middleware on create/update, keyed off the shared
 * `ContractDomain.CONTRACT_NAME_DUPLICATE_META` reason so neither side
 * hardcodes the raw meta strings independently.
 */
export function isDuplicateContractNameError(error: unknown): boolean {
  const meta = getRouteErrorMeta(error)
  return (
    meta?.reason === ContractDomain.CONTRACT_NAME_DUPLICATE_META.reason &&
    meta?.field === ContractDomain.CONTRACT_NAME_DUPLICATE_META.field
  )
}
