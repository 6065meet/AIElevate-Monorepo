/**
 * A strongly-typed alternative to `Object.entries` for accessing the entries of an object.
 * This utility function ensures that the returned array of key-value pairs is typed based on the input object.
 *
 * @example
 * const columns = { field: 'ID', visible: true };
 * typedEntries(columns).forEach(([field, visible]) => {
 *   /// `field` and `visible` correctly typed
 * });
 */
export function objectEntries<K extends string, V>(
  obj: Record<K, V>
): [K, V][] {
  return Object.entries(obj) as [K, V][]
}
