import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  extractSchemaDefaults,
  getAllErrors,
  getErrorMessage,
  type ValidationError,
  validateField,
  zodIsRequired
} from '../validation/zodHelpers'
import {
  optionalTrimmed,
  requiredTrimmed
} from '../validation/zodValidationHelpers'

// ---------------------------------------------------------------------------
// extractSchemaDefaults
// ---------------------------------------------------------------------------
describe('extractSchemaDefaults', () => {
  it('returns an empty object when no fields have defaults', () => {
    const schema = z.object({
      name: z.string(),
      count: z.number()
    })
    expect(extractSchemaDefaults(schema)).toEqual({})
  })

  it('extracts a literal string default', () => {
    const schema = z.object({ name: z.string().default('Alice') })
    expect(extractSchemaDefaults(schema)).toEqual({ name: 'Alice' })
  })

  it('extracts a literal number default', () => {
    const schema = z.object({ count: z.number().default(42) })
    expect(extractSchemaDefaults(schema)).toEqual({ count: 42 })
  })

  it('extracts a literal boolean default', () => {
    const schema = z.object({ active: z.boolean().default(false) })
    expect(extractSchemaDefaults(schema)).toEqual({ active: false })
  })

  it('extracts an empty-string default', () => {
    // This is the problematic case that safeParse(undefined) would silently drop
    // when combined with a refinement like requiredTrimmed (min-length constraint).
    const schema = z.object({ label: z.string().default('') })
    expect(extractSchemaDefaults(schema)).toEqual({ label: '' })
  })

  it('extracts a null default', () => {
    const schema = z.object({ value: z.string().nullable().default(null) })
    expect(extractSchemaDefaults(schema)).toEqual({ value: null })
  })

  it('extracts only fields that have defaults, omitting those without', () => {
    const schema = z.object({
      withDefault: z.string().default('yes'),
      withoutDefault: z.string()
    })
    const result = extractSchemaDefaults(schema)
    expect(result).toEqual({ withDefault: 'yes' })
    expect(result).not.toHaveProperty('withoutDefault')
  })

  it('extracts defaults from multiple fields', () => {
    const schema = z.object({
      name: z.string().default(''),
      count: z.number().default(0),
      active: z.boolean().default(true)
    })
    expect(extractSchemaDefaults(schema)).toEqual({
      name: '',
      count: 0,
      active: true
    })
  })

  it('extracts a default that intentionally violates a refinement (requiredTrimmed)', () => {
    // requiredTrimmed('').default('') would fail safeParse(undefined) — the fix
    // reads def.defaultValue directly to avoid this silent drop.
    const schema = z.object({
      label: requiredTrimmed('required').default('')
    })
    expect(extractSchemaDefaults(schema)).toEqual({ label: '' })
  })

  it('handles an array default', () => {
    const schema = z.object({ tags: z.array(z.string()).default([]) })
    expect(extractSchemaDefaults(schema)).toEqual({ tags: [] })
  })

  it('handles an object default', () => {
    const schema = z.object({
      meta: z.object({ key: z.string() }).default({ key: 'val' })
    })
    expect(extractSchemaDefaults(schema)).toEqual({ meta: { key: 'val' } })
  })
})

// ---------------------------------------------------------------------------
// getAllErrors
// ---------------------------------------------------------------------------
describe('getAllErrors', () => {
  const schema = z.object({
    email: z.string().email(),
    age: z.number().min(0)
  })

  it('returns an empty array when data is valid', () => {
    expect(getAllErrors(schema, { email: 'a@b.com', age: 1 })).toEqual([])
  })

  it('returns an error for a single invalid field', () => {
    const errors = getAllErrors(schema, { email: 'not-an-email', age: 1 })
    expect(errors).toHaveLength(1)
    expect(errors[0]?.field).toBe('email')
  })

  it('returns errors for multiple invalid fields', () => {
    const errors = getAllErrors(schema, { email: 'bad', age: -1 })
    expect(errors).toHaveLength(2)
    const fields = errors.map(e => e.field)
    expect(fields).toContain('email')
    expect(fields).toContain('age')
  })

  it('populates field, message, code, path, and zodIssue on each error', () => {
    const errors = getAllErrors(schema, { email: 'bad', age: 1 })
    const err = errors[0]
    expect(err).toMatchObject({
      field: 'email',
      message: expect.any(String),
      code: expect.any(String),
      path: ['email']
    })
    expect(err?.zodIssue).toBeDefined()
  })

  it('returns errors with nested path joined by dot', () => {
    const nested = z.object({
      user: z.object({ email: z.string().email() })
    })
    // z.object nested in safeParse produces a dotted path
    const errors = getAllErrors(nested, {
      user: { email: 'bad' }
    })
    expect(errors.length).toBeGreaterThan(0)
    // Path should include "user" and "email" components
    const err = errors[0]
    expect(err?.path).toContain('user')
    expect(err?.path).toContain('email')
  })

  it('returns "root" field for root-level issues', () => {
    // Create a schema that can produce a root-level error via superRefine
    const rootSchema = z
      .object({ a: z.string() })
      .refine(() => false, { message: 'root error' })
    // Widen to string-keyed errors: root-level issues report the synthetic
    // 'root' field, which is not part of the schema's key union.
    const errors: ValidationError[] = getAllErrors(rootSchema, { a: 'x' })
    const rootErr = errors.find(e => e.field === 'root')
    expect(rootErr).toBeDefined()
  })
})

// ---------------------------------------------------------------------------
// validateField
// ---------------------------------------------------------------------------
describe('validateField', () => {
  const schema = z.object({
    email: z.string().email(),
    name: z.string().min(1)
  })

  it('returns null when the value is valid', () => {
    expect(validateField(schema, 'email', 'a@b.com')).toBeNull()
  })

  it('returns a ValidationError when the value is invalid', () => {
    const err = validateField(schema, 'email', 'not-valid')
    expect(err).not.toBeNull()
    expect(err?.field).toBe('email')
    expect(err?.code).toEqual(expect.any(String))
    expect(err?.message).toEqual(expect.any(String))
  })

  it('prefixes the path with the field name', () => {
    const err = validateField(schema, 'email', 'bad')
    expect(err?.path[0]).toBe('email')
  })

  it('populates zodIssue on the returned error', () => {
    const err = validateField(schema, 'name', '')
    expect(err?.zodIssue).toBeDefined()
  })

  it('validates a different field independently', () => {
    expect(validateField(schema, 'name', 'Alice')).toBeNull()
    expect(validateField(schema, 'name', '')).not.toBeNull()
  })

  it('returns only the first error for a field with multiple violations', () => {
    // A field with two refinements — only the first issue is returned
    const multiSchema = z.object({
      value: z
        .string()
        .min(5, 'too short')
        .refine(v => v !== 'abcde', 'not abcde')
    })
    const err = validateField(multiSchema, 'value', 'ab')
    // Just verify a single error object is returned (not an array)
    expect(err).not.toBeNull()
    expect(typeof err?.code).toBe('string')
    expect(err?.message).toBe('too short')
  })
})

// ---------------------------------------------------------------------------
// zodIsRequired
// ---------------------------------------------------------------------------
describe('zodIsRequired', () => {
  const schema = z.object({
    required: z.string(),
    optional: z.string().optional(),
    nullable: z.string().nullable(),
    withDefault: z.string().default('x'),
    optionalNullable: z.string().optional().nullable()
  })

  it('returns true for a plain required field', () => {
    expect(zodIsRequired(schema, 'required')).toBe(true)
  })

  it('returns false for an optional field', () => {
    expect(zodIsRequired(schema, 'optional')).toBe(false)
  })

  it('returns false for a nullable field', () => {
    expect(zodIsRequired(schema, 'nullable')).toBe(false)
  })

  it('returns false for a field with a default', () => {
    expect(zodIsRequired(schema, 'withDefault')).toBe(false)
  })

  it('returns false for optional+nullable combined', () => {
    expect(zodIsRequired(schema, 'optionalNullable')).toBe(false)
  })

  it('returns false for a field using optionalTrimmed()', () => {
    const s = z.object({ desc: optionalTrimmed() })
    expect(zodIsRequired(s, 'desc')).toBe(false)
  })

  it('returns true for a requiredTrimmed() field (no default)', () => {
    const s = z.object({ label: requiredTrimmed('required') })
    expect(zodIsRequired(s, 'label')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// getErrorMessage
// ---------------------------------------------------------------------------
describe('getErrorMessage', () => {
  const errors = [
    {
      field: 'email',
      message: 'Invalid email',
      code: 'invalid_string',
      path: ['email']
    },
    { field: 'name', message: 'Required', code: 'too_small', path: ['name'] }
  ]

  it('returns the message when the field has an error', () => {
    expect(getErrorMessage(errors, 'email')).toBe('Invalid email')
    expect(getErrorMessage(errors, 'name')).toBe('Required')
  })

  it('returns null when the field has no error', () => {
    expect(getErrorMessage(errors, 'age')).toBeNull()
  })

  it('returns null for an empty errors array', () => {
    expect(getErrorMessage([], 'email')).toBeNull()
  })

  it('returns the first matching error when duplicate fields exist', () => {
    const dupes = [
      { field: 'email', message: 'first', code: 'c', path: ['email'] },
      { field: 'email', message: 'second', code: 'c', path: ['email'] }
    ]
    expect(getErrorMessage(dupes, 'email')).toBe('first')
  })
})
