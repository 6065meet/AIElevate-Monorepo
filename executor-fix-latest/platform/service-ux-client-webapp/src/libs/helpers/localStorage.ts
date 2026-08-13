/**
 * Safely retrieves a value from localStorage, with optional JSON parsing or boolean coercion.
 * Handles SSR, quota/security exceptions, and malformed data.
 *
 * @template T - The expected type if parsing JSON.
 * @param {string} key - The localStorage key.
 * @param {Object} [opts]
 * @param {boolean} [opts.parseJson] - Parse the value as JSON.
 * @param {boolean} [opts.toBoolean] - Coerce the value to boolean ("true"/"1" = true).
 * @returns {T | string | boolean | null} The value, or null if not found or error.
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
      return (raw === 'true' || raw === '1') as boolean
    }
    if (opts?.parseJson) {
      try {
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
 *
 * @param {string} key - The localStorage key.
 * @param {string | number | boolean | object} value - The value to store.
 * @returns {boolean} True if set successfully, false otherwise.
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
 *
 * @param {string} key - The localStorage key to remove.
 * @returns {boolean} True if removed successfully, false otherwise.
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
