import { EmailSchema } from '@/library-common-resources/validators/utils/email'

/**
 * Validates a single email address using the shared Zod schema.
 * @param email The email address to validate
 * @returns true if valid, false otherwise
 */
export function isValidEmail(email: string): boolean {
  return EmailSchema.safeParse(email).success
}
