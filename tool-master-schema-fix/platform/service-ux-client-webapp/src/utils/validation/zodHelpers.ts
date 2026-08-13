import { z } from 'zod'

/**
 * ValidationError represents a single field validation error with full Zod metadata.
 * This replaces the ValidationError from zod-form-helpers but exposes the underlying
 * Zod error information for translation and debugging purposes.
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
 * Validates all fields in a form against a Zod schema.
 * Returns an array of ValidationError objects (empty if valid) with full Zod
 * metadata, with field names typed from the schema.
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
 * Extracts default values from a Zod object schema by walking its shape and
 * collecting fields that have a `.default()` defined.
 *
 * Only direct top-level fields with a Zod default are included; fields without
 * defaults are omitted from the returned partial.
 */
export function extractSchemaDefaults<TSchema extends z.ZodRawShape>(
  schema: z.ZodObject<TSchema>
): Partial<z.output<z.ZodObject<TSchema>>> {
  const defaults: Record<string, unknown> = {}

  for (const [key, type] of Object.entries(schema.shape)) {
    if (!(type instanceof z.ZodDefault)) {
      continue
    }

    // Read the default directly from the ZodDefault wrapper so we don't rely on
    // successful parsing (which can fail for defaults that intentionally violate
    // refinements/min constraints, e.g. requiredTrimmedString.default(''),
    // requiredNullableString.default(null)).
    // In Zod v4, factory-function defaults are resolved at definition time,
    // so defaultValue is always the concrete value.
    const rawDefault: unknown = type.def.defaultValue

    if (rawDefault !== undefined) {
      defaults[key] = rawDefault
    }
  }

  // Assertion required: TypeScript cannot relate the string-keyed accumulator back
  // to the generic schema output type. It is safe because every key comes from
  // schema.shape and every value is that field's own Zod default.
  return defaults as Partial<z.output<z.ZodObject<TSchema>>>
}

/**
 * Validates a single field against a Zod schema.
 * Useful for real-time validation as the user types.
 * Returns a ValidationError if invalid, null if valid (field name typed from schema).
 */
export function validateField<TSchema extends z.ZodRawShape>(
  schema: z.ZodObject<TSchema>,
  field: keyof TSchema & string,
  value: unknown
): ValidationError<keyof TSchema & string> | null {
  // schema.shape[field] is typed as Zod's internal $ZodType, so parse it through
  // z.core.safeParse (which accepts internal schema types) instead of casting to
  // the public ZodType class.
  const result = z.core.safeParse(schema.shape[field], value)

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
 * Safely parses a single unknown value against a Zod schema.
 * Returns null when the value does not match the schema.
 */
export function parseSchemaValue<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  value: unknown
): z.infer<TSchema> | null {
  const result = schema.safeParse(value)

  return result.success ? result.data : null
}

/**
 * Safely parses a list of unknown values against a Zod schema.
 * Invalid values are skipped.
 */
export function parseSchemaValues<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  values: readonly unknown[]
): z.infer<TSchema>[] {
  return values.flatMap(value => {
    const parsed = parseSchemaValue(schema, value)

    return parsed === null ? [] : [parsed]
  })
}

/**
 * Checks if a field is required in a Zod schema.
 * A field is considered required if it's not optional, nullable, or has a default.
 */
export function zodIsRequired<TSchema extends z.ZodRawShape>(
  schema: z.ZodObject<TSchema>,
  field: keyof TSchema & string
): boolean {
  // Check if the field is optional, nullable, or has a default
  // These are the main ways a field can be non-required in Zod
  return !isOptionalOrNullable(schema.shape[field])
}

/**
 * Helper to check if a Zod schema is optional or nullable.
 * Accepts unknown because generic shape access yields Zod's internal $ZodType;
 * instanceof narrowing against the public classes handles every case safely.
 */
function isOptionalOrNullable(schema: unknown): boolean {
  // optional => .optional()
  if (schema instanceof z.ZodOptional) {
    return true
  }

  // nullable => .nullable()
  if (schema instanceof z.ZodNullable) {
    return true
  }

  // default => .default(…)
  if (schema instanceof z.ZodDefault) {
    return true
  }

  // union types that include undefined or null (z.union([z.string(), z.undefined()]))
  if (schema instanceof z.ZodUnion) {
    return schema.options.some(
      option => option instanceof z.ZodUndefined || option instanceof z.ZodNull
    )
  }

  // pipe => .transform() / .pipe() — recurse into the input schema
  if (schema instanceof z.ZodPipe) {
    return isOptionalOrNullable(schema.in)
  }

  return false
}

/**
 * Gets a user-friendly error message for a field.
 * If no error exists for the field, returns null.
 */
export function getErrorMessage<TField extends string = string>(
  errors: ValidationError<TField>[],
  field: TField
): string | null {
  const error = errors.find(err => err.field === field)
  return error ? error.message : null
}
