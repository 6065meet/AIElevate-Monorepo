/**
 * A strongly-typed alternative to `Object.entries` for accessing the entries of an object.
 * This utility function ensures that the returned array of key-value pairs is typed based
 * on the input object, e.g. `objectEntries({ field: 'ID' })` yields typed `[field, value]` pairs.
 */
export function objectEntries<K extends string, V>(
  obj: Record<K, V>
): [K, V][] {
  // Assertion required: Object.entries is declared as [string, V][] because
  // TypeScript objects may carry extra keys at runtime. Narrowing to K is this
  // helper's documented contract for exact Record<K, V> inputs.
  return Object.entries(obj) as [K, V][]
}
