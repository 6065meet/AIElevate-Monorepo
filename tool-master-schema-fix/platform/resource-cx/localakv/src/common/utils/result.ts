import type { ApiError } from '@/common/contracts/api'

/**
 * Generic success/error result union.
 */
export type Result<T> = { ok: true; value: T } | { ok: false; error: ApiError }

/**
 * Creates a successful Result wrapper.
 */
export function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

/**
 * Creates a failed Result wrapper.
 */
export function err<T>(error: ApiError): Result<T> {
  return { ok: false, error }
}
