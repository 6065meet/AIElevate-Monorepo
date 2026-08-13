import type { z } from 'zod'

/**
 * ValidationError represents a single field validation error with full Zod metadata
 * This replaces the ValidationError from zod-form-helpers but exposes the underlying
 * Zod error information for translation and debugging purposes
 *
 * @template TField - The union type of valid field names (defaults to string)
 */
export interface ValidationError<TField extends string = string> {
  /** The field name (extracted from path) */
  field: TField
  /** The error message (can be translated) */
  message: string
  /** The Zod error code for translation lookups */
  code: string
  /** The full path to the field (e.g., ['user', 'email']) */
  path: (string | number)[]
  /** The original Zod issue with all metadata */
  zodIssue?: z.core.$ZodIssue
}

/**
 * Validates all fields in a form against a Zod schema
 * Returns an array of ValidationError objects with full Zod metadata
 *
 * @template TSchema - The Zod schema shape
 * @param schema - Zod schema to validate against
 * @param data - Form data to validate
 * @returns Array of validation errors (empty if valid), with field names typed from schema
 *
 * @example
 * ```typescript
 * const errors = getAllErrors(MySchema, formData)
 * if (errors.length > 0) {
 *   // Handle errors - each error has full Zod metadata
 *   errors.forEach(err => {
 *     console.log(err.field, err.code, err.zodIssue)
 *   })
 * }
 * ```
 */
export function getAllErrors<TSchema extends z.ZodRawShape>(
  schema: z.ZodObject<TSchema>,
  data: Record<string, unknown>
): ValidationError<keyof TSchema & string>[] {
  const result = schema.safeParse(data)

  if (result.success) {
    return []
  }

  // Convert Zod issues to ValidationError format with full metadata
  return result.error.issues.map(issue => {
    const fieldPath = issue.path
      .filter(
        (p): p is string | number =>
          typeof p === 'string' || typeof p === 'number'
      )
      .join('.')

    return {
      field: fieldPath || 'root',
      message: issue.message,
      code: issue.code,
      path: issue.path.filter(
        (p): p is string | number =>
          typeof p === 'string' || typeof p === 'number'
      ),
      zodIssue: issue
    }
  })
}

/**
 * Validates a single field against a Zod schema
 * Useful for real-time validation as user types
 *
 * @template TSchema - The Zod schema shape
 * @param schema - Zod schema to validate against (must be strongly typed, not z.ZodObject<any>)
 * @param field - Field name to validate (type-safe: must be a key in the schema)
 * @param value - Value to validate
 * @returns ValidationError if invalid, null if valid (field name typed from schema)
 *
 * @example
 * ```typescript
 * // ✅ Correct: TypeScript infers exact schema shape
 * const MySchema = z.object({ email: z.string().email() })
 * const error = validateField(MySchema, 'email', 'test@example.com')
 *
 * // ❌ Wrong: 'invalidField' is not a key in MySchema - compile error
 * const error = validateField(MySchema, 'invalidField', 'value')
 * ```
 */
export function validateField<TSchema extends z.ZodRawShape>(
  schema: z.ZodObject<TSchema>,
  field: keyof TSchema & string,
  value: unknown
): ValidationError<keyof TSchema & string> | null {
  // Type assertion required: schema.shape[field] returns Zod's internal $ZodType interface,
  // but we need the public ZodType class. TypeScript requires the 'unknown' intermediate cast
  // because $ZodType lacks properties like 'def', '_output', etc. that exist on ZodType.
  // This is safe because z.ZodRawShape guarantees all values are ZodTypeAny instances at runtime.
  const fieldSchema = schema.shape[field] as unknown as z.ZodTypeAny

  const result = fieldSchema.safeParse(value)

  if (result.success) {
    return null
  }

  // Return first error with full metadata
  const issue = result.error.issues[0]

  return {
    field,
    message: issue.message,
    code: issue.code,
    path: [
      field,
      ...issue.path.filter(
        (p): p is string | number =>
          typeof p === 'string' || typeof p === 'number'
      )
    ],
    zodIssue: issue
  }
}

/**
 * Checks if a field is required in a Zod schema
 * A field is considered required if it's not optional, nullable, or has a default
 *
 * @param schema - Zod schema to check (must be strongly typed, not z.ZodObject<any>)
 * @param field - Field name to check (type-safe: must be a key in the schema)
 * @returns true if field is required, false otherwise
 *
 * @example
 * ```typescript
 * const MySchema = z.object({
 *   email: z.string().email(),
 *   optionalName: z.string().optional()
 * })
 *
 * zodIsRequired(MySchema, 'email') // true
 * zodIsRequired(MySchema, 'optionalName') // false
 * ```
 */
export function zodIsRequired<TSchema extends z.ZodRawShape>(
  schema: z.ZodObject<TSchema>,
  field: keyof TSchema & string
): boolean {
  // Type assertion required: schema.shape[field] returns Zod's internal $ZodType interface,
  // but we need the public ZodType class. TypeScript requires the 'unknown' intermediate cast.
  // This is safe because z.ZodRawShape guarantees all values are ZodTypeAny instances at runtime.
  const fieldSchema = schema.shape[field] as unknown as z.ZodTypeAny

  // Check if the field is optional, nullable, or has a default
  // These are the main ways a field can be non-required in Zod
  return !isOptionalOrNullable(fieldSchema)
}

/**
 * Helper to check if a Zod schema is optional or nullable
 * Handles various Zod type combinations
 */
function isOptionalOrNullable(schema: z.ZodTypeAny): boolean {
  // Access def (not deprecated _def) to check schema type
  // biome-ignore lint/suspicious/noExplicitAny: Zod's def types vary by schema type; using discriminated union check via typeName
  const def = schema.def as any
  const typeName = def.typeName

  // Check if it's a ZodOptional
  if (typeName === 'ZodOptional') {
    return true
  }

  // Check if it's a ZodNullable
  if (typeName === 'ZodNullable') {
    return true
  }

  // Check if it's a ZodDefault (has default value)
  if (typeName === 'ZodDefault') {
    return true
  }

  // Check for union types that include undefined or null
  if (typeName === 'ZodUnion' && 'options' in def) {
    const options = (def.options as z.ZodTypeAny[]) || []
    return options.some(option => {
      // biome-ignore lint/suspicious/noExplicitAny: Zod's def types vary by schema type; using discriminated union check via typeName
      const optionTypeName = (option.def as any).typeName
      return optionTypeName === 'ZodUndefined' || optionTypeName === 'ZodNull'
    })
  }

  // Check for effects (refine, transform, etc.) - dig into the base schema
  if (typeName === 'ZodEffects' && 'schema' in def) {
    return isOptionalOrNullable(def.schema as z.ZodTypeAny)
  }

  // Check for branded types - dig into the base schema
  if (typeName === 'ZodBranded' && 'type' in def) {
    return isOptionalOrNullable(def.type as z.ZodTypeAny)
  }

  return false
}

/**
 * Gets a user-friendly error message for a field
 * If no error exists for the field, returns null
 *
 * @template TField - The union type of valid field names
 * @param errors - Array of validation errors
 * @param field - Field name to get error for
 * @returns Error message or null
 *
 * @example
 * ```typescript
 * const errors = getAllErrors(schema, formData)
 * const emailError = getErrorMessage(errors, 'email')
 * ```
 */
export function getErrorMessage<TField extends string = string>(
  errors: ValidationError<TField>[],
  field: TField
): string | null {
  const error = errors.find(err => err.field === field)
  return error ? error.message : null
}
