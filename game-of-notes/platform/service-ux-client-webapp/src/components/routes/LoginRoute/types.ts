import z from 'zod'
import type {
  Nullable,
  Nullish
} from '@/library-common-resources/types/helpers'

export const loginErrorSchema = z.enum([
  'access_denied',
  'account_activation_disabled',
  'unknown',
  'onboarding_completed',
  'onboarding_in_progress',
  'email_invalid_code',
  'email_expired_code',
  'email_invalid_token',
  'microsoft_signup_disabled',
  'microsoft_group_access_denied',
  'forbidden_email_domain',
  'forbidden_ip_address',
  'invalid_email_format',
  'email_validation_failed',
  'failed_to_send_magic_link',
  'an_unexpected_error_occurred',
  'connection_lost',
  'connection_lost_admin'
])
export type LoginError = z.infer<typeof loginErrorSchema>

/**
 * Check if a string is a valid LoginError
 */
export function ensureLoginError(error: Nullish<string>): Nullable<LoginError> {
  const results = loginErrorSchema.safeParse(error)
  return results.success ? results.data : null
}
