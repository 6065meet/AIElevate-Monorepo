const REDACTED_VALUE = '********'

const SENSITIVE_KEY_PATTERN =
  /(secret|password|token|key|authorization|cookie)/i

export type DeepStringified<T> = T extends Date
  ? string
  : T extends (...args: never[]) => unknown
    ? string
    : T extends readonly (infer U)[]
      ? DeepStringified<U>[]
      : T extends object
        ? { [K in keyof T]: DeepStringified<T[K]> }
        : string

/**
 * Obfuscates sensitive values recursively based on key names,
 * and coerces all non-object leaf values to strings.
 */
export function obfuscateSecrets<T>(input: T): DeepStringified<T> {
  return obfuscateValue(input) as DeepStringified<T>
}

function obfuscateValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(item => obfuscateValue(item))
  }

  if (!isPlainObject(value)) {
    return String(value)
  }

  const obfuscatedEntries = Object.entries(value).map(([key, nestedValue]) => {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      return [key, obfuscateSensitiveValue(nestedValue)]
    }

    return [key, obfuscateValue(nestedValue)]
  })

  return Object.fromEntries(obfuscatedEntries)
}

function obfuscateSensitiveValue(value: unknown): string {
  const stringValue = String(value)

  if (stringValue.length === 0) {
    return REDACTED_VALUE
  }

  const visibleCount = Math.max(1, Math.floor(stringValue.length * 0.25))
  if (visibleCount >= stringValue.length) {
    return REDACTED_VALUE
  }

  return `${stringValue.slice(0, visibleCount)}${'*'.repeat(stringValue.length - visibleCount)}`
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
