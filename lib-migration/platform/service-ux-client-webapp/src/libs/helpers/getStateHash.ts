/**
 * Returns a hash string representing the current state of all public fields of the given object.
 * Use this to cache and compare for change detection.
 */
export default function getStateHash(obj: Record<string, any>): string {
  // Helper to serialize Dates and nested objects
  function serialize(val: any): any {
    if (val instanceof Date) return val.toISOString()
    if (Array.isArray(val)) return val.map(serialize)
    if (val && typeof val === 'object') {
      const o: Record<string, any> = {}
      for (const k of Object.keys(val)) {
        if (typeof val[k] !== 'function' && val[k] !== undefined) {
          o[k] = serialize(val[k])
        }
      }
      return o
    }
    return val
  }
  // Collect all own, enumerable, non-function, non-undefined fields
  const state: Record<string, any> = {}
  for (const key of Object.keys(obj)) {
    const value = obj[key]
    if (typeof value !== 'function' && value !== undefined) {
      state[key] = serialize(value)
    }
  }
  const json = JSON.stringify(state)
  let hash = 0,
    i: number,
    chr: number
  for (i = 0; i < json.length; i++) {
    chr = json.charCodeAt(i)
    hash = (hash << 5) - hash + chr
    hash |= 0
  }
  return hash.toString()
}
