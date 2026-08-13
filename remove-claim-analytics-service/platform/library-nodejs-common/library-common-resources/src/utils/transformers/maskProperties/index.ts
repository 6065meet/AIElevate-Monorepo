/**
 * Mask specified properties in an object by replacing their values with a placeholder.
 */
export function maskProperties<T extends object>(
  obj: T,
  fields: string[],
  placeholder = '*******'
): T {
  return JSON.parse(
    JSON.stringify(obj, (key, value) =>
      fields.includes(key) ? placeholder : value
    )
  )
}
