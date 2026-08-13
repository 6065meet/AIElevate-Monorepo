/**
 * Safely retrieves a value from localStorage, with optional JSON parsing or boolean coercion
 * ("true"/"1" = true). Handles SSR, quota/security exceptions, and malformed data.
 * Returns the value, or null if not found or on error.
 */
export function safeGetLocalStorageItem<T = string>(
  storage: Storage,
  key: string,
  opts?: { parseJson?: boolean; toBoolean?: boolean }
): T | string | boolean | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = storage.getItem(key)
    if (raw == null) return null
    if (opts?.toBoolean) {
      return raw === 'true' || raw === '1'
    }
    if (opts?.parseJson) {
      try {
        // Assertion required: JSON.parse returns unknown-shaped data and the
        // caller declares the expected type T at this storage boundary; callers
        // are responsible for validating the parsed shape.
        return JSON.parse(raw) as T
      } catch {
        return null
      }
    }
    return raw
  } catch {
    return null
  }
}

/**
 * Safely sets a value in localStorage. Handles SSR and quota/security exceptions.
 * If value is an object, it will be stringified as JSON.
 * Returns true if set successfully, false otherwise.
 */
export function safeSetLocalStorageItem(
  storage: Storage,
  key: string,
  value: string | number | boolean | object
): boolean {
  if (typeof window === 'undefined') return false
  try {
    const toStore =
      typeof value === 'object' ? JSON.stringify(value) : String(value)
    storage.setItem(key, toStore)
    return true
  } catch {
    return false
  }
}

/**
 * Safely removes a value from localStorage. Handles SSR and exceptions.
 * Returns true if removed successfully, false otherwise.
 */
export function safeRemoveLocalStorageItem(
  storage: Storage,
  key: string
): boolean {
  if (typeof window === 'undefined') return false
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}
