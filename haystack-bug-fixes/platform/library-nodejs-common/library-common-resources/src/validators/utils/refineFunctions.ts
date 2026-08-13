/**
 * Enforces that at least one field is present in an object.
 *
 * Usage:
 * .refine(...requireAtLeastOneField('Optional custom message'))
 */
export const requireAtLeastOneField = <T extends Record<string, any>>(
  message = 'At least one field must be provided'
) => {
  return [(obj: T) => Object.keys(obj).length > 0, { message }] as const
}
