import { z } from 'zod'

/**
 * Custom Zod refinement for required string fields
 * Validates that the trimmed string is not empty
 *
 * This is more robust than `.min(1)` because it prevents users from
 * submitting strings that are only whitespace (e.g., "   ")
 *
 * Uses the 'whitespace_only' error code which maps to i18n keys:
 * - validation.{fieldName}.whitespace_only
 * - validation.common.whitespace_only (fallback)
 *
 * @param message - Optional fallback message if translation is not available
 * @returns Zod refinement function
 *
 * @example
 * ```typescript
 * const schema = z.object({
 *   name: requiredTrimmed() // Uses i18n translation
 * })
 *
 * schema.parse({ name: '   ' }) // ❌ Fails validation with translated message
 * schema.parse({ name: 'John' }) // ✅ Passes validation
 * ```
 */
export const requiredTrimmed = (
  message: string = 'Cannot be only whitespace'
) =>
  z.string().refine(val => val.trim().length > 0, {
    message,
    params: { code: 'whitespace_only' }
  })

/**
 * Custom Zod refinement for optional string fields
 * Transforms empty/whitespace strings to undefined
 *
 * This ensures optional fields are consistently undefined rather than
 * empty strings, which aligns with backend expectations
 *
 * @example
 * ```typescript
 * const schema = z.object({
 *   description: optionalTrimmed()
 * })
 *
 * schema.parse({ description: '' })     // { description: undefined }
 * schema.parse({ description: '   ' })  // { description: undefined }
 * schema.parse({ description: 'Text' }) // { description: 'Text' }
 * ```
 */
export const optionalTrimmed = () =>
  z
    .string()
    .optional()
    .transform(val => {
      if (!val || val.trim().length === 0) {
        return undefined
      }
      return val.trim()
    })
