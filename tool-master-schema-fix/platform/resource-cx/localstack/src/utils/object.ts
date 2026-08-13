/**
 * Deep merge two objects without mutating either input.
 * The first argument is the base source object, and the second argument overrides it.
 */
export function deepMerge(source: any, target: any): any {
  const base = isPlainObject(source) ? source : {}
  const override = isPlainObject(target) ? target : {}
  const result: Record<string, any> = {}

  for (const key of Object.keys(base)) {
    result[key] = cloneValue(base[key])
  }

  for (const key of Object.keys(override)) {
    const baseValue = base[key]
    const overrideValue = override[key]

    if (isPlainObject(baseValue) && isPlainObject(overrideValue)) {
      result[key] = deepMerge(baseValue, overrideValue)
      continue
    }

    result[key] = cloneValue(overrideValue)
  }

  return result
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}

function cloneValue(value: any): any {
  if (Array.isArray(value)) {
    return value.map(item => cloneValue(item))
  }

  if (isPlainObject(value)) {
    const result: Record<string, any> = {}
    for (const key of Object.keys(value)) {
      result[key] = cloneValue(value[key])
    }
    return result
  }

  return value
}
