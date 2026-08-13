import { describe, expect, it, vi } from 'vitest'
import type { z } from 'zod'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'
import {
  extractErrorMetadata,
  type FieldLabelMap,
  getCommonValidationTranslationKey,
  getGenericValidationTranslationKey,
  getValidationTranslationKey,
  translateValidationErrors,
  translateZodError
} from '../validation/zodErrorTranslation'
import type { ValidationError } from '../validation/zodHelpers'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/**
 * Creates a mock I18nHelpers with controllable exists/tUnsafe behaviour.
 * existingKeys drive `exists()`; translations map key → string for `tUnsafe()`.
 */
function createMockI18nHelpers(
  existingKeys: Set<string> = new Set(),
  translations: Record<string, string> = {}
): I18nHelpers {
  // Assertion required: the real I18nHelpers methods carry generic overloads tied
  // to the app's generated translation key union, which vi.fn() stubs cannot
  // reproduce. Safe because the code under test only calls exists/tUnsafe.
  return {
    exists: vi.fn((key: string) => existingKeys.has(key)),
    tUnsafe: vi.fn(
      (key: string, _interpolations?: unknown) => translations[key] ?? key
    ),
    t: vi.fn(),
    tPlural: vi.fn(),
    ensureTranslationKey: vi.fn()
  } as unknown as I18nHelpers
}

/**
 * Builds a field-label map from test-only label keys. The single assertion here
 * is required because FieldLabelMap values are constrained to the app's generated
 * translation key union, which these fake test keys are intentionally not part of.
 */
function makeFieldLabels(
  labels: Record<string, string>
): FieldLabelMap<string> {
  return labels as FieldLabelMap<string>
}

/** Builds a minimal Zod 'too_small' issue. */
function makeTooSmallIssue(
  origin: string,
  minimum: number | bigint,
  opts: { inclusive?: boolean; exact?: boolean; input?: unknown } = {}
): z.core.$ZodIssue {
  return {
    code: 'too_small',
    origin,
    minimum,
    inclusive: opts.inclusive ?? true,
    exact: opts.exact ?? false,
    input: opts.input ?? '',
    path: [],
    message: 'Too small'
  }
}

/** Builds a minimal Zod 'too_big' issue. */
function makeToooBigIssue(
  origin: string,
  maximum: number | bigint,
  opts: { inclusive?: boolean; exact?: boolean; input?: unknown } = {}
): z.core.$ZodIssue {
  return {
    code: 'too_big',
    origin,
    maximum,
    inclusive: opts.inclusive ?? true,
    exact: opts.exact ?? false,
    input: opts.input ?? '',
    path: [],
    message: 'Too big'
  }
}

/** Builds a minimal Zod 'invalid_type' issue. */
function makeInvalidTypeIssue(
  expected: z.core.$ZodIssueInvalidType['expected']
): z.core.$ZodIssue {
  return {
    code: 'invalid_type',
    expected,
    input: undefined,
    path: [],
    message: 'Invalid type'
  }
}

/** Builds a minimal Zod 'invalid_value' issue. */
function makeInvalidValueIssue(input: unknown): z.core.$ZodIssue {
  return {
    code: 'invalid_value',
    values: [],
    input,
    path: [],
    message: 'Invalid value'
  }
}

/** Builds a minimal Zod 'not_multiple_of' issue. */
function makeNotMultipleOfIssue(divisor: number): z.core.$ZodIssue {
  return {
    code: 'not_multiple_of',
    divisor,
    input: 7,
    path: [],
    message: 'Not a multiple'
  }
}

/** Builds a minimal Zod 'custom' issue with optional params. */
function makeCustomIssue(
  params?: Record<string, unknown>,
  input?: unknown
): z.core.$ZodIssue {
  return {
    code: 'custom',
    params,
    input,
    path: [],
    message: 'Custom error'
  }
}

/** Builds a minimal Zod 'invalid_format' issue. */
function makeInvalidFormatIssue(format: string): z.core.$ZodIssue {
  return {
    code: 'invalid_format',
    format,
    input: 'bad',
    path: [],
    message: 'Invalid format'
  }
}

/** Builds a ValidationError with an attached Zod issue. */
function makeValidationError(
  field: string,
  code: string,
  message: string,
  zodIssue?: z.core.$ZodIssue
): ValidationError {
  return {
    field,
    code,
    message,
    path: [field],
    zodIssue
  }
}

// ---------------------------------------------------------------------------
// getValidationTranslationKey
// ---------------------------------------------------------------------------
describe('getValidationTranslationKey', () => {
  it('returns validation.<fieldName>.<errorCode>', () => {
    expect(getValidationTranslationKey('host', 'too_small')).toBe(
      'validation.host.too_small'
    )
  })

  it('handles custom app-specific error codes', () => {
    expect(getValidationTranslationKey('email', 'whitespace_only')).toBe(
      'validation.email.whitespace_only'
    )
  })

  it('handles nested field names with dots', () => {
    expect(getValidationTranslationKey('user.email', 'invalid_type')).toBe(
      'validation.user.email.invalid_type'
    )
  })

  it('handles all standard error codes', () => {
    const codes = [
      'invalid_type',
      'custom',
      'invalid_union',
      'invalid_key',
      'invalid_element',
      'unrecognized_keys',
      'invalid_value',
      'invalid_format',
      'too_small',
      'too_big',
      'not_multiple_of'
    ] as const
    for (const code of codes) {
      expect(getValidationTranslationKey('field', code)).toBe(
        `validation.field.${code}`
      )
    }
  })
})

// ---------------------------------------------------------------------------
// getCommonValidationTranslationKey
// ---------------------------------------------------------------------------
describe('getCommonValidationTranslationKey', () => {
  it('returns validation.common.<errorCode> when no valueType given', () => {
    expect(getCommonValidationTranslationKey('too_small')).toBe(
      'validation.common.too_small'
    )
  })

  it('returns validation.common.<valueType>.<errorCode> when valueType provided', () => {
    expect(getCommonValidationTranslationKey('too_small', 'string')).toBe(
      'validation.common.string.too_small'
    )
  })

  it('uses valueType for number type', () => {
    expect(getCommonValidationTranslationKey('too_big', 'number')).toBe(
      'validation.common.number.too_big'
    )
  })

  it('uses valueType for array type', () => {
    expect(getCommonValidationTranslationKey('too_small', 'array')).toBe(
      'validation.common.array.too_small'
    )
  })

  it('works for custom app-specific codes with valueType', () => {
    expect(getCommonValidationTranslationKey('whitespace_only', 'string')).toBe(
      'validation.common.string.whitespace_only'
    )
  })

  it('returns generic key when valueType is undefined', () => {
    expect(getCommonValidationTranslationKey('invalid_type', undefined)).toBe(
      'validation.common.invalid_type'
    )
  })
})

// ---------------------------------------------------------------------------
// getGenericValidationTranslationKey
// ---------------------------------------------------------------------------
describe('getGenericValidationTranslationKey', () => {
  it('returns validation.common.<errorCode>', () => {
    expect(getGenericValidationTranslationKey('too_small')).toBe(
      'validation.common.too_small'
    )
  })

  it('never includes a value type segment', () => {
    const key = getGenericValidationTranslationKey('too_big')
    expect(key.split('.').length).toBe(3)
    expect(key).toBe('validation.common.too_big')
  })

  it('works for all custom app-specific codes', () => {
    const customCodes = [
      'whitespace_only',
      'invalid_port',
      'invalid_unc_path',
      'requiredOneEmail',
      'tooMany',
      'invalidEmails',
      'duplicateEmails',
      'customDays_required'
    ] as const
    for (const code of customCodes) {
      expect(getGenericValidationTranslationKey(code)).toBe(
        `validation.common.${code}`
      )
    }
  })
})

// ---------------------------------------------------------------------------
// extractErrorMetadata
// ---------------------------------------------------------------------------
describe('extractErrorMetadata', () => {
  // --- field label resolution ---

  it('uses raw fieldName when no fieldLabels given', () => {
    const issue = makeTooSmallIssue('string', 1)
    const meta = extractErrorMetadata(issue, 'host')
    expect(meta.field).toBe('host')
  })

  it('uses raw fieldName when fieldLabels given but i18nHelpers missing', () => {
    const issue = makeTooSmallIssue('string', 1)
    const meta = extractErrorMetadata(
      issue,
      'host',
      makeFieldLabels({ host: 'config.host.label' }),
      undefined
    )
    expect(meta.field).toBe('host')
  })

  it('translates field label when fieldLabels and i18nHelpers both supplied', () => {
    const i18n = createMockI18nHelpers(new Set(), {
      'config.host.label': 'Domain or IP Address'
    })
    const issue = makeTooSmallIssue('string', 1)
    const meta = extractErrorMetadata(
      issue,
      'host',
      makeFieldLabels({ host: 'config.host.label' }),
      i18n
    )
    expect(meta.field).toBe('Domain or IP Address')
    expect(i18n.tUnsafe).toHaveBeenCalledWith('config.host.label')
  })

  it('uses raw fieldName when fieldLabels entry is missing for the field', () => {
    const i18n = createMockI18nHelpers()
    const issue = makeTooSmallIssue('string', 1)
    const meta = extractErrorMetadata(issue, 'port', {}, i18n)
    expect(meta.field).toBe('port')
  })

  // --- too_small ---

  it('too_small: sets valueType, minimum, inclusive, exact', () => {
    const issue = makeTooSmallIssue('string', 5, {
      inclusive: false,
      exact: true
    })
    const meta = extractErrorMetadata(issue, 'name')
    expect(meta.code).toBe('too_small')
    expect(meta.valueType).toBe('string')
    expect(meta.minimum).toBe(5)
    expect(meta.inclusive).toBe(false)
    expect(meta.exact).toBe(true)
  })

  it('too_small: count equals minimum when minimum is a number', () => {
    const issue = makeTooSmallIssue('string', 3)
    const meta = extractErrorMetadata(issue, 'name')
    expect(meta.count).toBe(3)
  })

  it('too_small: count is 0 when minimum is 0', () => {
    const issue = makeTooSmallIssue('number', 0)
    const meta = extractErrorMetadata(issue, 'value')
    expect(meta.count).toBe(0)
  })

  it('too_small: count is undefined when minimum is bigint', () => {
    const issue = makeTooSmallIssue('bigint', BigInt(5))
    const meta = extractErrorMetadata(issue, 'value')
    expect(meta.count).toBeUndefined()
  })

  it('too_small: works for array origin', () => {
    const issue = makeTooSmallIssue('array', 2)
    const meta = extractErrorMetadata(issue, 'tags')
    expect(meta.valueType).toBe('array')
    expect(meta.minimum).toBe(2)
    expect(meta.count).toBe(2)
  })

  // --- too_big ---

  it('too_big: sets valueType, maximum, inclusive, exact', () => {
    const issue = makeToooBigIssue('string', 100, {
      inclusive: true,
      exact: false
    })
    const meta = extractErrorMetadata(issue, 'bio')
    expect(meta.code).toBe('too_big')
    expect(meta.valueType).toBe('string')
    expect(meta.maximum).toBe(100)
    expect(meta.inclusive).toBe(true)
    expect(meta.exact).toBe(false)
  })

  it('too_big: count equals maximum when maximum is a number', () => {
    const issue = makeToooBigIssue('number', 99)
    const meta = extractErrorMetadata(issue, 'port')
    expect(meta.count).toBe(99)
  })

  it('too_big: count is undefined when maximum is bigint', () => {
    const issue = makeToooBigIssue('bigint', BigInt(999))
    const meta = extractErrorMetadata(issue, 'value')
    expect(meta.count).toBeUndefined()
  })

  // --- invalid_type ---

  it('invalid_type: sets expected field', () => {
    const issue = makeInvalidTypeIssue('string')
    const meta = extractErrorMetadata(issue, 'name')
    expect(meta.code).toBe('invalid_type')
    expect(meta.expected).toBe('string')
  })

  it('invalid_type: does not set valueType', () => {
    const issue = makeInvalidTypeIssue('number')
    const meta = extractErrorMetadata(issue, 'count')
    expect(meta.valueType).toBeUndefined()
  })

  // --- invalid_value ---

  it('invalid_value: sets expected to "valid value" and stringifies received', () => {
    const issue = makeInvalidValueIssue('bad')
    const meta = extractErrorMetadata(issue, 'status')
    expect(meta.code).toBe('invalid_value')
    expect(meta.expected).toBe('valid value')
    expect(meta.received).toBe('bad')
  })

  it('invalid_value: converts non-string received to string', () => {
    const issue = makeInvalidValueIssue(42)
    const meta = extractErrorMetadata(issue, 'count')
    expect(meta.received).toBe('42')
  })

  // --- not_multiple_of ---

  it('not_multiple_of: sets divisor field', () => {
    const issue = makeNotMultipleOfIssue(3)
    const meta = extractErrorMetadata(issue, 'value')
    expect(meta.code).toBe('not_multiple_of')
    expect(meta.divisor).toBe(3)
  })

  // --- custom with params.code ---

  it('custom: overrides code with params.code', () => {
    const issue = makeCustomIssue({ code: 'whitespace_only' }, '   ')
    const meta = extractErrorMetadata(issue, 'name')
    expect(meta.code).toBe('whitespace_only')
  })

  it('custom: infers valueType as string when input is a string', () => {
    const issue = makeCustomIssue({ code: 'whitespace_only' }, '   ')
    const meta = extractErrorMetadata(issue, 'name')
    expect(meta.valueType).toBe('string')
  })

  it('custom: valueType is undefined when input is not a string', () => {
    const issue = makeCustomIssue({ code: 'tooMany' }, 123)
    const meta = extractErrorMetadata(issue, 'list')
    expect(meta.valueType).toBeUndefined()
  })

  it('custom: spreads extra params (strings, numbers, booleans) into metadata', () => {
    const issue = makeCustomIssue(
      { code: 'tooMany', max: 5, label: 'emails', active: true },
      []
    )
    const meta = extractErrorMetadata(issue, 'list')
    expect(meta.max).toBe(5)
    expect(meta.label).toBe('emails')
    expect(meta.active).toBe(true)
  })

  it('custom: filters out non-serialisable params', () => {
    const issue = makeCustomIssue(
      { code: 'custom', nested: { obj: true }, fn: () => {}, val: 'keep' },
      null
    )
    const meta = extractErrorMetadata(issue, 'field')
    expect(meta.nested).toBeUndefined()
    expect(meta.fn).toBeUndefined()
    expect(meta.val).toBe('keep')
  })

  it('custom: field label is still translated when fieldLabels provided', () => {
    const i18n = createMockI18nHelpers(new Set(), {
      'form.name.label': 'Full Name'
    })
    const issue = makeCustomIssue({ code: 'whitespace_only' }, '')
    const meta = extractErrorMetadata(
      issue,
      'name',
      makeFieldLabels({ name: 'form.name.label' }),
      i18n
    )
    expect(meta.field).toBe('Full Name')
  })

  // --- default / unrecognised codes ---

  it('default: returns only baseMetadata for unhandled codes', () => {
    const issue = makeInvalidFormatIssue('email')
    const meta = extractErrorMetadata(issue, 'email')
    expect(meta.code).toBe('invalid_format')
    expect(meta.field).toBe('email')
    expect(meta.valueType).toBeUndefined()
    expect(meta.minimum).toBeUndefined()
    expect(meta.maximum).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// translateValidationErrors
// ---------------------------------------------------------------------------
describe('translateValidationErrors', () => {
  const fieldKey = 'validation.host.too_small'
  const typeKey = 'validation.common.string.too_small'
  const genericKey = 'validation.common.too_small'

  function makeHostError(
    message = 'Too small',
    zodIssue?: z.core.$ZodIssue
  ): ValidationError {
    return makeValidationError(
      'host',
      'too_small',
      message,
      zodIssue ?? makeTooSmallIssue('string', 1)
    )
  }

  it('uses field-specific translation key when it exists', () => {
    const i18n = createMockI18nHelpers(new Set([fieldKey]), {
      [fieldKey]: 'Host is required'
    })
    const result = translateValidationErrors([makeHostError()], i18n)
    expect(result[0]?.message).toBe('Host is required')
  })

  it('falls back to type-specific common key when field key is absent', () => {
    const i18n = createMockI18nHelpers(new Set([typeKey]), {
      [typeKey]: 'Must have at least {{minimum}} character'
    })
    const result = translateValidationErrors([makeHostError()], i18n)
    expect(result[0]?.message).toBe('Must have at least {{minimum}} character')
  })

  it('falls back to generic common key when type-specific key is absent', () => {
    const i18n = createMockI18nHelpers(new Set([genericKey]), {
      [genericKey]: 'Value is too small'
    })
    const result = translateValidationErrors([makeHostError()], i18n)
    expect(result[0]?.message).toBe('Value is too small')
  })

  it('falls back to original message when none of the keys exist', () => {
    const i18n = createMockI18nHelpers()
    const result = translateValidationErrors(
      [makeHostError('original message')],
      i18n
    )
    expect(result[0]?.message).toBe('original message')
  })

  it('prefers field-specific key over type-specific and generic keys', () => {
    const i18n = createMockI18nHelpers(
      new Set([fieldKey, typeKey, genericKey]),
      {
        [fieldKey]: 'field-specific',
        [typeKey]: 'type-specific',
        [genericKey]: 'generic'
      }
    )
    const result = translateValidationErrors([makeHostError()], i18n)
    expect(result[0]?.message).toBe('field-specific')
  })

  it('prefers type-specific key over generic when field key is absent', () => {
    const i18n = createMockI18nHelpers(new Set([typeKey, genericKey]), {
      [typeKey]: 'type-specific',
      [genericKey]: 'generic'
    })
    const result = translateValidationErrors([makeHostError()], i18n)
    expect(result[0]?.message).toBe('type-specific')
  })

  it('passes metadata to tUnsafe for interpolation', () => {
    const i18n = createMockI18nHelpers(new Set([genericKey]))
    translateValidationErrors([makeHostError()], i18n)
    const calls = vi.mocked(i18n.tUnsafe).mock.calls
    const metaPassed = calls.find(([key]) => key === genericKey)?.[1] as
      | Record<string, unknown>
      | undefined
    expect(metaPassed).toBeDefined()
    expect(metaPassed?.minimum).toBe(1)
    expect(metaPassed?.valueType).toBe('string')
  })

  it("translates {{field}} token using the field's translated label", () => {
    const i18n = createMockI18nHelpers(new Set([genericKey]), {
      [genericKey]: 'Translated label used',
      'config.host.label': 'Domain or IP Address'
    })
    const result = translateValidationErrors(
      [makeHostError()],
      i18n,
      makeFieldLabels({ host: 'config.host.label' })
    )
    // tUnsafe should be called first to translate the label key
    expect(i18n.tUnsafe).toHaveBeenCalledWith('config.host.label')
    expect(result[0]?.message).toBe('Translated label used')
  })

  it('handles custom error code from zodIssue.params.code', () => {
    const issue = makeCustomIssue({ code: 'whitespace_only' }, '   ')
    const error = makeValidationError('name', 'custom', 'Custom error', issue)
    const customFieldKey = 'validation.name.whitespace_only'
    const i18n = createMockI18nHelpers(new Set([customFieldKey]), {
      [customFieldKey]: 'Name cannot be blank'
    })
    const result = translateValidationErrors([error], i18n)
    expect(result[0]?.message).toBe('Name cannot be blank')
  })

  it('preserves all fields on the returned ValidationError', () => {
    const zodIssue = makeTooSmallIssue('string', 1)
    const error = makeValidationError(
      'host',
      'too_small',
      'Too small',
      zodIssue
    )
    const i18n = createMockI18nHelpers()
    const result = translateValidationErrors([error], i18n)
    expect(result[0]).toMatchObject({
      field: 'host',
      code: 'too_small',
      path: ['host'],
      zodIssue
    })
  })

  it('processes multiple errors independently', () => {
    const i18n = createMockI18nHelpers(
      new Set(['validation.host.too_small', 'validation.port.too_big']),
      {
        'validation.host.too_small': 'Host required',
        'validation.port.too_big': 'Port too large'
      }
    )
    const errors: ValidationError[] = [
      makeValidationError(
        'host',
        'too_small',
        'orig1',
        makeTooSmallIssue('string', 1)
      ),
      makeValidationError(
        'port',
        'too_big',
        'orig2',
        makeToooBigIssue('number', 65535)
      )
    ]
    const result = translateValidationErrors(errors, i18n)
    expect(result[0]?.message).toBe('Host required')
    expect(result[1]?.message).toBe('Port too large')
  })

  it('handles an empty errors array', () => {
    const i18n = createMockI18nHelpers()
    expect(translateValidationErrors([], i18n)).toEqual([])
  })

  it('handles ValidationError without zodIssue gracefully', () => {
    const error: ValidationError = {
      field: 'email',
      code: 'invalid_format',
      message: 'Invalid email',
      path: ['email']
    }
    const i18n = createMockI18nHelpers()
    const result = translateValidationErrors([error], i18n)
    expect(result[0]?.message).toBe('Invalid email')
  })

  it('checks pluralized key variants (_zero, _one, _other) via exists', () => {
    const baseKey = 'validation.common.string.too_small'
    const i18n = createMockI18nHelpers(
      new Set([`${baseKey}_zero`, `${baseKey}_one`, `${baseKey}_other`]),
      {
        [`${baseKey}_zero`]: 'Must not be empty',
        [`${baseKey}_one`]: 'Must be at least 1 character',
        [`${baseKey}_other`]: 'Must be at least {{minimum}} characters'
      }
    )
    // Make tUnsafe return the base-key value simulating i18next pluralization selection
    vi.mocked(i18n.tUnsafe).mockImplementation(key => {
      if (key === baseKey) return 'Must be at least {{minimum}} characters'
      return key
    })
    const error = makeValidationError(
      'host',
      'too_small',
      'fallback',
      makeTooSmallIssue('string', 5)
    )
    const result = translateValidationErrors([error], i18n)
    // tUnsafe should have been called with the base key
    expect(vi.mocked(i18n.tUnsafe)).toHaveBeenCalledWith(
      baseKey,
      expect.any(Object)
    )
    expect(result[0]?.message).toBe('Must be at least {{minimum}} characters')
  })
})

// ---------------------------------------------------------------------------
// translateZodError
// ---------------------------------------------------------------------------
describe('translateZodError', () => {
  // Assertion required: constructing a real z.ZodError needs Zod's internal
  // error plumbing; translateZodError only reads `.issues`, so a minimal
  // object with re-pathed issues is a safe stand-in.
  function makeZodError(
    issues: Array<{ path: Array<string | number>; issue: z.core.$ZodIssue }>
  ): z.ZodError {
    return {
      issues: issues.map(({ path, issue }) => ({ ...issue, path }))
    } as unknown as z.ZodError
  }

  it('returns an empty object when there are no issues', () => {
    const i18n = createMockI18nHelpers()
    const zodError = makeZodError([])
    expect(translateZodError(zodError, i18n)).toEqual({})
  })

  it('skips issues with empty path (no field name)', () => {
    const i18n = createMockI18nHelpers()
    const issue = makeTooSmallIssue('string', 1)
    const zodError = makeZodError([{ path: [], issue }])
    expect(translateZodError(zodError, i18n)).toEqual({})
  })

  it('maps a single-part path to the field name', () => {
    const fieldKey = 'validation.host.too_small'
    const i18n = createMockI18nHelpers(new Set([fieldKey]), {
      [fieldKey]: 'Host is required'
    })
    const issue = makeTooSmallIssue('string', 1)
    const zodError = makeZodError([{ path: ['host'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(result.host).toBe('Host is required')
  })

  it('joins multi-part paths with dots', () => {
    const fieldKey = 'validation.user.email.invalid_format'
    const i18n = createMockI18nHelpers(new Set([fieldKey]), {
      [fieldKey]: 'Not a valid email'
    })
    const issue = makeInvalidFormatIssue('email')
    const zodError = makeZodError([{ path: ['user', 'email'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(result['user.email']).toBe('Not a valid email')
  })

  it('falls back through key hierarchy: field → type-specific → generic → original', () => {
    const i18n = createMockI18nHelpers() // no keys exist
    const issue: z.core.$ZodIssue = {
      ...makeTooSmallIssue('string', 1),
      message: 'original zod message'
    }
    const zodError = makeZodError([{ path: ['host'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(result.host).toBe('original zod message')
  })

  it('uses type-specific common key when field key absent', () => {
    const typeKey = 'validation.common.string.too_small'
    const i18n = createMockI18nHelpers(new Set([typeKey]), {
      [typeKey]: 'String too short'
    })
    const issue = makeTooSmallIssue('string', 1)
    const zodError = makeZodError([{ path: ['host'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(result.host).toBe('String too short')
  })

  it('uses generic common key when field and type-specific keys are absent', () => {
    const genericKey = 'validation.common.too_small'
    const i18n = createMockI18nHelpers(new Set([genericKey]), {
      [genericKey]: 'Generic too small'
    })
    const issue = makeTooSmallIssue('string', 1)
    const zodError = makeZodError([{ path: ['host'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(result.host).toBe('Generic too small')
  })

  it('handles custom error codes from params.code', () => {
    const issue = makeCustomIssue({ code: 'whitespace_only' }, '   ')
    const customKey = 'validation.name.whitespace_only'
    const i18n = createMockI18nHelpers(new Set([customKey]), {
      [customKey]: 'Cannot be blank'
    })
    const zodError = makeZodError([{ path: ['name'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(result.name).toBe('Cannot be blank')
  })

  it('translates multiple fields independently', () => {
    const hostKey = 'validation.host.too_small'
    const portKey = 'validation.port.too_big'
    const i18n = createMockI18nHelpers(new Set([hostKey, portKey]), {
      [hostKey]: 'Host required',
      [portKey]: 'Port too large'
    })
    const zodError = makeZodError([
      { path: ['host'], issue: makeTooSmallIssue('string', 1) },
      { path: ['port'], issue: makeToooBigIssue('number', 65535) }
    ])
    const result = translateZodError(zodError, i18n)
    expect(result.host).toBe('Host required')
    expect(result.port).toBe('Port too large')
  })

  it('last issue for a field wins when multiple issues target the same field', () => {
    const fieldKey = 'validation.email.too_small'
    const i18n = createMockI18nHelpers(new Set(), {
      [fieldKey]: 'Override message'
    })
    const issue1: z.core.$ZodIssue = {
      ...makeTooSmallIssue('string', 1),
      message: 'first message'
    }
    const issue2: z.core.$ZodIssue = {
      ...makeInvalidFormatIssue('email'),
      message: 'second message'
    }
    const zodError = makeZodError([
      { path: ['email'], issue: issue1 },
      { path: ['email'], issue: issue2 }
    ])
    const result = translateZodError(zodError, i18n)
    // second one should win
    expect(result.email).toBe('second message')
  })

  it('passes field labels through to metadata translation', () => {
    const i18n = createMockI18nHelpers(new Set(), {
      'config.host.label': 'Domain or IP Address'
    })
    const zodError = makeZodError([
      {
        path: ['host'],
        issue: makeTooSmallIssue('string', 1)
      }
    ])
    translateZodError(
      zodError,
      i18n,
      makeFieldLabels({ host: 'config.host.label' })
    )
    expect(i18n.tUnsafe).toHaveBeenCalledWith('config.host.label')
  })

  it('returns a plain object keyed by field name', () => {
    const i18n = createMockI18nHelpers()
    const issue: z.core.$ZodIssue = {
      ...makeTooSmallIssue('string', 1),
      message: 'too small'
    }
    const zodError = makeZodError([{ path: ['name'], issue }])
    const result = translateZodError(zodError, i18n)
    expect(typeof result).toBe('object')
    expect(Object.keys(result)).toEqual(['name'])
  })
})
