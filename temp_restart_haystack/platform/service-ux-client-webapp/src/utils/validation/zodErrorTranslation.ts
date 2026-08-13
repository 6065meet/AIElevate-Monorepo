import type { z } from 'zod'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'
import type { ValidationError } from './zodHelpers'

/**
 * Zod error code types extracted from ZodIssueCode (Zod v4)
 * Maps to the 'code' field in Zod validation errors
 * Includes custom codes for app-specific validation
 */
export type ZodErrorCode =
  | 'invalid_type'
  | 'custom'
  | 'invalid_union'
  | 'invalid_key'
  | 'invalid_element'
  | 'unrecognized_keys'
  | 'invalid_value'
  | 'invalid_format'
  | 'too_small'
  | 'too_big'
  | 'not_multiple_of'
  // Custom app-specific codes
  | 'whitespace_only'
  | 'invalid_port'
  | 'invalid_unc_path'
  | 'requiredOneEmail'
  | 'tooMany'
  | 'invalidEmails'
  | 'duplicateEmails'
  | 'customDays_required'
  | 'invalidTimezone'

/** Type for error metadata that gets passed to translation interpolation */
export interface ZodErrorMetadata {
  field: string
  code: ZodErrorCode
  // Type of value being validated - comes from Zod's issue.origin property
  // which can be 'string', 'number', 'array', 'date', 'bigint', 'set', etc.
  valueType?: string
  expected?: string | number
  received?: string | number
  minimum?: number | bigint
  maximum?: number | bigint
  inclusive?: boolean
  exact?: number | boolean
  divisor?: number
  // Count for pluralization - typically same as minimum/maximum for size constraints
  count?: number
  [key: string]: string | number | bigint | boolean | undefined
}

/** Map of field names to translation keys for field labels (no interpolations) */
export type FieldLabelMap<TFields extends string = string> = Record<
  TFields,
  TranslationKeysWithoutInterpolations
>

/**
 * Generates a translation key for a validation error
 *
 * Pattern: validation.{fieldName}.{errorCode}
 * Fallback: validation.common.{errorCode}
 *
 * Examples:
 * - validation.host.too_small
 * - validation.common.invalid_type
 * - validation.port.too_big
 *
 * @param fieldName - The field that has the error
 * @param errorCode - The Zod error code
 * @returns Translation key pattern
 */
export function getValidationTranslationKey(
  fieldName: string,
  errorCode: ZodErrorCode
): string {
  return `validation.${fieldName}.${errorCode}`
}

/**
 * Generates a fallback translation key for validation errors
 * Used when field-specific translation doesn't exist
 *
 * @param errorCode - The Zod error code
 * @param valueType - Optional type of value (string, number, array, etc.)
 * @returns Common validation translation key
 */
export function getCommonValidationTranslationKey(
  errorCode: ZodErrorCode,
  valueType?: string
): string {
  // Try type-specific key first when valueType is available
  // This applies to both built-in validators (too_small, too_big) and custom ones (whitespace_only)
  if (valueType) {
    return `validation.common.${valueType}.${errorCode}`
  }
  return `validation.common.${errorCode}`
}

/**
 * Generates a generic (no type) fallback translation key
 * Used as final fallback when type-specific translation doesn't exist
 *
 * @param errorCode - The Zod error code
 * @returns Generic common validation translation key
 */
export function getGenericValidationTranslationKey(
  errorCode: ZodErrorCode
): string {
  return `validation.common.${errorCode}`
}

/**
 * Extracts error metadata from a Zod issue for use in translation interpolation
 *
 * Automatically adds a 'count' field for pluralization when working with size constraints:
 * - For 'too_small' errors: count = minimum value
 * - For 'too_big' errors: count = maximum value
 *
 * This enables i18next to automatically select the correct plural variant:
 * - count: 0 → selects translationKey_zero
 * - count: 1 → selects translationKey_one
 * - count: 2+ → selects translationKey_other
 *
 * @param issue - Zod validation issue
 * @param fieldName - Raw field name from the form
 * @param fieldLabels - Optional map of field names to translation keys
 * @param i18nHelpers - i18nHelpers for translating field label keys
 * @returns Metadata object with fields relevant for translation (includes count for pluralization)
 */
export function extractErrorMetadata(
  issue: z.core.$ZodIssue,
  fieldName: string,
  fieldLabels?: FieldLabelMap<string>,
  i18nHelpers?: I18nHelpers
) {
  // Translate field label if available
  const labelKey = fieldLabels?.[fieldName]
  const translatedFieldLabel =
    labelKey && i18nHelpers ? i18nHelpers.tUnsafe(labelKey) : fieldName

  const baseMetadata: ZodErrorMetadata = {
    field: translatedFieldLabel,
    code: issue.code
  }

  // Check for custom error codes in params
  if (issue.code === 'custom' && issue.params?.code) {
    // For custom errors, we don't have access to issue.origin
    // Try to infer type from the input value
    const inferredType = typeof issue.input === 'string' ? 'string' : undefined

    // Spread additional params so custom interpolation values (e.g. {{max}}, {{count}}) reach the translator.
    // Filter to only the value types accepted by ZodErrorMetadata's index signature.
    const { code: _code, ...extraParams } = issue.params
    const filteredParams: ZodErrorMetadata[string] extends infer V
      ? Record<string, V>
      : never = Object.fromEntries(
      Object.entries(extraParams).filter(
        (entry): entry is [string, string | number | bigint | boolean] =>
          typeof entry[1] === 'string' ||
          typeof entry[1] === 'number' ||
          typeof entry[1] === 'bigint' ||
          typeof entry[1] === 'boolean'
      )
    )

    return {
      ...baseMetadata,
      code: issue.params.code,
      // Capture valueType for custom errors so type-specific translations work
      // e.g., validation.common.string.whitespace_only
      valueType: inferredType,
      ...filteredParams
    }
  }

  // Extract type-specific metadata based on code
  switch (issue.code) {
    case 'too_small':
      return {
        ...baseMetadata,
        valueType: issue.origin, // 'string' | 'number' | 'array' | 'date' | 'bigint' | 'set'
        minimum: issue.minimum,
        inclusive: issue.inclusive,
        exact: issue.exact,
        // Add count for pluralization - use minimum value
        count: typeof issue.minimum === 'number' ? issue.minimum : undefined
      }

    case 'too_big':
      return {
        ...baseMetadata,
        valueType: issue.origin, // 'string' | 'number' | 'array' | 'date' | 'bigint' | 'set'
        maximum: issue.maximum,
        inclusive: issue.inclusive,
        exact: issue.exact,
        // Add count for pluralization - use maximum value
        count: typeof issue.maximum === 'number' ? issue.maximum : undefined
      }

    case 'invalid_type':
      return {
        ...baseMetadata,
        expected: issue.expected
      }

    case 'invalid_value':
      return {
        ...baseMetadata,
        expected: 'valid value',
        received: String(issue.input)
      }

    case 'not_multiple_of':
      return {
        ...baseMetadata,
        divisor: issue.divisor
      }

    default:
      return baseMetadata
  }
}

/**
 * Translates validation errors from Zod to user-friendly messages
 * Uses translation keys with fallback to common error messages
 *
 * **Translation Key Pattern:**
 * - Primary: `validation.{fieldName}.{errorCode}`
 * - Fallback: `validation.common.{errorCode}`
 * - Ultimate fallback: Original Zod error message
 *
 * **Error Metadata Interpolation:**
 * Zod error metadata is passed to translations for dynamic values:
 * - `minimum`, `maximum` for size constraints
 * - `expected`, `received` for type errors
 * - `field` for field name references (uses translated label if provided)
 *
 * **Field Label Translation:**
 * Pass a `fieldLabels` map with translation keys for the `{{field}}` token.
 * This allows common validation messages to reference user-friendly field names:
 * ```typescript
 * const fieldLabels = {
 *   host: 'config.elasticDatastore.host.label', // Translates to "Domain or IP Address"
 *   username: 'config.elasticDatastore.username.label' // Translates to "Username"
 * }
 * translateValidationErrors(errors, i18nHelpers, fieldLabels)
 * // Common message: "{{field}} is required" → "Domain or IP Address is required"
 * ```
 *
 * @template TField - The union type of valid field names (defaults to string)
 * @param errors - Array of validation errors to translate
 * @param i18nHelpers - i18nHelpers object with exists, tUnsafe methods
 * @param fieldLabels - Optional map of field names to translation keys
 * @returns Array of validation errors with translated messages
 *
 * @example
 * ```typescript
 * // In your FormStore or handler:
 * const errors = getAllErrors(schema, formData)
 *
 * // Without field labels (field name will be raw field name)
 * const translatedErrors = translateValidationErrors(errors, i18nHelpers)
 *
 * // With field labels ({{field}} token uses translated label)
 * const fieldLabels = {
 *   host: 'config.elasticDatastore.host.label',
 *   username: 'config.elasticDatastore.username.label'
 * }
 * const translatedErrors = translateValidationErrors(errors, i18nHelpers, fieldLabels)
 * ```
 *
 * @example Translation file structure:
 * ```typescript
 * // en.ts
 * {
 *   validation: {
 *     common: {
 *       too_small: "Value must be at least {{minimum}}",
 *       too_big: "Value must be at most {{maximum}}",
 *       invalid_type: "Expected {{expected}}, received {{received}}",
 *       whitespace_only: "Cannot be only whitespace"
 *     },
 *     host: {
 *       too_small: "Host address is required",
 *       whitespace_only: "Host address cannot be empty or whitespace"
 *     },
 *     port: {
 *       too_small: "Port must be at least {{minimum}}",
 *       too_big: "Port cannot exceed {{maximum}}"
 *     }
 *   }
 * }
 * ```
 */
export function translateValidationErrors<TField extends string = string>(
  errors: ValidationError<TField>[],
  i18nHelpers: I18nHelpers,
  fieldLabels?: FieldLabelMap<string>
): ValidationError<TField>[] {
  return errors.map(error => {
    // Now we have direct access to the Zod issue with all metadata!
    // No need to parse from message string
    const zodIssue = error.zodIssue

    // Extract the actual error code (check for custom codes in params first)
    let errorCode: ZodErrorCode = (zodIssue?.code || error.code) as ZodErrorCode
    if (zodIssue?.code === 'custom' && zodIssue.params?.code) {
      errorCode = zodIssue.params.code as ZodErrorCode
    }

    // Generate translation keys using the resolved error code
    const fieldKey = getValidationTranslationKey(error.field, errorCode)

    // Extract metadata for interpolation from the full Zod issue
    const metadata = zodIssue
      ? extractErrorMetadata(zodIssue, error.field, fieldLabels, i18nHelpers)
      : {
          field:
            fieldLabels?.[error.field] && i18nHelpers
              ? i18nHelpers.tUnsafe(fieldLabels[error.field])
              : error.field,
          code: errorCode
        }

    // Build translation key hierarchy: field-specific -> type-specific common -> generic common
    const commonKey = getCommonValidationTranslationKey(
      errorCode,
      metadata.valueType
    )
    const genericKey = getGenericValidationTranslationKey(errorCode)

    // Try translations in order: field-specific, type-specific common, generic common, original message
    const translatedMessage =
      tryTranslate(fieldKey, metadata, i18nHelpers) ||
      tryTranslate(commonKey, metadata, i18nHelpers) ||
      tryTranslate(genericKey, metadata, i18nHelpers) ||
      error.message // Fallback to original message

    // Return ValidationError with all required fields including zodIssue
    return {
      field: error.field,
      message: translatedMessage,
      code: error.code,
      path: error.path,
      zodIssue: error.zodIssue
    }
  })
}

/**
 * Attempts to translate a key with metadata
 * Returns null if translation doesn't exist
 *
 * Supports pluralization: checks for base key and pluralized variants (_zero, _one, _other)
 * When metadata includes a 'count' field, i18next automatically selects the correct plural variant.
 *
 * @param key - Translation key to try (base key without plural suffix)
 * @param metadata - Error metadata for interpolation (must include 'count' for pluralization)
 * @param i18nHelpers - i18nHelpers object with exists and tUnsafe methods
 * @returns Translated string or null if key doesn't exist
 *
 * @example
 * // With count: 0 → looks for validation.common.string.too_small_zero
 * tryTranslate('validation.common.string.too_small', { count: 0, minimum: 0 }, i18nHelpers)
 * // Returns: "Organization Name cannot be empty"
 *
 * @example
 * // With count: 1 → looks for validation.common.string.too_small_one
 * tryTranslate('validation.common.string.too_small', { count: 1, minimum: 1 }, i18nHelpers)
 * // Returns: "Organization Name must be at least 1 character"
 *
 * @example
 * // With count: 2+ → looks for validation.common.string.too_small_other
 * tryTranslate('validation.common.string.too_small', { count: 5, minimum: 5 }, i18nHelpers)
 * // Returns: "Organization Name must be at least 5 characters"
 */
function tryTranslate(
  key: string,
  metadata: ZodErrorMetadata,
  i18nHelpers: I18nHelpers
) {
  // Check if the key exists (including pluralized variants)
  // This handles cases where only pluralized keys exist (e.g., too_small_zero, too_small_one, too_small_other)
  const keyExists =
    i18nHelpers.exists(key) ||
    i18nHelpers.exists(`${key}_zero`) ||
    i18nHelpers.exists(`${key}_one`) ||
    i18nHelpers.exists(`${key}_other`)

  if (!keyExists) {
    return null
  }

  // Use tUnsafe for dynamic keys with interpolation
  // When metadata includes a 'count' field, i18next will automatically select
  // the correct pluralized variant (e.g., key_zero, key_one, key_other)
  return i18nHelpers.tUnsafe(key, metadata)
}

/**
 * Direct integration with Zod's error structure
 * Use this when you have access to the raw ZodError instead of ValidationError[]
 *
 * @param zodError - Raw Zod error from safeParse
 * @param i18nHelpers - i18nHelpers object with exists, tUnsafe methods
 * @param fieldLabels - Optional map of field names to translation keys
 * @returns Map of field names to translated error messages
 *
 * @example
 * ```typescript
 * const fieldLabels = { host: 'config.form.host.label', port: 'config.form.port.label' }
 * const result = schema.safeParse(formData)
 * if (!result.success) {
 *   const errors = translateZodError(result.error, i18nHelpers, fieldLabels)
 *   // errors = { host: "Domain or IP Address is required", port: "Port must be at least 1" }
 * }
 * ```
 */
export function translateZodError(
  zodError: z.ZodError,
  i18nHelpers: I18nHelpers,
  fieldLabels?: FieldLabelMap<string>
) {
  const fieldErrors: Record<string, string> = {}

  for (const issue of zodError.issues) {
    // Get the field name from the path
    const fieldName = issue.path.join('.')

    if (!fieldName) continue

    // Extract the actual error code (check for custom codes in params first)
    let errorCode: ZodErrorCode = issue.code as ZodErrorCode
    if (issue.code === 'custom' && issue.params?.code) {
      errorCode = issue.params.code as ZodErrorCode
    }

    const fieldKey = getValidationTranslationKey(fieldName, errorCode)

    const metadata = extractErrorMetadata(
      issue,
      fieldName,
      fieldLabels,
      i18nHelpers
    )

    // Build translation key hierarchy
    const commonKey = getCommonValidationTranslationKey(
      errorCode,
      metadata.valueType
    )
    const genericKey = getGenericValidationTranslationKey(errorCode)

    // Try translations in order: field-specific, type-specific common, generic common, original message
    const translatedMessage =
      tryTranslate(fieldKey, metadata, i18nHelpers) ||
      tryTranslate(commonKey, metadata, i18nHelpers) ||
      tryTranslate(genericKey, metadata, i18nHelpers) ||
      issue.message

    fieldErrors[fieldName] = translatedMessage
  }

  return fieldErrors
}
