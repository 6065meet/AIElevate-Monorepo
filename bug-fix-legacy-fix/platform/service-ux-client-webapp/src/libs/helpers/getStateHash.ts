/**
 * Returns a hash string representing the current state of all public fields of the given object.
 * Use this to cache and compare for change detection.
 */
// biome-ignore lint/suspicious/noExplicitAny: Generic utility function needs to handle arbitrary object types
export default function getStateHash(obj: Record<string, any>): string {
  // Helper to serialize Dates and nested objects
  // biome-ignore lint/suspicious/noExplicitAny: Recursive serialization requires handling unknown types
  function serialize(val: any): any {
    if (val instanceof Date) return val.toISOString()
    if (Array.isArray(val)) return val.map(serialize)
    if (val && typeof val === 'object') {
      // biome-ignore lint/suspicious/noExplicitAny: Serialized object can contain values of any type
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
  // biome-ignore lint/suspicious/noExplicitAny: State object accumulates fields of unknown types from input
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
