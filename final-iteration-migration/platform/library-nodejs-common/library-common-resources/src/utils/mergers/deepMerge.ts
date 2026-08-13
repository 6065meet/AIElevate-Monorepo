type DeepMergeOptions = {
  /** Concat arrays */
  concatArray: boolean
}

/**
 * Check if a value is a plain object (not array, null, or other types)
 * A plain object is one created by {} or new Object() or Object.create(null)
 */
function isPlainObject(value: any): value is Record<string, any> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }

  // Check if it's a plain object by looking at its prototype
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/**
 * Custom merge function that handles arrays and objects
 */
function customMerge(target: any, source: any, options: DeepMergeOptions): any {
  // If source is undefined, return target (but preserve null values)
  if (source === undefined) {
    return target
  }

  // If target is undefined, return source (including null)
  if (target === undefined) {
    return source
  }

  // If source is null, return null (null should override target)
  if (source === null) {
    return null
  }

  // If target is null, return source
  if (target === null) {
    return source
  }

  // Handle array concatenation when both are arrays
  if (Array.isArray(target) && Array.isArray(source) && options.concatArray) {
    return target.concat(source)
  }

  // If source is array, return source (arrays override everything else)
  if (Array.isArray(source)) {
    return source
  }

  // If target is array but source is not, return source (source overrides target)
  if (Array.isArray(target)) {
    return source
  }

  // Handle plain objects - only merge if both are plain objects
  if (isPlainObject(target) && isPlainObject(source)) {
    const result = { ...target }

    Object.keys(source).forEach(key => {
      result[key] = customMerge(target[key], source[key], options)
    })

    return result
  }

  // For everything else (primitives, non-plain objects), source overwrites target
  return source
}

/**
 * Merge objects deeply.
 */
export function deepMerge<T1, T2>(
  objects: [obj1: T1, obj2: T2],
  options?: DeepMergeOptions
): T1 & T2

export function deepMerge<T1, T2, T3>(
  objects: [obj1: T1, obj2: T2, obj3: T3],
  options?: DeepMergeOptions
): T1 & T2 & T3

export function deepMerge<T1, T2, T3, T4>(
  objects: [obj1: T1, obj2: T2, obj3: T3, obj4: T4],
  options?: DeepMergeOptions
): T1 & T2 & T3 & T4

export function deepMerge<T1, T2, T3, T4, T5>(
  objects: [obj1: T1, obj2: T2, obj3: T3, obj4: T4, obj5: T5],
  options?: DeepMergeOptions
): T1 & T2 & T3 & T4 & T5

export function deepMerge<T1, T2, T3, T4, T5, T6>(
  objects: [obj1: T1, obj2: T2, obj3: T3, obj4: T4, obj5: T5, obj5: T6],
  options?: DeepMergeOptions
): T1 & T2 & T3 & T4 & T5 & T6

export function deepMerge(
  objects: any[],
  options: DeepMergeOptions = {
    concatArray: true
  }
) {
  return objects.reduce((acc, obj) => {
    return customMerge(acc, obj, options)
  }, {})
}
